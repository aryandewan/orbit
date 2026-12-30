"use server";

import { errorName, log } from "@/lib/log";
import { fail, ok, SOMETHING_BROKE, type ActionResult } from "@/lib/result";
import { allowByIp, TOO_MANY } from "@/lib/security/request";
import { createAdminClient } from "@/lib/supabase/admin";
import { reportedPath, reportSchema } from "./schema";

/** Anyone can report a public page. Reports are read by people, in the database. */
export async function sendReport(input: unknown): Promise<ActionResult> {
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", parsed.error.issues[0].message, String(parsed.error.issues[0].path[0]));
  const { page, reason, details, email, website } = parsed.data;
  if (website) return ok();
  const target = reportedPath(page);
  if (!target) return fail("page", "That doesn’t look like a page on Orbit.", "page");
  if (!(await allowByIp("report"))) return fail("rate_limited", TOO_MANY);

  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("id").eq("username", target.username).maybeSingle();
  if (!profile) return fail("page", "There’s no page at that address any more.", "page");
  const { error } = await admin.from("content_reports").insert({
    profile_id: profile.id,
    page_path: target.path,
    reason,
    details,
    reporter_email: email || null,
  });
  if (error) {
    log("error", "report.failed", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  log("info", "report.received", { reason });
  return ok();
}
