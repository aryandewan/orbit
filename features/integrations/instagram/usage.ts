import { z } from "zod";

/**
 * Meta reports how much of the rate limit is spent in response headers.
 * https://developers.facebook.com/docs/graph-api/overview/rate-limiting
 */
export type Usage = { percent: number; retryAfterSeconds: number | null };

const counts = z.object({
  call_count: z.number().catch(0),
  total_time: z.number().catch(0),
  total_cputime: z.number().catch(0),
  estimated_time_to_regain_access: z.number().catch(0),
});
const businessUsage = z.record(z.string(), z.array(counts));

function parse(header: string | null): unknown {
  if (!header) return null;
  try {
    return JSON.parse(header);
  } catch {
    return null;
  }
}

export function readUsage(headers: Headers): Usage {
  const entries: z.infer<typeof counts>[] = [];
  const app = counts.safeParse(parse(headers.get("x-app-usage")));
  if (app.success) entries.push(app.data);
  const business = businessUsage.safeParse(parse(headers.get("x-business-use-case-usage")));
  if (business.success) entries.push(...Object.values(business.data).flat());

  const percent = Math.max(0, ...entries.flatMap((e) => [e.call_count, e.total_time, e.total_cputime]));
  const minutes = Math.max(0, ...entries.map((e) => e.estimated_time_to_regain_access));
  return { percent, retryAfterSeconds: minutes > 0 ? Math.ceil(minutes * 60) : null };
}
