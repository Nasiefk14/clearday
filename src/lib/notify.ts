import { cycleRange, dueDateIn, type Cycle } from "@/lib/cycle";
import { formatMoney } from "@/lib/money";

export type ReminderInput = {
  today: string; // the user's local date, "2026-12-09"
  hour: number; // the user's local hour, 0–23
  cycle: Cycle; // the month (pay cycle) today falls in
  payday: number;
  notifyHour: number;
  off: string[]; // reminder types switched off in Settings
  currency: string;
  debts: { id: string; name: string; dueDay: number | null; paid: boolean; installment: number }[];
};

/** A reminder to send. `key` is unique per user and occasion, so the same reminder is never sent twice. */
export type Reminder = { key: string; title: string; body: string; url: string };

const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const shortDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Which reminders are due right now for one user. Pure: the caller supplies the local time and this month's debts. */
export function remindersFor(i: ReminderInput): Reminder[] {
  // From the chosen hour on, not only in it: the hourly timer can run late or skip a beat. The send log stops repeats.
  if (i.hour < i.notifyHour) return [];
  const on = (type: string) => !i.off.includes(type);
  const money = (c: number) => formatMoney(c, i.currency);
  const { start } = cycleRange(i.cycle, i.payday);
  const out: Reminder[] = [];

  if (on("payday") && i.today === iso(start)) {
    out.push({
      key: `payday:${i.cycle}`,
      title: "It's payday",
      body: "A new month has started. Tick off what you paid last month and check your salary.",
      url: "/dashboard",
    });
  }

  if (on("midmonth") && i.today === iso(new Date(start.getTime() + 14 * DAY))) {
    const unpaid = i.debts.filter((d) => !d.paid && d.installment > 0);
    const left = unpaid.reduce((sum, d) => sum + d.installment, 0);
    out.push({
      key: `midmonth:${i.cycle}`,
      title: "Mid-month check-in",
      body: unpaid.length
        ? `${money(left)} still to pay this month across ${unpaid.length} debt${unpaid.length === 1 ? "" : "s"}. Review your payments to plan for month end.`
        : "Everything is paid this month. Nice work.",
      url: "/dashboard",
    });
  }

  // shortcut: only looks inside this month, so a due day in the first two days of next month, or an overdue
  // one from the last day of last month, is skipped; check the neighbouring months too if that matters.
  for (const d of i.debts) {
    if (d.paid || d.dueDay === null || d.installment === 0) continue;
    const due = dueDateIn(i.cycle, i.payday, d.dueDay);
    if (on("due") && iso(new Date(due.getTime() - 2 * DAY)) === i.today) {
      out.push({ key: `due:${d.id}:${i.cycle}`, title: `${d.name} is due in 2 days`, body: `${money(d.installment)} on ${shortDate(due)}.`, url: "/dashboard" });
    }
    if (on("overdue") && iso(new Date(due.getTime() + DAY)) === i.today) {
      out.push({
        key: `overdue:${d.id}:${i.cycle}`,
        title: `${d.name} was due yesterday`,
        body: `${money(d.installment)} isn't ticked yet. Tick it if it's paid.`,
        url: "/dashboard",
      });
    }
  }
  return out;
}

/** The date and hour it is right now for someone in `timeZone`. */
export function localTime(now: Date, timeZone: string): { today: string; hour: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return { today: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}
