export default function ProjectDetailLoading() {
  return (
    <div className="space-y-5 animate-pulse">
      {/* Hero Banner Skeleton */}
      <div className="rounded-2xl bg-slate-900/90 dark:bg-[#14171f] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <div className="h-6 w-24 rounded-full bg-white/15" />
          <div className="h-6 w-28 rounded-full bg-white/10" />
        </div>
        <div className="h-8 w-80 max-w-full rounded-xl bg-white/20" />
        <div className="h-4 w-56 rounded-lg bg-white/10" />
      </div>

      {/* Checklist Bar Skeleton */}
      <div className="rounded-2xl bg-white dark:bg-[#14171f] border border-slate-200/70 dark:border-white/[0.06] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="h-5 w-52 rounded-lg bg-slate-200 dark:bg-white/10" />
          <div className="h-5 w-20 rounded-full bg-slate-200 dark:bg-white/10" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div
              key={i}
              className="h-14 rounded-xl bg-slate-100 dark:bg-white/[0.05]"
            />
          ))}
        </div>
      </div>

      {/* Tab Bar + Content Skeleton */}
      <div className="rounded-2xl bg-white dark:bg-[#14171f] border border-slate-200/70 dark:border-white/[0.06] p-5 space-y-4">
        <div className="flex gap-2">
          {[1, 2, 3, 4].map((t) => (
            <div key={t} className="h-9 w-32 rounded-xl bg-slate-200 dark:bg-white/10" />
          ))}
        </div>
        <div className="h-72 rounded-xl bg-slate-100 dark:bg-white/[0.04]" />
      </div>
    </div>
  );
}
