/** Route-level loading state for every admin page (shown while the server fetches the page of data). */
export default function AdminLoading() {
  return (
    <div className="animate-pulse" role="status" aria-label="Loading">
      <div className="mb-2 h-7 w-48 rounded bg-slate-200" />
      <div className="mb-6 h-4 w-80 max-w-full rounded bg-slate-200" />
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-4 h-9 w-64 max-w-full rounded bg-slate-100" />
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="mb-3 h-8 rounded bg-slate-100" />
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
