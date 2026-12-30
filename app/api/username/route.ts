import type { NextRequest } from "next/server";
import { usernameSchema } from "@/features/auth/schemas";
import { getUser } from "@/features/auth/session";
import { allowByIp } from "@/lib/security/request";
import { createAdminClient } from "@/lib/supabase/admin";

const headers = { "Cache-Control": "no-store" };

/** Is this address free? Answers `{ status }`. */
export async function GET(request: NextRequest) {
  const username = usernameSchema.safeParse(request.nextUrl.searchParams.get("u"));
  if (!username.success) return Response.json({ status: "invalid" }, { headers });
  if (!(await allowByIp("usernameCheck"))) {
    return Response.json({ status: "unknown" }, { status: 429, headers });
  }

  const admin = createAdminClient();
  const user = await getUser();
  if (user) {
    const { data } = await admin.from("profiles").select("username").eq("id", user.id).maybeSingle();
    if (data?.username === username.data) return Response.json({ status: "yours" }, { headers });
  }
  const { data, error } = await admin.rpc("username_status", { p_username: username.data });
  if (error) return Response.json({ status: "unknown" }, { status: 503, headers });
  return Response.json({ status: data }, { headers });
}
