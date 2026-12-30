"use server";

import { randomUUID } from "node:crypto";
import { getAccount } from "@/features/auth/session";
import { errorName, log } from "@/lib/log";
import { fail, ok, SOMETHING_BROKE, type ActionResult } from "@/lib/result";
import { allow, TOO_MANY } from "@/lib/security/request";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasRoomForPicture } from "./cleanup";
import { MAX_PICTURE_BYTES, pictureTypeOf } from "./file-type";

/**
 * Stores one picture under a random name in the creator's own folder. The
 * browser has already made it smaller; the server still checks everything.
 */
export async function uploadPicture(form: FormData): Promise<ActionResult<{ path: string }>> {
  const { userId } = await getAccount();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("invalid", "Choose a picture first.");
  if (file.size > MAX_PICTURE_BYTES) return fail("too_big", "That picture is over 3 MB. Try a smaller one.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = pictureTypeOf(bytes);
  if (!type) return fail("invalid", "Orbit takes JPEG, PNG and WebP pictures.");
  if (!(await allow("upload", userId))) return fail("rate_limited", TOO_MANY);
  if (!(await hasRoomForPicture(userId))) return fail("full", "That’s a lot of pictures. Take some off your page, or try again tomorrow.");

  const path = `${userId}/${randomUUID()}.${type.extension}`;
  const { error } = await createAdminClient()
    .storage.from("page-images")
    .upload(path, bytes, { contentType: type.mime, cacheControl: "31536000", upsert: false });
  if (error) {
    log("error", "picture.upload_failed", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  return ok({ path });
}
