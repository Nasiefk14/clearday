"use client";

import { useSyncExternalStore } from "react";
import { installMode, type InstallMode } from "@/lib/install";
import { Sheet } from "@/components/sheet";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// Chrome fires this once, early, and possibly before our component mounts, so catch it at module load.
let deferred: PromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as PromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((l) => l());
  });
}
const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l));

function currentMode(): InstallMode {
  return installMode({
    ua: navigator.userAgent,
    standalone: matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true,
    canPrompt: deferred !== null,
    touch: navigator.maxTouchPoints > 1,
  });
}
// Server render and hydration see "none"; the real value appears right after, so markup never mismatches.
const useInstallMode = () => useSyncExternalStore(subscribe, currentMode, () => "none" as const);

const DISMISSED = "clearday-install-dismissed";

const readDismissed = () => {
  try {
    return localStorage.getItem(DISMISSED) === "1";
  } catch {
    return false;
  }
};
const dismiss = () => {
  try {
    localStorage.setItem(DISMISSED, "1");
  } catch {}
  dismissedThisVisit = true;
  listeners.forEach((l) => l());
};
// Fallback for when storage is blocked: still hide the card for the rest of this visit.
let dismissedThisVisit = false;

const Icon = ({ className }: { className: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- tiny static SVG, no optimisation needed
  <img src="/icon.svg" alt="" className={className} />
);

function IosSteps() {
  const share = (
    <svg aria-label="Share" viewBox="0 0 24 24" className="inline size-4.5 align-[-3px]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
  const steps = [
    <>Tap {share} <b>Share</b> in Safari&apos;s toolbar</>,
    <>Scroll down and tap <b>Add to Home Screen</b></>,
    <>Tap <b>Add</b>. Clearday appears with your other apps</>,
  ];
  return (
    <>
      <h2 className="text-xl font-bold">Add Clearday to your home screen</h2>
      <ol className="mt-4 space-y-3">
        {steps.map((s, i) => (
          <li key={i} className="flex items-center gap-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-empty text-sm font-bold">{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
      <button type="button" className="btn mt-5 w-full" onClick={(e) => e.currentTarget.closest("dialog")?.close()}>
        Got it
      </button>
    </>
  );
}

function InstallAction({ mode, className }: { mode: InstallMode; className: string }) {
  if (mode === "prompt")
    return (
      <button type="button" className={className} onClick={() => deferred?.prompt()}>
        Install
      </button>
    );
  return (
    <Sheet label="How to install Clearday" trigger="How" triggerClassName={className}>
      <IosSteps />
    </Sheet>
  );
}

/** Dismissible card at the top of Home. Hidden once installed, dismissed, or where installing isn't possible. */
export function InstallCard() {
  const mode = useInstallMode();
  const dismissed = useSyncExternalStore(subscribe, () => dismissedThisVisit || readDismissed(), () => true);
  if (mode === "none" || dismissed) return null;
  return (
    <div className="card mb-4 flex items-center gap-3 p-3">
      <Icon className="size-10 rounded-[10px]" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Install Clearday</p>
        <p className="text-sm text-muted">Open it from your home screen like an app</p>
      </div>
      <InstallAction mode={mode} className={mode === "prompt" ? "btn px-3.5 py-2 text-sm" : "btn-ghost px-3.5 py-1.5 text-sm"} />
      <button type="button" aria-label="Hide install suggestion" onClick={dismiss} className="px-1 text-xl text-muted hover:text-ink">
        ×
      </button>
    </div>
  );
}

/** Settings row: always there (unless already installed), so a dismissed card can be found again. */
export function InstallRow() {
  const mode = useInstallMode();
  if (mode === "none") return null;
  return (
    <section>
      <h2 className="mx-1 mt-6 mb-2 text-sm font-semibold text-muted">App</h2>
      <div className="card flex items-center gap-3 p-4">
        <Icon className="size-7 rounded-[7px]" />
        <span className="flex-1 font-semibold">Install Clearday</span>
        <InstallAction mode={mode} className={mode === "prompt" ? "btn px-3.5 py-2 text-sm" : "btn-ghost px-3.5 py-1.5 text-sm"} />
      </div>
    </section>
  );
}
