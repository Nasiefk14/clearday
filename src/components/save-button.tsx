"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

/** Submit button that shows "Saving…" then "Saved ✓", and closes the sheet it sits in once the save lands. */
export function SaveButton({ children, className = "btn" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  const [saved, setSaved] = useState(false);
  const wasPending = useRef(false);
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // pending true → false means the action finished; a failed save shows the error page instead.
    if (pending) {
      wasPending.current = true;
      return;
    }
    if (!wasPending.current) return;
    wasPending.current = false;
    setSaved(true);
    // No cleanup on purpose: the page refresh after a save re-runs effects and would cancel this timer.
    setTimeout(() => {
      setSaved(false);
      ref.current?.closest("dialog")?.close();
    }, 900);
  }, [pending]);

  return (
    <button ref={ref} disabled={pending} aria-live="polite" className={`${className} disabled:opacity-70`}>
      {pending ? "Saving…" : saved ? "Saved ✓" : children}
    </button>
  );
}
