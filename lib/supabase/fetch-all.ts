import "server-only";

const PAGE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: { code?: string; message: string } | null }>;

/** Supabase returns at most 1,000 rows at a time. This reads all of them. */
export async function fetchAll<T>(page: (from: number, to: number) => Page<T>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw Object.assign(new Error("Query failed"), { code: error.code });
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}
