import { describe, expect, it } from "vitest";
import { monthsToPayoff, payoffWithExtra, progress, rollForward, tally } from "./budget";

describe("rollForward", () => {
  const prev = [
    { debtId: "card", balance: 1_420_000, installment: 150_000, paid: true },
    { debtId: "car", balance: 9_600_000, installment: 430_000, paid: false },
    { debtId: "store", balance: 50_000, installment: 65_000, paid: true },
    { debtId: "closed", balance: 100_000, installment: 10_000, paid: true },
  ];
  const next = rollForward(prev, new Set(["card", "car", "store"]));

  it("subtracts the installment from paid debts", () => {
    expect(next.find((e) => e.debtId === "card")?.balance).toBe(1_270_000);
  });
  it("keeps the balance of unpaid debts", () => {
    expect(next.find((e) => e.debtId === "car")?.balance).toBe(9_600_000);
  });
  it("never goes below zero", () => {
    expect(next.find((e) => e.debtId === "store")?.balance).toBe(0);
  });
  it("skips closed debts", () => {
    expect(next.map((e) => e.debtId)).not.toContain("closed");
  });
  it("resets paid and keeps installments", () => {
    expect(next.every((e) => e.paid === false)).toBe(true);
    expect(next.find((e) => e.debtId === "car")?.installment).toBe(430_000);
  });
  it("is pure (does not mutate the previous month)", () => {
    expect(prev[0].balance).toBe(1_420_000);
  });
});

describe("tally", () => {
  const accounts = [
    { id: "main", salary: 1_850_000 },
    { id: "savings", salary: 900_000 },
  ];
  const entries = [
    { bankAccountId: "main", balance: 1_420_000, installment: 150_000 },
    { bankAccountId: "main", balance: 9_600_000, installment: 430_000 },
    { bankAccountId: "savings", balance: 380_000, installment: 65_000 },
    { bankAccountId: "savings", balance: 2_200_000, installment: 190_000 },
  ];
  const t = tally(accounts, entries);

  it("totals each bank account", () => {
    expect(t.byAccount.main).toEqual({ owed: 11_020_000, toPay: 580_000, salary: 1_850_000, leftOver: 1_270_000 });
    expect(t.byAccount.savings).toEqual({ owed: 2_580_000, toPay: 255_000, salary: 900_000, leftOver: 645_000 });
  });
  it("totals everything", () => {
    expect(t.total).toEqual({ owed: 13_600_000, toPay: 835_000, salary: 2_750_000, leftOver: 1_915_000 });
  });
  it("includes accounts with no debts and allows negative left over", () => {
    const r = tally([{ id: "a", salary: 100 }, { id: "b", salary: 0 }], [{ bankAccountId: "b", balance: 500, installment: 300 }]);
    expect(r.byAccount.a).toEqual({ owed: 0, toPay: 0, salary: 100, leftOver: 100 });
    expect(r.byAccount.b.leftOver).toBe(-300);
  });
});

describe("monthsToPayoff", () => {
  it("is a simple division without interest", () => {
    expect(monthsToPayoff(380_000, 65_000)).toBe(6);
  });
  it("includes monthly interest", () => {
    // R14,200 at 20.75% paying R1,500/month
    expect(monthsToPayoff(1_420_000, 150_000, 20.75)).toBe(11);
  });
  it("is 0 when already paid off", () => {
    expect(monthsToPayoff(0, 150_000)).toBe(0);
  });
  it("is null when it will never be paid off", () => {
    expect(monthsToPayoff(1_000_000, 0)).toBeNull();
    expect(monthsToPayoff(10_000_000, 50_000, 12)).toBeNull(); // interest R1,000 > installment R500
  });
});

describe("progress", () => {
  it("is the share paid off since the start", () => {
    expect(progress(13_600_000, 19_700_000)).toBeCloseTo(0.3096, 3);
  });
  it("is clamped and safe with no history", () => {
    expect(progress(0, 100)).toBe(1);
    expect(progress(150, 100)).toBe(0); // balance grew (fees/interest)
    expect(progress(100, 0)).toBe(0);
  });
});

