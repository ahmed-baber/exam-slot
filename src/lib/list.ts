import "server-only";

export const PAGE_SIZES = [5, 10, 20, 50] as const;
export const DEFAULT_PAGE_SIZE = 10;

export type ListParams = { q: string; page: number; pageSize: number };
export type ListResult<T> = { rows: T[]; total: number; page: number; pageSize: number; totalPages: number };

type RawParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Reads ?q=&page=&pageSize= safely (PDF 4.7: page and page size are sent to the server). */
export function parseListParams(raw: RawParams): ListParams {
  const page = Math.max(1, Math.floor(Number(first(raw.page))) || 1);
  const requested = Number(first(raw.pageSize));
  const pageSize = (PAGE_SIZES as readonly number[]).includes(requested) ? requested : DEFAULT_PAGE_SIZE;
  const q = first(raw.q).trim().slice(0, 100);
  return { q, page, pageSize };
}

/**
 * Makes user search text safe to embed in a PostgREST `or=(col.ilike.*x*)` filter:
 * removes the filter-syntax characters , ( ) and the wildcard/escape characters % * \ "
 * The value itself is still sent as a URL parameter, never concatenated into SQL.
 */
export function searchPattern(q: string) {
  const cleaned = q.replace(/[,()%*\\"]/g, " ").replace(/\s+/g, " ").trim();
  return cleaned ? `%${cleaned}%` : null;
}

/** Row range for Supabase `.range(from, to)` — only this page is fetched. */
export function rangeFor({ page, pageSize }: ListParams) {
  const from = (page - 1) * pageSize;
  return { from, to: from + pageSize - 1 };
}

type PageResponse<T> = { data: T[] | null; count: number | null; error: { code?: string; message: string } | null };
type RangeableQuery<T> = { range: (from: number, to: number) => PromiseLike<PageResponse<T>> };

/**
 * Runs a filtered Supabase query (built with `{ count: "exact" }`) for one page.
 * `build` is called again if the page is past the end: PostgREST answers that with
 * PGRST103, so we fetch just the filtered total and return an empty page.
 */
export async function paginate<T>(build: () => RangeableQuery<T>, params: ListParams): Promise<ListResult<T>> {
  const { from, to } = rangeFor(params);
  const res = await build().range(from, to);
  if (res.error?.code === "PGRST103") {
    const head = await build().range(0, 0);
    if (head.error) throw new Error(head.error.message);
    return toListResult<T>([], head.count, params);
  }
  if (res.error) throw new Error(res.error.message);
  return toListResult(res.data, res.count, params);
}

export function toListResult<T>(rows: T[] | null, count: number | null, params: ListParams): ListResult<T> {
  const total = count ?? 0;
  return {
    rows: rows ?? [],
    total,
    page: params.page,
    pageSize: params.pageSize,
    totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
  };
}
