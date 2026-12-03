"use client";

import { useEffect, useState } from "react";
import { removePushSubscriptionAction, savePushSubscriptionAction, sendTestPushAction } from "@/app/(app)/actions";
import { installMode } from "@/lib/install";

type State = "loading" | "unsupported" | "install-first" | "blocked" | "off" | "on";

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const registration = () => navigator.serviceWorker.register("/sw.js");

async function detect(): Promise<State> {
  if (!supported()) {
    // iPhone only allows notifications for apps added to the home screen.
    const ios = installMode({ ua: navigator.userAgent, standalone: false, canPrompt: false, touch: navigator.maxTouchPoints > 1 }) === "ios";
    return ios ? "install-first" : "unsupported";
  }
  if (Notification.permission === "denied") return "blocked";
  const sub = await (await registration()).pushManager.getSubscription();
  return sub ? "on" : "off";
}

/** The VAPID public key arrives base64url-encoded; the browser wants bytes. */
function keyBytes(base64url: string) {
  const b64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** Turns push notifications on or off for this phone, and offers a test right after turning them on. */
export function PushSwitch({ vapidKey }: { vapidKey: string | null }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  // "Send a test" is only offered right after turning notifications on, not on every visit.
  const [justOn, setJustOn] = useState(false);

  useEffect(() => {
    let live = true;
    detect().then((s) => live && setState(s), () => live && setState("unsupported"));
    return () => {
      live = false;
    };
  }, []);

  const run = (fn: () => Promise<void>) => async () => {
    setBusy(true);
    setNote("");
    try {
      await fn();
    } catch {
      setNote("That didn't work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const turnOn = run(async () => {
    if ((await Notification.requestPermission()) !== "granted") return setState("blocked");
    const reg = await registration();
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(vapidKey!) });
    await savePushSubscriptionAction(sub.toJSON(), Intl.DateTimeFormat().resolvedOptions().timeZone);
    setState("on");
    setJustOn(true);
  });

  const turnOff = run(async () => {
    const sub = await (await registration()).pushManager.getSubscription();
    if (sub) {
      await removePushSubscriptionAction(sub.endpoint);
      await sub.unsubscribe();
    }
    setState("off");
    setJustOn(false);
  });

  const test = run(async () => {
    const sent = await sendTestPushAction();
    setNote(sent ? "Sent. It should arrive in a few seconds." : "Couldn't reach this phone. Turn notifications off and on again.");
  });

  const message: Partial<Record<State, string>> = {
    loading: "Checking this phone…",
    unsupported: "This browser can't show notifications. Try Chrome on Android, or Clearday from your iPhone home screen.",
    "install-first": "On iPhone, notifications work once Clearday is on your home screen. Install it above, open it from there, then come back here.",
    blocked: "Notifications are blocked for Clearday. Allow them in your phone's settings, then come back here.",
  };

  if (!vapidKey) return <p className="card p-4 text-sm text-muted">Notifications aren&apos;t set up on this server yet.</p>;
  return (
    <div className="card p-4">
      {state === "on" || state === "off" ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <span>
              <span className="block font-semibold">{state === "on" ? "Notifications are on" : "Notifications are off"}</span>
              <span className="block text-sm text-muted">On this phone</span>
            </span>
            {state === "on" ? (
              <button type="button" disabled={busy} onClick={turnOff} className="btn-ghost shrink-0 px-3.5 py-1.5 text-sm">
                Turn off
              </button>
            ) : (
              <button type="button" disabled={busy} onClick={turnOn} className="btn shrink-0 px-3.5 py-2 text-sm">
                Turn on
              </button>
            )}
          </div>
          {state === "on" && justOn && (
            <button type="button" disabled={busy} onClick={test} className="mt-3 text-sm font-semibold text-muted underline">
              Send a test
            </button>
          )}
        </>
      ) : (
        <p className="text-sm text-muted">{message[state]}</p>
      )}
      {note && (
        <p aria-live="polite" className="mt-2 text-sm">
          {note}
        </p>
      )}
    </div>
  );
}
