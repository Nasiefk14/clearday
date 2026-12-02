import Link from "next/link";
import { requireUserId } from "@/auth";
import { getHistory, getUser } from "@/lib/data";
import { cycleFor, cycleMonthLabel, type Cycle } from "@/lib/cycle";
import { formatMoney } from "@/lib/money";

type History = Awaited<ReturnType<typeof getHistory>>;
type Money = (cents: number) => string;

export default async function HistoryPage({ searchParams }: PageProps<"/history">) {
  const userId = await requireUserId();
  const user = await getUser(userId);
  const history = await getHistory(userId, cycleFor(new Date(), user.payday));
  const byDebt = (await searchParams).view === "debts";
  const money: Money = (c) => formatMoney(c, user.currency);

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">History</h1>
      <p className="mt-1 text-muted">{byDebt ? "How each debt has come down" : "What you owed each month, like a spreadsheet"}</p>

      <nav aria-label="History view" className="card my-4 flex p-1">
        {[
          { label: "Table", href: "/history", on: !byDebt },
          { label: "By debt", href: "/history?view=debts", on: byDebt },
        ].map((t) => (
          <Link
            key={t.label}
            href={t.href as "/history"}
            aria-current={t.on ? "page" : undefined}
            className={`flex-1 rounded-xl py-2.5 text-center text-sm font-semibold transition-colors ${t.on ? "bg-lime text-night" : "text-muted"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {history.debts.length === 0 ? (
        <p className="card p-4 text-muted">Nothing yet. Add a debt and its months will build up here.</p>
      ) : byDebt ? (
        <ByDebt history={history} money={money} />
      ) : (
        <Table history={history} money={money} />
      )}
    </>
  );
}

const short = (c: Cycle) => cycleMonthLabel(c).split(" ");

function Table({ history: { months, debts, totals, costs }, money }: { history: History; money: Money }) {
  return (
    <>
      <p className="mb-2 text-xs text-muted">Swipe sideways for older months · grey = filled in for you</p>
      {/* dir=rtl makes the scroll start at the newest (right-hand) month without any JavaScript. */}
      <div dir="rtl" className="-mx-5 overflow-x-auto">
        <table dir="ltr" className="border-separate border-spacing-0 text-sm tabular-nums">
          <thead>
            <tr>
              <th className="sticky left-0 z-1 bg-paper pl-5" />
              {months.map((m, i) => (
                <th key={m} scope="col" className={`px-2.5 pb-2 text-right text-xs font-semibold ${i === months.length - 1 ? "text-ink" : "text-muted"}`}>
                  {short(m)[0]}
                  <span className="block font-normal">{short(m)[1]}</span>
                </th>
              ))}
              <td className="pr-3" />
            </tr>
          </thead>
          <tbody>
            {debts.map((d) => (
              <tr key={d.id}>
                <th scope="row" className="sticky left-0 z-1 min-w-32 border-b border-line bg-paper py-2.5 pr-3 pl-5 text-left font-semibold">
                  <span className={d.closed ? "text-muted line-through" : ""}>{d.name}</span>
                  <span className="block text-xs font-normal text-muted">{d.account}</span>
                </th>
                {months.map((m) => {
                  const c = d.cells[m];
                  return (
                    <td key={m} className={`border-b border-line px-2.5 py-2.5 text-right whitespace-nowrap ${c?.auto ? "text-muted" : ""}`}>
                      {!c ? (
                        <span className="text-muted">—</span>
                      ) : c.balance === 0 ? (
                        <span className="rounded-md bg-lime px-1.5 py-0.5 font-bold text-night">0 ✓</span>
                      ) : (
                        <>
                          {money(c.balance)}
                          <span className="block text-xs text-muted">
                            {money(c.installment)}
                            {c.auto && " · auto"}
                          </span>
                        </>
                      )}
                    </td>
                  );
                })}
                <td className="border-b border-line pr-3" />
              </tr>
            ))}
            {months.some((m) => costs[m] > 0) && (
              <TotalRow label="Monthly costs" months={months} value={(m) => <span className="text-muted">{costs[m] ? money(costs[m]) : "—"}</span>} />
            )}
            <TotalRow label="Total owed" months={months} value={(m) => <b>{money(totals[m].owed)}</b>} />
            <TotalRow
              label="Left over"
              months={months}
              value={(m) => <b className={totals[m].leftOver < 0 ? "text-neg" : "text-hl"}>{money(totals[m].leftOver)}</b>}
            />
          </tbody>
        </table>
      </div>
    </>
  );
}

function TotalRow({ label, months, value }: { label: string; months: Cycle[]; value: (m: Cycle) => React.ReactNode }) {
  return (
    <tr>
      <th scope="row" className="sticky left-0 z-1 bg-paper pt-3 pr-3 pl-5 text-left font-bold">
        {label}
      </th>
      {months.map((m) => (
        <td key={m} className="px-2.5 pt-3 text-right whitespace-nowrap">
          {value(m)}
        </td>
      ))}
      <td />
    </tr>
  );
}

function ByDebt({ history: { months, debts }, money }: { history: History; money: Money }) {
  const recent = months.slice(-6);
  return (
    <>
      <p className="mb-2 text-xs text-muted">
        Last {recent.length} months · striped = filled in for you
      </p>
      <ul className="space-y-2">
        {debts.map((d) => {
          const latest = d.cells[recent.findLast((m) => d.cells[m]) ?? ""];
          const clearedIn = latest?.balance === 0 ? months.find((m) => d.cells[m]?.balance === 0) : undefined;
          const max = Math.max(1, ...recent.map((m) => d.cells[m]?.balance ?? 0));
          return (
            <li key={d.id} className="card p-4">
              <div className="flex justify-between gap-3">
                <div className="min-w-0">
                  <p className={`truncate font-semibold ${d.closed ? "text-muted line-through" : ""}`}>{d.name}</p>
                  <p className="text-sm text-muted">
                    {d.account}
                    {latest && latest.installment > 0 && ` · ${money(latest.installment)}/month`}
                  </p>
                </div>
                {clearedIn ? (
                  <span className="h-fit shrink-0 rounded-md bg-lime px-2 py-0.5 text-sm font-bold text-night">Paid off · {short(clearedIn)[0]}</span>
                ) : (
                  latest && (
                    <p className="shrink-0 text-right">
                      <b>{money(latest.balance)}</b> <span className="text-muted">left</span>
                    </p>
                  )
                )}
              </div>
              <div className="mt-3 flex h-16 items-end gap-1.5" aria-hidden>
                {recent.map((m) => {
                  const c = d.cells[m];
                  return (
                    <div key={m} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                      <div
                        className={`w-full rounded ${!c ? "" : c.balance === 0 ? "h-1 bg-lime" : "bg-muted/40"}`}
                        style={
                          c && c.balance > 0
                            ? {
                                height: `${Math.max(6, (c.balance / max) * 44)}px`,
                                // Stripes mark a month the app carried over rather than one you entered.
                                backgroundImage: c.auto ? "repeating-linear-gradient(135deg, transparent 0 4px, var(--card) 4px 8px)" : undefined,
                              }
                            : undefined
                        }
                      />
                      <span className="text-[10px] text-muted">{short(m)[0][0]}</span>
                    </div>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
