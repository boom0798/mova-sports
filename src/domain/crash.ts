// What the crash screen shows. Players get a plain sentence; the raw error is for developers only,
// because it can carry table names, ids or server messages.
export function crashDetail(error: unknown, isDev: boolean): string | null {
  if (!isDev) return null;
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === 'string') return error;
  return null;
}
