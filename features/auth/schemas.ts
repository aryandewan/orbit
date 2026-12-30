import { z } from "zod";

export const USERNAME_MAX = 24;

/** What the address box keeps as someone types. */
export function cleanUsername(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\s_.]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, USERNAME_MAX);
}

/** Mirrors the check constraint on profiles.username. */
export const usernameSchema = z
  .string()
  .regex(
    /^[a-z0-9][a-z0-9-]{1,22}[a-z0-9]$/,
    "Use 3 to 24 letters, numbers or dashes, starting and ending with a letter or number.",
  );

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("That doesn't look like an email address."));

/** 72 bytes is where bcrypt stops reading, so longer input is refused. */
export const newPasswordSchema = z
  .string()
  .min(10, "Use at least 10 characters.")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "Use 72 characters or fewer.");

export const signUpSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: newPasswordSchema,
  /** Where they came from. Read apart, so a broken link never stops anyone. */
  source: z.unknown().optional(),
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(200),
  next: z.string().max(300).optional(),
});

export type UsernameStatus = "free" | "invalid" | "reserved" | "taken";
