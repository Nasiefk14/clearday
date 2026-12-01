/** Sun ring over a horizon line ("the day you're clear"), then the name. Lime on dark, ink on light via --hl. */
export function Logo({ className = "", mark = "text-hl" }: { className?: string; mark?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-lg font-bold tracking-tight ${className}`}>
      <svg aria-hidden viewBox="0 0 256 256" className={`size-7 ${mark}`}>
        <path d="M60 150a68 68 0 0 1 136 0" fill="none" stroke="currentColor" strokeWidth={26} />
        <rect x="16" y="166" width="224" height="24" rx="12" fill="currentColor" />
      </svg>
      clearday
    </span>
  );
}