describe("rollForward when a debt is cleared", () => {
  it("drops the installment to 0 once the balance reaches 0", () => {
    const [next] = rollForward([{ debtId: "glasses", balance: 60_000, installment: 60_000, paid: true }], new Set(["glasses"]));
    expect(next).toEqual({ debtId: "glasses", balance: 0, installment: 0, paid: false });
  });
});

describe("payoffWithExtra", () => {
  const card = { balance: 1_420_000, installment: 150_000, rate: 21 };
  const car = { balance: 9_600_000, installment: 430_000, rate: 11.5 };

  it("with no extra, matches monthsToPayoff for each debt", () => {
    const { months } = payoffWithExtra([card, car], 0);
    expect(months).toEqual([
      monthsToPayoff(card.balance, card.installment, card.rate),
      monthsToPayoff(car.balance, car.installment, car.rate),
    ]);
  });
  it("puts the extra on the highest-interest debt first", () => {
    const { months } = payoffWithExtra([car, card], 100_000);
    expect(months[1]).toBe(monthsToPayoff(card.balance, card.installment + 100_000, card.rate));
  });
  it("moves the extra to the next debt once one is paid off", () => {
    const { months } = payoffWithExtra([card, car], 100_000);
    expect(months[1]!).toBeLessThan(monthsToPayoff(car.balance, car.installment, car.rate)!);
  });
  it("spills extra left over in a month onto the next debt", () => {
    const small = { balance: 5_000, installment: 1_000, rate: 20 };
    const big = { balance: 100_000, installment: 10_000, rate: 0 };
    expect(payoffWithExtra([big, small], 50_000).months).toEqual([2, 1]);
  });
  it("can clear a debt whose installment doesn't cover the interest", () => {
    const stuck = { balance: 1_000_000, installment: 10_000, rate: 24 };
    expect(payoffWithExtra([stuck], 0).months).toEqual([null]);
    expect(payoffWithExtra([stuck], 50_000).months[0]).toBeGreaterThan(0);
  });
  it("costs less interest with extra", () => {
    expect(payoffWithExtra([card, car], 100_000).interest).toBeLessThan(payoffWithExtra([card, car], 0).interest);
  });
  it("counts a paid-off debt as 0 months", () => {
    expect(payoffWithExtra([{ balance: 0, installment: 0, rate: 0 }], 50_000).months).toEqual([0]);
  });
});

describe("payoffWithExtra with rollOver and first", () => {
  const a = { balance: 100_000, installment: 50_000, rate: 0 };
  const b = { balance: 300_000, installment: 50_000, rate: 0 };

  it("moves a cleared debt's installment on to the next debt", () => {
    expect(payoffWithExtra([a, b], 0).months).toEqual([2, 6]);
    expect(payoffWithExtra([a, b], 0, { rollOver: true }).months).toEqual([2, 4]);
  });
  it("moves on the unused part of an installment in the month a debt clears", () => {
    const small = { balance: 70_000, installment: 50_000, rate: 0 };
    const next = { balance: 230_000, installment: 50_000, rate: 0 };
    expect(payoffWithExtra([small, next], 0, { rollOver: true }).months).toEqual([2, 3]);
  });
  it("puts the extra on the smallest balance first when asked", () => {
    const big = { balance: 1_000_000, installment: 50_000, rate: 20 };
    const small = { balance: 200_000, installment: 20_000, rate: 0 };
    const { months } = payoffWithExtra([big, small], 30_000, { first: "smallest" });
    expect(months[1]).toBe(monthsToPayoff(small.balance, small.installment + 30_000, 0));
  });
  it("still defaults to highest interest first", () => {
    const big = { balance: 1_000_000, installment: 50_000, rate: 20 };
    const small = { balance: 200_000, installment: 20_000, rate: 0 };
    expect(payoffWithExtra([big, small], 30_000).months[0]).toBe(monthsToPayoff(big.balance, big.installment + 30_000, 20));
  });
});
