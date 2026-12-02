import { describe, expect, it } from "vitest";
import { localTime, remindersFor, type ReminderInput } from "./notify";

const debts = [
  { id: "car", name: "Car", dueDay: 28, paid: false, installment: 430_000 },
  { id: "card", name: "Card", dueDay: 3, paid: false, installment: 150_000 },
  { id: "gym", name: "Store", dueDay: null, paid: true, installment: 65_000 },
];
// Payday 25, cycle "2026-11" runs 25 Nov – 24 Dec. Reminders go out at 08:00.
const at = (date: string, hour = 8, over: Partial<ReminderInput> = {}): ReminderInput => ({
  today: date,
  hour,
  cycle: "2026-11",
  payday: 25,
  notifyHour: 8,
  off: [],
  currency: "ZAR",
  debts,
  ...over,
});
const keys = (i: ReminderInput) => remindersFor(i).map((r) => r.key);

describe("remindersFor", () => {
  it("sends nothing before the chosen hour, and still sends later that day", () => {
    expect(keys(at("2026-11-25", 7))).toEqual([]);
    expect(keys(at("2026-11-25", 11))).toEqual(["payday:2026-11"]);
  });

  it("payday: on the first day of the month", () => {
    expect(keys(at("2026-11-25"))).toEqual(["payday:2026-11"]);
  });

  it("mid-month: two weeks after payday, with what's still to pay", () => {
    const [r] = remindersFor(at("2026-12-09"));
    expect(r.key).toBe("midmonth:2026-11");
    expect(r.body).toBe("R5,800 still to pay this month across 2 debts. Review your payments to plan for month end.");
  });

  it("mid-month when everything's paid", () => {
    const paid = debts.map((d) => ({ ...d, paid: true }));
    expect(remindersFor(at("2026-12-09", 8, { debts: paid }))[0].body).toBe("Everything is paid this month. Nice work.");
  });

  it("due soon: two days before an unpaid debt's due day", () => {
    const r = remindersFor(at("2026-11-26"));
    expect(r.map((x) => x.key)).toEqual(["due:car:2026-11"]);
    expect(r[0].title).toBe("Car is due in 2 days");
    expect(r[0].body).toBe("R4,300 on 28 Nov.");
    expect(keys(at("2026-12-01"))).toEqual(["due:card:2026-11"]); // the 3rd falls in December of this cycle
  });

  it("overdue: the day after an unpaid due day", () => {
    expect(keys(at("2026-11-29"))).toEqual(["overdue:car:2026-11"]);
    const paidCar = debts.map((d) => (d.id === "car" ? { ...d, paid: true } : d));
    expect(keys(at("2026-11-29", 8, { debts: paidCar }))).toEqual([]);
  });

  it("leaves out reminders that are switched off", () => {
    expect(keys(at("2026-11-25", 8, { off: ["payday"] }))).toEqual([]);
    expect(keys(at("2026-11-26", 8, { off: ["due"] }))).toEqual([]);
  });
});

describe("localTime", () => {
  it("gives the date and hour in the user's time zone", () => {
    const t = new Date("2026-11-30T23:30:00Z");
    expect(localTime(t, "Africa/Johannesburg")).toEqual({ today: "2026-12-01", hour: 1 });
    expect(localTime(t, "America/New_York")).toEqual({ today: "2026-11-30", hour: 18 });
  });
});
