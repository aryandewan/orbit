import "server-only";
import { z } from "zod";

/**
 * Server configuration. Each group is checked the first time it is used, so
 * the app builds without secrets and a missing Meta setup only affects the
 * Instagram screens. Error messages name variables and never print values.
 */

const base64Key = z
  .string()
  .refine((value) => Buffer.from(value, "base64").length === 32, {
    message: "must be 32 random bytes, base64 encoded",
  });

const schemas = {
  supabase: z.object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  }),
  supabaseAdmin: z.object({
    SUPABASE_SECRET_KEY: z.string().min(20),
  }),
  meta: z.object({
    META_APP_ID: z.string().regex(/^\d+$/, "must be the numeric Meta app id"),
    META_APP_SECRET: z.string().min(16),
    META_LOGIN_CONFIG_ID: z.string().regex(/^\d+$/, "must be the numeric configuration id"),
    META_GRAPH_API_VERSION: z
      .string()
      .regex(/^v\d+\.\d+$/)
      .default("v27.0"),
    META_REDIRECT_URI: z.url(),
    /** Points Orbit at tests/support/fake-meta-server.ts. Only a local address is accepted. */
    META_FAKE_ORIGIN: z
      .url()
      .refine((value) => ["localhost", "127.0.0.1"].includes(new URL(value).hostname), "must be a local address")
      .optional(),
  }),
  encryption: z.object({
    INTEGRATION_ENCRYPTION_KEY: base64Key,
  }),
  jobs: z.object({
    SYNC_JOB_SECRET: z.string().min(32, "must be at least 32 characters"),
  }),
} as const;

type Group = keyof typeof schemas;
type Env<G extends Group> = z.infer<(typeof schemas)[G]>;

const cache = new Map<Group, unknown>();

export class MissingConfigError extends Error {
  constructor(group: Group, problems: string[]) {
    super(`Orbit is missing ${group} configuration: ${problems.join("; ")}`);
    this.name = "MissingConfigError";
  }
}

function read<G extends Group>(group: G): Env<G> | MissingConfigError {
  const cached = cache.get(group);
  if (cached) return cached as Env<G>;

  // Treat blank lines copied from .env.example as "not set".
  const source = Object.fromEntries(
    Object.entries(process.env).filter(([, value]) => value !== ""),
  );
  const parsed = schemas[group].safeParse(source);
  if (!parsed.success) {
    return new MissingConfigError(
      group,
      parsed.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`),
    );
  }
  cache.set(group, parsed.data);
  return parsed.data as Env<G>;
}

export function env<G extends Group>(group: G): Env<G> {
  const value = read(group);
  if (value instanceof MissingConfigError) throw value;
  return value;
}

export function isConfigured(...groups: Group[]): boolean {
  return groups.every((group) => !(read(group) instanceof MissingConfigError));
}

/** Google sign-in is offered only after it has been set up in Supabase. */
export function isGoogleEnabled(): boolean {
  return process.env.AUTH_GOOGLE_ENABLED === "true";
}
