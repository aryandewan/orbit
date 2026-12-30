import { z } from "zod";
import { usernameSchema } from "@/features/auth/schemas";
import { vias, type Source } from "./link";

const sourceSchema = z.object({
  from: usernameSchema,
  via: z.enum(vias),
  journey: z
    .string()
    .regex(/^[a-z0-9-]{1,80}$/)
    .optional(),
});

/** Reads a source out of an address or a form. Anything odd means there is none. */
export function readSource(value: unknown): Source | null {
  const parsed = sourceSchema.safeParse(value instanceof URLSearchParams ? Object.fromEntries(value) : value);
  return parsed.success ? parsed.data : null;
}
