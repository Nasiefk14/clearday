import Link from "next/link";
import { requireUserId } from "@/auth";
import { getUser } from "@/lib/data";
import { CURRENCIES } from "@/lib/options";
import { SaveButton } from "@/components/save-button";
import {
  deleteAccountAction,
  signOutAction,
  updateNotifyAction,
  updatePreferenceAction,
  updateSettingsAction,
} from "../actions";
import { PushSwitch } from "@/components/notifications";
import { REMINDERS } from "@/lib/reminders";
import { vapidPublicKey } from "@/lib/push";
import { CloseSheetButton, Sheet } from "@/components/sheet";
import { InstallRow } from "@/components/install";
import { LATEST } from "@/lib/whats-new";

export default async function SettingsPage() {
  const user = await getUser(await requireUserId());

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Settings</h1>

      <Group title="Style">
        <form
          action={updatePreferenceAction}
          className="grid grid-cols-2 gap-2.5"
        >
          <StyleOption
            value="BOLD"
            label="Bold"
            selected={user.style === "BOLD"}
          >
            <div className="h-24 rounded-xl bg-night p-2 text-left">
              <p className="text-lg font-bold text-lime">31%</p>
              <div className="mt-1 flex gap-0.5">
                {[1, 1, 0, 0, 0, 0].map((on, i) => (
                  <i
                    key={i}
                    className={`h-1.5 flex-1 rounded-sm ${on ? "bg-lime" : "bg-[#1c2029]"}`}
                  />
                ))}
              </div>
              <div className="mt-1.5 h-2.5 rounded bg-[#151821]" />
              <div className="mt-1 h-2.5 rounded bg-[#151821]" />
            </div>
          </StyleOption>
          <StyleOption
            value="PLAYFUL"
            label="Playful"
            selected={user.style === "PLAYFUL"}
          >
            <div className="h-24 rounded-xl bg-[#f4f5f7] p-2 text-left font-[family-name:var(--font-nunito)]">
              <div className="h-10 rounded-lg bg-lime p-1.5 text-sm font-black text-night">
                31%
              </div>
              <div className="mt-1.5 h-3 rounded-md bg-white" />
              <div className="mt-1 h-3 rounded-md bg-white" />
            </div>
          </StyleOption>
        </form>
      </Group>

      <Group title="Appearance">
        <form action={updatePreferenceAction} className="card flex p-1">
          {(["SYSTEM", "LIGHT", "DARK"] as const).map((a) => (
            <button
              key={a}
              name="appearance"
              value={a}
              aria-pressed={user.appearance === a}
              className={`flex-1 rounded-xl py-2.5 text-sm font-semibold capitalize ${user.appearance === a ? "bg-lime text-night" : "text-muted"}`}
            >
              {a.toLowerCase()}
            </button>
          ))}
        </form>
      </Group>

      <Group title="Money">
        <form
          action={updateSettingsAction}
          className="card grid grid-cols-2 gap-3 p-4"
        >
          <label className="block">
            <span className="label">Payday (day of month)</span>
            <input
              name="payday"
              type="number"
              min={1}
              max={31}
              required
              defaultValue={user.payday}
              className="field mt-1"
            />
          </label>
          <label className="block">
            <span className="label">Currency</span>
            <select
              name="currency"
              defaultValue={user.currency}
              className="field mt-1"
            >
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <SaveButton className="btn col-span-2">Save</SaveButton>
        </form>
      </Group>

      <InstallRow />

      <Group title="Notifications">
        <PushSwitch vapidKey={vapidPublicKey} />
        <form action={updateNotifyAction} className="card mt-2 divide-y divide-line">
          {REMINDERS.map((r) => (
            <label key={r.id} className="flex cursor-pointer items-center gap-3 p-4">
              <span className="flex-1">
                <span className="block font-semibold">{r.label}</span>
                <span className="block text-sm text-muted">{r.hint}</span>
              </span>
              <input type="checkbox" name="on" value={r.id} defaultChecked={!user.notifyOff.includes(r.id)} className="size-5 accent-lime" />
            </label>
          ))}
          <label className="flex items-center justify-between gap-3 p-4">
            <span className="font-semibold whitespace-nowrap">Send them at</span>
            <select name="notifyHour" defaultValue={user.notifyHour} className="field max-w-28">
              {Array.from({ length: 17 }, (_, i) => i + 6).map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </label>
          <div className="p-4">
            <SaveButton className="btn w-full">Save reminders</SaveButton>
          </div>
        </form>
      </Group>

      <Group title="Your data">
        <div className="card divide-y divide-line">
          {/* A plain link: the browser downloads the file the route sends back. */}
          <a
            href="/api/export"
            download
            className="flex justify-between p-4 font-semibold"
          >
            Download my data <span className="text-muted">JSON ↓</span>
          </a>
          <div>
            <Sheet
              label="Delete my account"
              trigger={
                <>
                  Delete my account <span>›</span>
                </>
              }
              triggerClassName="flex w-full justify-between p-4 text-left font-semibold text-neg"
            >
              <h2 className="text-xl font-bold">Delete your account?</h2>
              <p className="mt-2 text-muted">
                This deletes your bank accounts, debts, monthly costs and all
                their history, for good. It can&apos;t be undone.
              </p>
              <p className="mt-2 text-sm text-muted">
                Want a copy first? Use{" "}
                <b className="text-ink">Download my data</b>.
              </p>
              <form action={deleteAccountAction} className="mt-5">
                <button className="w-full rounded-2xl bg-neg py-3.5 font-bold text-night">
                  Delete everything
                </button>
              </form>
              <CloseSheetButton className="mt-2 w-full py-3 font-bold">
                Cancel
              </CloseSheetButton>
            </Sheet>
          </div>
          <Link href="/privacy" className="flex justify-between p-4 font-semibold">
            Privacy policy <span className="text-muted">›</span>
          </Link>
        </div>
      </Group>

      <Group title="About">
        <Link href="/whats-new" className="card flex justify-between p-4 font-semibold">
          What&apos;s new <span className="text-muted">{LATEST} ›</span>
        </Link>
      </Group>

      <Group title="Account">
        <form action={signOutAction}>
          <button className="card flex w-full justify-between p-4 font-semibold">
            Sign out <span className="text-muted">›</span>
          </button>
        </form>
      </Group>
    </>
  );
}

function Group({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="mx-1 mt-6 mb-2 text-sm font-semibold text-muted">
        {title}
      </h2>
      {children}
    </section>
  );
}

function StyleOption({
  value,
  label,
  selected,
  children,
}: {
  value: string;
  label: string;
  selected: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      name="style"
      value={value}
      aria-pressed={selected}
      className={`rounded-2xl border-2 bg-card p-2.5 text-center text-sm font-bold ${selected ? "border-tick-on" : "border-line"}`}
    >
      {children}
      <span className="mt-2 block">
        {label}
        {selected && " ✓"}
      </span>
    </button>
  );
}
