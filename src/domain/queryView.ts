export type QueryLike = { data: unknown; error: string | null; loading: boolean };

export type QueryView = 'loading' | 'error' | 'ready';

/** One answer for what a screen should show for one or more queries. */
export function queryView(...queries: QueryLike[]): QueryView {
  if (queries.some((query) => query.error)) return 'error';
  if (queries.some((query) => query.loading && query.data == null)) return 'loading';
  return 'ready';
}

/** The first error among the queries, worded for the person using the app. */
export function queryError(...queries: QueryLike[]): string | null {
  const found = queries.find((query) => query.error)?.error;
  if (!found) return null;
  return /network|fetch|timed? ?out|offline/i.test(found) ? 'Check your connection, then try again.' : found;
}
