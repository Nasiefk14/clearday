"use client";

import { useState } from "react";
import { payoffWithExtra } from "@/lib/budget";
import { cycleMonthLabel, shiftCycle, type Cycle } from "@/lib/cycle";
import { formatMoney, parseMoney } from "@/lib/money";
import { Sheet } from "@/components/sheet";

type Debt = { id: string; name: string; balance: number; installment: number; rate: number };

const CHOICES = [0, 50_000, 100_000, 200_000];
type First = "interest" | "smallest";
const FIRST: Record<First, { name: string; hint: string }> = {
  interest: { name: "Highest interest", hint: "saves the most" },
  smallest: { name: "Smallest balance", hint: "quick wins" },
};

/** "What if I paid more?" card on Home and its calculator sheet. Changes nothing: it only works out dates. */
export function WhatIf({ debts, cycle, currency }: { debts: Debt[]; cycle: Cycle; currency: string }) {
  const [extra, setExtra] = useState(100_000);
  const [other, setOther] = useState(false);
  const [first, setFirst] = useState<First>("interest");
  const money = (c: number) => formatMoney(Math.round(c), currency);
  const rand = (c: number) => money(Math.round(c / 100) * 100);
  const label = (m: number | null) => (m === null ? "Not at this rate" : cycleMonthLabel(shiftCycle(cycle, m - 1)));
  const last = (months: (number | null)[]) => (months.includes(null) ? null : Math.max(...(months as number[])));
  const plan = (amount: number, f: First) => payoffWithExtra(debts, amount, { first: f, rollOver: true });

  // "Before" is today's plan exactly as Home shows it: each debt on its own installment, nothing moves on.
  const before = payoffWithExtra(debts, 0);
  const after = plan(extra, first);
  const was = last(before.months);
  const now = last(after.months);
  const sooner = was !== null && now !== null ? was - now : null;
  const hint = last(plan(100_000, "interest").months);
  const hintSooner = was !== null && hint !== null ? was - hint : 0;
  const hasRates = debts.some((d) => d.rate > 0);
  const total = debts.reduce((sum, d) => sum + d.installment, 0);
  const rows = debts.map((d, i) => ({ ...d, was: before.months[i], now: after.months[i] })).sort((a, b) => (a.now ?? 1e9) - (b.now ?? 1e9));

  // The other order, in one line, only when it actually comes out differently.
  const otherFirst: First = first === "interest" ? "smallest" : "interest";
  const alt = plan(extra, otherFirst);
  const altEnd = last(alt.months);
  const firstWin = (months: (number | null)[]) => Math.min(...months.map((m) => m ?? Infinity));
  const altExtraInterest = Math.round((alt.interest - after.interest) / 100) * 100;
  const altWinsSooner = firstWin(alt.months) < firstWin(after.months);
  const compare =
    now === null || altEnd === null || (altEnd === now && altExtraInterest === 0 && !altWinsSooner)
      ? null
      : [
          altEnd === now ? "same finish" : `finishes ${label(altEnd)}`,
          altExtraInterest !== 0 && hasRates && `${money(Math.abs(altExtraInterest))} ${altExtraInterest > 0 ? "more" : "less"} interest`,
        ]
          .filter(Boolean)
          .join(", ");

  return (
    <Sheet
      label="What if I paid more?"
      triggerClassName="card mt-2.5 flex w-full items-center justify-between gap-3 p-3.5 text-left"
      trigger={
        <>
          <span>
            <span className="block font-semibold">What if I paid more?</span>
            <span className="mt-0.5 block text-xs text-muted">
              {hintSooner > 0 ? (
                <>
                  {money(100_000)} extra a month → debt-free{" "}
                  <b className="text-ink">
                    {hintSooner} month{hintSooner === 1 ? "" : "s"} sooner
                  </b>
                </>
              ) : (
                "See how much sooner you could be debt-free"
              )}
            </span>
          </span>
          <span aria-hidden className="text-xl font-bold">
            ›
          </span>
        </>
      }
    >
      <h2 className="text-[26px] font-bold tracking-tight">What if I paid more?</h2>
      <p className="mt-1 mb-4 text-sm text-muted">Try an amount. Nothing changes until you edit a debt.</p>

      <span className="label">Extra each month</span>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {CHOICES.map((c) => (
          <Chip key={c} on={!other && extra === c} onClick={() => (setOther(false), setExtra(c))}>
            {money(c)}
          </Chip>
        ))}
        <Chip on={other} onClick={() => setOther(true)}>
          Other…
        </Chip>
      </div>
      {other && (
        <label className="mt-3 block">
          <span className="sr-only">Extra each month</span>
          <input
            autoFocus
            inputMode="decimal"
            placeholder="Amount"
            defaultValue={extra / 100}
            onChange={(e) => setExtra(parseMoney(e.target.value) ?? 0)}
            className="field"
          />
        </label>
      )}

      <p className="label mt-4">Which debt first?</p>
      <div role="group" aria-label="Which debt first?" className="mt-2 grid grid-cols-2 gap-1 rounded-[14px] bg-empty p-1">
        {(Object.keys(FIRST) as First[]).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={first === f}
            onClick={() => setFirst(f)}
            className={`min-h-11 rounded-[11px] px-2 py-2 text-[13px] leading-tight font-semibold ${first === f ? "bg-card shadow-sm" : "text-muted"}`}
          >
            {FIRST[f].name}
            <span className="block text-xs font-normal">{FIRST[f].hint}</span>
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-4 rounded-2xl bg-paper p-4">
        <p className="text-[13px] font-semibold text-muted">You&apos;d be debt-free</p>
        <p className="text-[40px] leading-tight font-bold tracking-tighter">
          <span className="rounded-[10px] bg-hl-bg px-(--hl-pad) text-hl">{label(now)}</span>
        </p>
        <p className="mt-1.5 text-sm text-muted">
          {was === null ? (
            "Right now your payments don't cover the interest"
          ) : (
            <>
              instead of {label(was)}
              {sooner !== null && sooner > 0 && (
                <>
                  {" · "}
                  <b className="text-ink">
                    {sooner} month{sooner === 1 ? "" : "s"} sooner
                  </b>
                </>
              )}
            </>
          )}
        </p>
        <p className="mt-0.5 text-sm text-muted">
          {!hasRates ? (
            "Add interest rates to your debts to see what you'd save"
          ) : was !== null && now !== null ? (
            <>
              <b className="text-ink">{rand(before.interest - after.interest)}</b> less interest
            </>
          ) : null}
        </p>
      </div>

      <p className="mt-3.5 text-xs text-muted">
        Keep paying {money(total)} a month in total{extra > 0 && " plus the extra"}. When a debt is paid off, its payment moves to the next one.
      </p>
      {compare && (
        <p className="mt-2.5 rounded-xl border border-dashed border-line px-3 py-2.5 text-[13px]">
          {FIRST[otherFirst].name} first: {compare}
          {altWinsSooner && (
            <>
              , but your first debt is gone in <b>{label(firstWin(alt.months))}</b>
            </>
          )}
          .
        </p>
      )}
      <ol className="mt-2">
        {rows.map((r, i) => (
          <li key={r.id} className="flex justify-between gap-3 border-t border-line py-2.5 text-sm">
            <span className="truncate font-semibold">
              <span className="inline-block w-5 font-normal text-muted">{i + 1}</span>
              {r.name}
            </span>
            <span className="shrink-0">
              {r.was !== r.now && <span className="mr-2 text-muted line-through">{label(r.was)}</span>}
              <b>{label(r.now)}</b>
            </span>
          </li>
        ))}
      </ol>
    </Sheet>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 rounded-full px-3 text-sm font-semibold ${on ? "bg-lime text-night" : "bg-empty"}`}
    >
      {children}
    </button>
  );
}
