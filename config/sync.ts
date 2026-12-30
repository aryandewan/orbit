import "server-only";

function minutes(name: string, fallback: number, least: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= least ? value : fallback;
}

/** How often Orbit looks for new Reels, and how hard it tries. */
export const syncConfig = {
  /** Time between checks for new posts. */
  intervalMinutes: () => minutes("SYNC_INTERVAL_MINUTES", 60, 15),
  /** Time between complete passes, which refresh covers and notice deletions. */
  fullPassHours: 24,
  /** One run stops itself well inside a serverless time limit, then resumes. */
  runBudgetMs: 40_000,
  leaseSeconds: 90,
  maxFailures: 5,
  /** Stop asking Meta for more once this much of the limit is spent. */
  usageCeilingPercent: 85,
  /** Safety stop for one pass: 25 posts a page, so 10,000 posts. */
  maxPages: 400,
} as const;
