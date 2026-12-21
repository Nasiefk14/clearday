"use client";

import { useState } from "react";
import { payoffWithExtra } from "@/lib/budget";
import { cycleMonthLabel, shiftCycle, type Cycle } from "@/lib/cycle";
import { formatMoney, parseMoney } from "@/lib/money";
import { Sheet } from "@/components/sheet";

type Debt = { id: string; name: string; balance: number; installment: number; rate: number };

const CHOICES = [50_000, 100_000, 200_000];

/** "What if I paid more?" card on Home and its calculator sheet. Changes nothing: it only works out dates. */
export function WhatIf({ debts, cycle, currency }: { debts: Debt[]; cycle: Cycle; currency: string }) {
  const [extra, setExtra] = useState(100_000);
  const [other, setOther] = useState(false);
  const money = (c: number) => formatMoney(Math.round(c), currency);
  const label = (m: number | null) => (m === null ? "Not at this rate" : cycleMonthLabel(shiftCycle(cycle, m - 1)));
  const last = (months: (number | null)[]) => (months.includes(null) ? null : Math.max(...(months as number[])));

  const before = payoffWithExtra(debts, 0);
  const after = payoffWithExtra(debts, extra);
  const was = last(before.months);
  const now = last(after.months);
  const sooner = was !== null && now !== null ? was - now : null;
  const hint = last(payoffWithExtra(debts, 100_000).months);
  const hintSooner = was !== null && hint !== null ? was - hint : 0;
  const hasRates = debts.some((d) => d.rate > 0);
  const rows = debts.map((d, i) => ({ ...d, was: before.months[i], now: after.months[i] })).sort((a, b) => (a.now ?? 1e9) - (b.now ?? 1e9));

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
      <div className="mt-2 flex flex-wrap gap-2">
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
              <b className="text-ink">{money(Math.round((before.interest - after.interest) / 100) * 100)}</b> less interest
            </>
          ) : null}
        </p>
      </div>

      <p className="mt-3.5 text-xs text-muted">
        The extra goes to your highest-interest debt first. When one is paid off, the extra moves to the next.
      </p>
      <ul className="mt-2">
        {rows.map((r) => (
          <li key={r.id} className="flex justify-between gap-3 border-t border-line py-2.5 text-sm">
            <span className="truncate font-semibold">{r.name}</span>
            <span className="shrink-0">
              {r.was !== r.now && <span className="mr-2 text-muted line-through">{label(r.was)}</span>}
              <b>{label(r.now)}</b>
            </span>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 rounded-full px-3.5 text-sm font-semibold ${on ? "bg-lime text-night" : "bg-empty"}`}
    >
      {children}
    </button>
  );
}
