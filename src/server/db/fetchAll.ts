// [BACKEND · Supabase database access]
import "server-only";

// Supabase (PostgREST) returns at most 1000 rows per request by default. A month's roster is already
// ~1000 entries for 32 people, so large reads are fetched page by page to never silently truncate.
// Every caller must sort by a unique column so pages don't overlap or skip rows.
// PAGE_SIZE must not exceed the project's API "max rows" setting (Supabase default: 1000).
const PAGE_SIZE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

export async function fetchAll<T>(
  label: string,
  page: (from: number, to: number) => Page<T>,
): Promise<T[]> {
  // Ask for rows 0–999, then 1000–1999, and so on. `page(from, to)` is the caller's query with
  // .range(from, to) added. A page with fewer than 1000 rows was the last one.
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`Could not load ${label}: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}
