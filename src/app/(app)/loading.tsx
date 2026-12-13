export default function AppRouteLoading() {
  return (
    <div className="space-y-5 animate-pulse">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-64 rounded-xl bg-slate-200 dark:bg-white/10" />
          <div className="h-4 w-96 max-w-full rounded-lg bg-slate-200/70 dark:bg-white/[0.06]" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-28 rounded-xl bg-slate-200 dark:bg-white/10" />
          <div className="h-9 w-32 rounded-xl bg-slate-200 dark:bg-white/10" />
        </div>
      </div>

      {/* Stat Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="h-24 rounded-2xl bg-white dark:bg-[#14171f] border border-slate-200/70 dark:border-white/[0.06] p-4 space-y-2.5"
          >
            <div className="h-3.5 w-24 rounded bg-slate-200 dark:bg-white/10" />
            <div className="h-7 w-16 rounded-lg bg-slate-200 dark:bg-white/10" />
          </div>
        ))}
      </div>

      {/* Main Content Card Skeleton */}
      <div className="rounded-2xl bg-white dark:bg-[#14171f] border border-slate-200/70 dark:border-white/[0.06] p-5 space-y-4">
        <div className="h-5 w-48 rounded-lg bg-slate-200 dark:bg-white/10" />
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((r) => (
            <div
              key={r}
              className="h-12 rounded-xl bg-slate-100 dark:bg-white/[0.04]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
