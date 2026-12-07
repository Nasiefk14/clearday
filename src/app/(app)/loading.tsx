// Shown instantly while the next tab's data loads (iPhone can take a second); the tab bar stays put.
// shortcut: one Home-shaped placeholder for every tab; make per-tab ones if the mismatch bothers anyone.
export default function Loading() {
  const block = "motion-safe:animate-pulse rounded-2xl bg-empty";
  return (
    <div role="status" aria-label="Loading">
      <div className="flex items-center justify-between">
        <div className={`${block} h-7 w-40 rounded-lg`} />
        <div className={`${block} h-7 w-24 rounded-lg`} />
      </div>
      <div className={`${block} mt-8 h-16 w-56`} />
      <div className={`${block} mt-3 h-4 w-64 rounded-md`} />
      <div className="mt-5 flex gap-1">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className={`${block} h-6.5 flex-1 rounded-md`} />
        ))}
      </div>
      <div className="mt-6 grid grid-cols-2 gap-2.5">
        <div className={`${block} h-24`} />
        <div className={`${block} h-24`} />
      </div>
      <div className={`${block} mt-6 h-4 w-28 rounded-md`} />
      <div className="mt-3 space-y-1.5">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={`${block} h-16`} />
        ))}
      </div>
    </div>
  );
}
