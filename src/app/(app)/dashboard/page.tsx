import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUserId } from "@/auth";
import { getCycleView, getUser } from "@/lib/data";
import { cycleMonthLabel, cycleMonthName, cycleRange, dueDateIn, pickCycle, shiftCycle, type Cycle } from "@/lib/cycle";
import { progress } from "@/lib/budget";
import { formatMoney, formatMoneyShort } from "@/lib/money";
import { DEBT_EMOJI } from "@/lib/options";
import { Sheet } from "@/components/sheet";
import { SaveButton } from "@/components/save-button";
import { InstallCard } from "@/components/install";
import { DeleteDebt } from "@/components/delete-debt";
import { WhatIf } from "@/components/what-if";
import { RELEASES, hasNews } from "@/lib/whats-new";
import { markNewsSeenAction, saveDebtAction, setDebtClosedAction, setPaidAction, setSalariesAction } from "../actions";

const DAY = 86_400_000;

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const userId = await requireUserId();
  const user = await getUser(userId);
  const { cycle, current } = pickCycle((await searchParams).cycle, user.payday);
  const { accounts, totals, started, startedByDebt, first } = await getCycleView(userId, cycle);
  // Nothing exists before the first month, so don't let an old link or the ‹ arrow land there.
  if (first && cycle < first) redirect(`/dashboard?cycle=${first}`);
  const playful = user.style === "PLAYFUL";
  const money = (c: number) => formatMoney(c, user.currency);

  if (accounts.length === 0 || first === null) {
    const steps = [
      { done: accounts.length > 0, title: "Add your bank accounts", hint: "The accounts your payments go off from" },
      { done: false, title: "Add what you owe", hint: "Each debt, what's left on it and what you pay each month" },
      { done: false, title: "Enter your salary", hint: "Then you'll see what's left over and your debt-free date" },
    ];
    return (
      <div className="mt-6">
        <h1 className="text-3xl font-bold tracking-tight">Let&apos;s get you set up</h1>
        <p className="mt-2 text-muted">Three steps, about five minutes.</p>
        <ol className="mt-6 space-y-2">
          {steps.map((s, i) => (
            <li key={s.title} className={`card flex gap-3 p-4 ${s.done ? "opacity-55" : ""}`}>
              <span className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${s.done ? "bg-lime text-night" : "bg-empty"}`}>
                {s.done ? "✓" : i + 1}
              </span>
              <span>
                <span className="block font-semibold">{s.title}</span>
                <span className="block text-sm text-muted">{s.hint}</span>
              </span>
            </li>
          ))}
        </ol>
        <Link href={accounts.length ? "/manage#add-debt" : "/manage#accounts"} className="btn mt-6 w-full">
          {accounts.length ? "Add my first debt" : "Add a bank account"}
        </Link>
      </div>
    );
  }

  const owed = totals.total.owed;
  const pct = progress(owed, started);
  const owing = accounts.flatMap((a) => a.debts).filter((d) => d.entry.balance > 0);
  const debtFree = debtFreeLabel(cycle, owing.map((d) => d.monthsLeft));

  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const payments = accounts.flatMap((a) =>
    a.debts.map((d) => {
      const days =
        cycle === current && !d.entry.paid && d.dueDay
          ? Math.round((dueDateIn(cycle, user.payday, d.dueDay).getTime() - today) / DAY)
          : null;
      const due = days === null ? null : days < 0 ? "overdue" : days === 0 ? "due today" : `due in ${days} day${days === 1 ? "" : "s"}`;
      return { ...d, account: a, due, started: startedByDebt.get(d.id) ?? d.entry.balance };
    }),
  );
  const paidCount = payments.filter((p) => p.entry.paid).length;
  const costs = accounts.flatMap((a) => a.costs.map((c) => ({ ...c, account: a.name })));
  const month = cycleMonthLabel(cycle).split(" ")[0];
  const planning = cycle > current;
  const next = shiftCycle(cycle, 1);
  const allPaid = cycle === current && payments.length > 0 && paidCount === payments.length;

  return (
    <>
      <InstallCard />
      <TopBar playful={playful} name={user.name} cycle={cycle} current={current} first={first} month={month} />
      {hasNews(user.seenVersion) && <NewsCard />}

      {allPaid && (
        <Link href={`/dashboard?cycle=${next}`} className="mt-5 flex items-center justify-between rounded-2xl bg-lime px-4 py-3.5 text-night">
          <span>
            <span className="block font-bold">{cycleMonthName(cycle)} is all paid ✓</span>
            <span className="block text-xs font-semibold text-lime-ink">Get {cycleMonthName(next)} ready before payday</span>
          </span>
          <span className="shrink-0 pl-3 font-bold whitespace-nowrap">Plan {cycleMonthName(next)} ›</span>
        </Link>
      )}
      {planning && (
        <div className="card mt-5 border-2 border-dashed border-line p-3.5">
          <p className="font-semibold">Planning ahead</p>
          <p className="text-sm text-muted">
            This is {cycleMonthName(cycle)}&apos;s money, paid on{" "}
            {cycleRange(cycle, user.payday).start.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}. Change
            anything you like; reminders start on payday.
          </p>
        </div>
      )}

      {playful ? (
        <section className="mt-5 rounded-[28px] bg-lime p-5 text-night">
          <p className="text-sm font-extrabold text-lime-ink">You&apos;ve paid off</p>
          <p className="text-5xl font-black">{Math.round(pct * 100)}%</p>
          <div className="relative my-3 h-4 rounded-full bg-night/10" role="progressbar" aria-valuenow={Math.round(pct * 100)} aria-label="Paid off">
            <div className="absolute inset-y-0 left-0 rounded-full bg-night" style={{ width: `${pct * 100}%` }} />
            <span aria-hidden className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-xl" style={{ left: `${pct * 100}%` }}>
              🏃
            </span>
          </div>
          <div className="flex justify-between text-sm font-extrabold">
            <span>{money(owed)} to go</span>
            <span>🏁 {debtFree ?? "not yet"}</span>
          </div>
        </section>
      ) : (
        <section className="mt-7">
          <h1 className="text-6xl leading-none font-bold tracking-tighter">
            <span className="rounded-xl bg-hl-bg px-(--hl-pad) text-hl">{Math.round(pct * 100)}%</span> paid
          </h1>
          <p className="mt-2 text-muted">
            {money(owed)} left{debtFree && ` · debt-free ${debtFree}`}
          </p>
          <Blocks count={10} filled={Math.round(pct * 10)} className="mt-5 mb-2.5 h-6.5 gap-1" />
          <div className="flex justify-between text-sm text-muted">
            <span>Started {formatMoneyShort(started, user.currency)}</span>
            <b className="text-ink">{debtFree ?? "Not at this rate"}</b>
          </div>
        </section>
      )}

      <div className={`grid grid-cols-2 gap-2.5 ${playful ? "mt-3.5" : "mt-6"}`}>
        <div className="card p-3.5">
          <p className="text-xs font-semibold text-muted">Going out</p>
          <p className="text-[22px] font-bold">{money(totals.total.toPay)}</p>
        </div>
        <Sheet
          label="Edit salary"
          triggerClassName="rounded-2xl bg-lime p-3.5 text-left text-night"
          trigger={
            <>
              <span className="block text-xs font-semibold text-lime-ink">Left over{playful && " 🎉"}</span>
              <span className={`block text-[22px] font-bold ${totals.total.leftOver < 0 ? "text-red-700" : ""}`}>
                {money(totals.total.leftOver)}
              </span>
              <span className="block text-xs font-semibold text-lime-ink">Edit salary ›</span>
            </>
          }
        >
          <h2 className="text-2xl font-bold">Salary this month</h2>
          <p className="mt-1 mb-4 text-sm text-muted">What gets paid into each account. Left over = salary − payments.</p>
          <form action={setSalariesAction} className="space-y-3">
            <input type="hidden" name="cycle" value={cycle} />
            {accounts.map((a) => (
              <label key={a.id} className="block">
                <span className="label">{a.name}</span>
                <input name={`salary:${a.id}`} inputMode="decimal" required defaultValue={a.salary / 100} className="field mt-1" />
              </label>
            ))}
            <SaveButton className="btn w-full">Done</SaveButton>
          </form>
        </Sheet>
      </div>
      {owing.length > 0 && (
        <WhatIf
          cycle={cycle}
          currency={user.currency}
          debts={owing.map((d) => ({ id: d.id, name: d.name, balance: d.entry.balance, installment: d.entry.installment, rate: d.interestRate ?? 0 }))}
        />
      )}

      <h2 className={`mt-6 mb-2 flex justify-between px-0.5 ${playful ? "font-black" : "text-sm text-muted"}`}>
        <span>
          {planning ? cycleMonthName(cycle) : playful ? "This month's payments" : "This month"}
          <span className="block text-xs font-normal text-muted">Tap a debt to edit · tick when paid</span>
        </span>
        <span className="text-sm font-semibold text-muted">
          {paidCount} of {payments.length} paid
        </span>
      </h2>

      <ul className="space-y-1.5">
        {payments.map((p) => (
          <li key={p.id} className={`card flex items-center gap-3 px-3.5 py-3 ${p.entry.paid ? "opacity-55" : ""} ${playful ? "rounded-[18px]" : ""}`}>
            {!playful && <Tick id={p.entry.id} paid={p.entry.paid} name={p.name} />}
            <Sheet
              label={`Edit ${p.name}`}
              triggerClassName="flex min-w-0 flex-1 items-center gap-3 text-left"
              trigger={
                <>
                  {playful && (
                    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-empty text-lg">
                      {DEBT_EMOJI[p.type]}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate ${playful ? "font-extrabold" : "font-semibold"}`}>{p.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {playful
                        ? p.due
                          ? `${money(p.entry.installment)} · ${p.due}`
                          : p.account.name
                        : [p.account.name, p.due?.replace("due in ", "")].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  {!playful && <span className="font-semibold">{money(p.entry.installment)}</span>}
                </>
              }
            >
              <h2 className={`text-[26px] tracking-tight ${playful ? "font-black" : "font-bold"}`}>
                {playful && `${DEBT_EMOJI[p.type]} `}
                {p.name}
              </h2>
              <p className="mt-1 mb-3.5 text-sm text-muted">
                {p.entry.balance === 0
                  ? "Paid off"
                  : p.monthsLeft === null
                    ? "The installment doesn't cover the interest"
                    : `Debt-free ${cycleMonthLabel(shiftCycle(cycle, p.monthsLeft - 1))}`}{" "}
                · from {p.account.name}
              </p>
              {playful ? (
                <div className="mb-4 h-3 overflow-hidden rounded-full bg-empty">
                  <div className="h-full rounded-full bg-lime" style={{ width: `${progress(p.entry.balance, p.started) * 100}%` }} />
                </div>
              ) : (
                <Blocks count={20} filled={Math.round(progress(p.entry.balance, p.started) * 20)} className="mb-4 h-2.5 gap-0.75" />
              )}
              <form action={saveDebtAction} className="grid grid-cols-2 gap-x-2.5 gap-y-3">
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="entryId" value={p.entry.id} />
                <input type="hidden" name="name" value={p.name} />
                <input type="hidden" name="type" value={p.type} />
                <Field label="Still owe">
                  <input name="balance" inputMode="decimal" required defaultValue={p.entry.balance / 100} className="field" />
                </Field>
                <Field label="Pay each month">
                  <input name="installment" inputMode="decimal" required defaultValue={p.entry.installment / 100} className="field" />
                </Field>
                <Field label="Interest % a year">
                  <input name="interestRate" inputMode="decimal" defaultValue={p.interestRate ?? ""} placeholder="optional" className="field" />
                </Field>
                <Field label="Due on (day)">
                  <input name="dueDay" type="number" min={1} max={31} defaultValue={p.dueDay ?? ""} placeholder="optional" className="field" />
                </Field>
                <Field label="Paid from" wide>
                  <select name="bankAccountId" defaultValue={p.account.id} className="field">
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <SaveButton className="btn col-span-2 mt-1">Done</SaveButton>
              </form>
              <form action={setDebtClosedAction} className="mt-3 text-center">
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="closed" value="1" />
                <button className="text-sm font-semibold text-muted underline">Mark as fully paid off</button>
              </form>
              <div className="mt-3 text-center">
                <DeleteDebt id={p.id} name={p.name} />
              </div>
            </Sheet>
            {playful && <Tick id={p.entry.id} paid={p.entry.paid} name={p.name} />}
          </li>
        ))}
      </ul>

      <Link href="/manage#add-debt" className="mt-2 block rounded-2xl border-2 border-dashed border-line py-3 text-center text-sm font-semibold text-muted">
        + Add a debt
      </Link>

      {costs.length > 0 && (
        <>
          <h2 className={`mt-6 mb-2 flex justify-between px-0.5 ${playful ? "font-black" : "text-sm text-muted"}`}>
            <span>Monthly costs</span>
            <span className="text-sm font-semibold text-muted">{money(costs.reduce((sum, c) => sum + c.amount, 0))}</span>
          </h2>
          <Link href="/manage#costs" className={`card block divide-y divide-line px-3.5 ${playful ? "rounded-[18px]" : ""}`}>
            {costs.map((c) => (
              <span key={c.id} className="flex items-center justify-between py-2.5">
                <span>
                  <span className="block font-semibold">{c.name}</span>
                  <span className="block text-xs text-muted">{c.account}</span>
                </span>
                <span className="font-semibold">{money(c.amount)}</span>
              </span>
            ))}
          </Link>
        </>
      )}
    </>
  );
}

