import { z } from "zod";
import { usernameSchema } from "@/features/auth/schemas";

export const reasons = [
  { value: "impersonation", label: "It pretends to be someone else" },
  { value: "harassment", label: "It harasses or threatens someone" },
  { value: "sexual", label: "Sexual content" },
  { value: "violence", label: "Violence or something dangerous" },
  { value: "scam", label: "A scam or a harmful link" },
  { value: "copyright", label: "It uses my work without permission" },
  { value: "other", label: "Something else" },
] as const;

/** Takes "/kavya", a full address, or a journey's address, and keeps the path. */
export function reportedPath(value: string): { path: string; username: string } | null {
  const text = value.trim();
  let path = text;
  if (!text.startsWith("/")) {
    try {
      path = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`).pathname;
    } catch {
      return null;
    }
  }
  const match = /^\/([^/?#]+)(?:\/journey\/([a-z0-9-]{1,80}))?\/?(?:[?#].*)?$/i.exec(path);
  const username = usernameSchema.safeParse(match?.[1]?.toLowerCase());
  if (!match || !username.success) return null;
  return { username: username.data, path: match[2] ? `/${username.data}/journey/${match[2].toLowerCase()}` : `/${username.data}` };
}

export const reportSchema = z.object({
  page: z.string().max(300),
  reason: z.enum(reasons.map((reason) => reason.value), "Choose what’s wrong."),
  details: z.string().trim().max(2000, "Use 2,000 characters or fewer."),
  email: z.union([z.literal(""), z.string().trim().max(254).pipe(z.email("That doesn't look like an email address."))]),
  /** People never see this box. Programs that fill in every box do. */
  website: z.string().max(200),
});