/** Shown once after an update: opening What's new or tapping × hides it until the next release. */
function NewsCard() {
  return (
    <div className="card mt-5 flex items-start gap-3 p-3.5">
      <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-lime" />
      <Link href="/whats-new" className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-muted">New in Clearday</span>
        <span className="mt-0.5 block font-semibold">{RELEASES[0].headline}</span>
        <span className="mt-1.5 block text-sm font-bold">What&apos;s new ›</span>
      </Link>
      <form action={markNewsSeenAction}>
        <button aria-label="Hide what's new" className="-mt-2.5 -mr-2.5 grid size-11 place-items-center text-xl text-muted">
          ×
        </button>
      </form>
    </div>
  );
}

function debtFreeLabel(cycle: Cycle, months: (number | null)[]) {
  if (months.length === 0) return "now";
  if (months.includes(null)) return null;
  return cycleMonthLabel(shiftCycle(cycle, Math.max(...(months as number[])) - 1));
}

function TopBar({
  playful,
  name,
  cycle,
  current,
  first,
  month,
}: {
  playful: boolean;
  name: string | null;
  cycle: Cycle;
  current: Cycle;
  first: Cycle | null;
  month: string;
}) {
  const next = shiftCycle(cycle, 1);
  const prev = shiftCycle(cycle, -1);
  const href = (c: Cycle) => (c === current ? "/dashboard" : `/dashboard?cycle=${c}`);
  return (
    <header className="flex items-center justify-between">
      <span className={`text-[22px] ${playful ? "font-black" : "font-bold"}`}>Hey {name?.split(" ")[0] ?? "there"} 👋</span>
      <nav className="flex items-center gap-1">
        <div className={`flex items-center text-sm font-bold ${playful ? "rounded-full bg-card px-1 shadow-shade" : "text-muted uppercase"}`}>
          {first && prev >= first ? (
            <Link href={href(prev)} aria-label="Previous month" className="grid size-11 place-items-center text-lg">
              ‹
            </Link>
          ) : (
            <span aria-hidden className="grid size-11 place-items-center text-lg opacity-30">
              ‹
            </span>
          )}
          <span className={playful ? "text-ink" : ""}>{month}</span>
          {next <= shiftCycle(current, 1) ? (
            <Link href={href(next)} aria-label="Next month" className="grid size-11 place-items-center text-lg">
              ›
            </Link>
          ) : (
            <span aria-hidden className="grid size-11 place-items-center text-lg opacity-30">
              ›
            </span>
          )}
        </div>
      </nav>
    </header>
  );
}

function Blocks({ count, filled, className }: { count: number; filled: number; className: string }) {
  return (
    <div className={`flex ${className}`} role="progressbar" aria-valuenow={Math.round((filled / count) * 100)} aria-label="Paid off">
      {Array.from({ length: count }, (_, i) => (
        <i key={i} className={`flex-1 rounded-md ${i < filled ? "bg-lime" : "bg-empty"}`} />
      ))}
    </div>
  );
}

function Tick({ id, paid, name }: { id: string; paid: boolean; name: string }) {
  return (
    <form action={setPaidAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="paid" value={paid ? "0" : "1"} />
      <button
        aria-label={paid ? `Mark ${name} as not paid` : `Mark ${name} as paid`}
        aria-pressed={paid}
        className={`grid size-7 shrink-0 place-items-center rounded-lg border-2 text-sm font-black text-night ${
          paid ? "border-tick-on bg-lime" : "border-line"
        }`}
      >
        {paid ? "✓" : ""}
      </button>
    </form>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`block ${wide ? "col-span-2" : ""}`}>
      <span className="label">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
