import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  NotFoundError,
  createBankAccount,
  createCost,
  listPushSubscriptions,
  removePushSubscription,
  savePushSubscription,
  updateNotifySettings,
  deleteUser,
  exportData,
  createDebt,
  deleteBankAccount,
  deleteDebt,
  getCycleView,
  getHistory,
  renameBankAccount,
  setDebtClosed,
  setSalary,
  stopCost,
  updateCost,
  updateDebt,
  updateEntry,
  getUser,
  markNewsSeen,
} from "@/lib/data";
import { LATEST } from "@/lib/whats-new";

const debt = (bankAccountId: string, name: string, balance: number, installment: number) => ({
  bankAccountId,
  name,
  type: "OTHER" as const,
  interestRate: null,
  dueDay: null,
  balance,
  installment,
});

async function makeUser(email: string) {
  const user = await prisma.user.create({ data: { email } });
  const main = await createBankAccount(user.id, "Main");
  const savings = await createBankAccount(user.id, "Savings");
  return { id: user.id, main: main.id, savings: savings.id };
}

beforeEach(async () => {
  await prisma.user.deleteMany();
});
afterAll(() => prisma.$disconnect());

describe("carry-over between cycles", () => {
  it("rolls paid debts forward, keeps unpaid ones, drops closed ones and copies salary", async () => {
    const u = await makeUser("a@test.com");
    const card = await createDebt(u.id, debt(u.main, "Card", 1_420_000, 150_000), "2026-10");
    const car = await createDebt(u.id, debt(u.main, "Car", 9_600_000, 430_000), "2026-10");
    const old = await createDebt(u.id, debt(u.savings, "Old", 50_000, 50_000), "2026-10");
    await setSalary(u.id, u.main, "2026-10", 1_850_000);

    const oct = await getCycleView(u.id, "2026-10");
    const cardEntry = oct.accounts[0].debts.find((d) => d.id === card.id)!.entry;
    await updateEntry(u.id, cardEntry.id, { paid: true });
    await setDebtClosed(u.id, old.id, true);

    const nov = await getCycleView(u.id, "2026-11");
    const novDebts = nov.accounts.flatMap((a) => a.debts);
    expect(novDebts.find((d) => d.id === card.id)!.entry).toMatchObject({ balance: 1_270_000, paid: false });
    expect(novDebts.find((d) => d.id === car.id)!.entry.balance).toBe(9_600_000);
    expect(novDebts.map((d) => d.id)).not.toContain(old.id);
    expect(nov.accounts[0].salary).toBe(1_850_000);
    expect(nov.totals.total).toEqual({ owed: 10_870_000, toPay: 580_000, salary: 1_850_000, leftOver: 1_270_000 });
    // Progress baseline: first recorded balances, including the closed debt (closing counts as paid off).
    expect(nov.started).toBe(1_420_000 + 9_600_000 + 50_000);
  });

  it("is idempotent", async () => {
    const u = await makeUser("a@test.com");
    await createDebt(u.id, debt(u.main, "Card", 100_000, 10_000), "2026-10");
    await getCycleView(u.id, "2026-11");
    await getCycleView(u.id, "2026-11");
    expect(await prisma.monthEntry.count({ where: { cycle: "2026-11" } })).toBe(1);
  });
});

describe("user isolation", () => {
  it("user B can never see or change user A's data", async () => {
    const a = await makeUser("a@test.com");
    const b = await makeUser("b@test.com");
    const aDebt = await createDebt(a.id, debt(a.main, "A's card", 500_000, 50_000), "2026-11");
    const aEntry = (await getCycleView(a.id, "2026-11")).accounts[0].debts[0].entry;

    const bView = await getCycleView(b.id, "2026-11");
    expect(bView.accounts.flatMap((x) => x.debts)).toHaveLength(0);
    expect(bView.accounts.map((x) => x.id)).not.toContain(a.main);

    await expect(updateEntry(b.id, aEntry.id, { balance: 0 })).rejects.toThrow(NotFoundError);
    await expect(setDebtClosed(b.id, aDebt.id, true)).rejects.toThrow(NotFoundError);
    await expect(updateDebt(b.id, aDebt.id, { ...debt(b.main, "x", 0, 0) })).rejects.toThrow(NotFoundError);
    await expect(updateDebt(a.id, aDebt.id, { ...debt(b.main, "moved", 0, 0) })).rejects.toThrow(NotFoundError);
    await expect(setSalary(b.id, a.main, "2026-11", 1)).rejects.toThrow(NotFoundError);
    await expect(renameBankAccount(b.id, a.main, "hacked")).rejects.toThrow(NotFoundError);
    await expect(deleteBankAccount(b.id, a.savings)).rejects.toThrow(NotFoundError);
    await expect(deleteDebt(b.id, aDebt.id)).rejects.toThrow(NotFoundError);
    const aCost = await createCost(a.id, { bankAccountId: a.main, name: "Netflix", amount: 19_900 }, "2026-11");
    await expect(updateCost(b.id, aCost.id, { bankAccountId: b.main, name: "x", amount: 1 })).rejects.toThrow(NotFoundError);
    await expect(updateCost(a.id, aCost.id, { bankAccountId: b.main, name: "moved", amount: 1 })).rejects.toThrow(NotFoundError);
    await expect(stopCost(b.id, aCost.id, "2026-12")).rejects.toThrow(NotFoundError);
    await expect(createCost(b.id, { bankAccountId: a.main, name: "sneaky", amount: 1 }, "2026-11")).rejects.toThrow(NotFoundError);
    expect((await getCycleView(b.id, "2026-11")).accounts.flatMap((x) => x.costs)).toHaveLength(0);
    await expect(createDebt(b.id, debt(a.main, "sneaky", 1, 1), "2026-11")).rejects.toThrow(NotFoundError);

    const after = await getCycleView(a.id, "2026-11");
    expect(after.accounts[0].debts[0].entry.balance).toBe(500_000);
    expect(after.accounts.map((x) => x.name)).toEqual(["Main", "Savings"]);
  });

  it("won't delete an account that still has debts", async () => {
    const a = await makeUser("a@test.com");
    await createDebt(a.id, debt(a.main, "Card", 1, 1), "2026-11");
    await expect(deleteBankAccount(a.id, a.main)).rejects.toThrow(NotFoundError);
  });
});

describe("gaps and history", () => {
  it("fills skipped months one by one and marks them as filled in", async () => {
    const u = await makeUser("a@test.com");
    const card = await createDebt(u.id, debt(u.main, "Card", 300_000, 100_000), "2026-08");
    const [aug] = await prisma.monthEntry.findMany({ where: { debtId: card.id } });
    await updateEntry(u.id, aug.id, { paid: true });

    await getCycleView(u.id, "2026-11");
    const rows = await prisma.monthEntry.findMany({ where: { debtId: card.id }, orderBy: { cycle: "asc" } });
    expect(rows.map((r) => [r.cycle, Number(r.balance), r.auto])).toEqual([
      ["2026-08", 3000, false],
      ["2026-09", 2000, true],
      ["2026-10", 2000, true],
      ["2026-11", 2000, true],
    ]);
  });

  it("an edited month is no longer marked as filled in", async () => {
    const u = await makeUser("a@test.com");
    await createDebt(u.id, debt(u.main, "Card", 300_000, 100_000), "2026-10");
    const nov = await getCycleView(u.id, "2026-11");
    const entry = nov.accounts[0].debts[0].entry;
    await updateEntry(u.id, entry.id, { paid: true });
    expect((await prisma.monthEntry.findUniqueOrThrow({ where: { id: entry.id } })).auto).toBe(true);
    await updateEntry(u.id, entry.id, { balance: 250_000 });
    expect((await prisma.monthEntry.findUniqueOrThrow({ where: { id: entry.id } })).auto).toBe(false);
  });

  it("history lists every month with each debt's numbers and the month totals", async () => {
    const u = await makeUser("a@test.com");
    const card = await createDebt(u.id, debt(u.main, "Card", 200_000, 100_000), "2026-09");
    await setSalary(u.id, u.main, "2026-09", 1_000_000);
    const [sep] = await prisma.monthEntry.findMany({ where: { debtId: card.id } });
    await updateEntry(u.id, sep.id, { paid: true });
    const loan = await createDebt(u.id, debt(u.savings, "Loan", 50_000, 10_000), "2026-10");

    const h = await getHistory(u.id, "2026-11");
    expect(h.months).toEqual(["2026-09", "2026-10", "2026-11"]);
    expect(h.debts.map((d) => d.name)).toEqual(["Card", "Loan"]);
    const c = h.debts.find((d) => d.id === card.id)!;
    expect(c.account).toBe("Main");
    expect(c.cells["2026-09"]).toEqual({ balance: 200_000, installment: 100_000, auto: false, paid: true });
    expect(c.cells["2026-10"]).toMatchObject({ balance: 100_000, auto: true });
    expect(h.debts.find((d) => d.id === loan.id)!.cells["2026-09"]).toBeUndefined();
    expect(h.totals["2026-10"]).toEqual({ owed: 150_000, leftOver: 1_000_000 - 100_000 - 10_000 });
  });

  it("history never shows another user's debts", async () => {
    const a = await makeUser("a@test.com");
    const b = await makeUser("b@test.com");
    await createDebt(a.id, debt(a.main, "A's card", 1, 1), "2026-11");
    expect((await getHistory(b.id, "2026-11")).debts).toEqual([]);
  });
});

describe("deleting and first month", () => {
  it("deletes a debt with all its months", async () => {
    const a = await makeUser("a@test.com");
    const card = await createDebt(a.id, debt(a.main, "Card", 3000, 1000), "2026-09");
    await getCycleView(a.id, "2026-11"); // carries it into Oct and Nov
    await deleteDebt(a.id, card.id);
    expect(await prisma.debt.count()).toBe(0);
    expect(await prisma.monthEntry.count()).toBe(0);
  });

  it("knows the first month with any debt, or null when there is none", async () => {
    const a = await makeUser("a@test.com");
    expect((await getCycleView(a.id, "2026-11")).first).toBeNull();
    await createDebt(a.id, debt(a.main, "Card", 3000, 1000), "2026-09");
    await createDebt(a.id, debt(a.savings, "Loan", 3000, 1000), "2026-10");
    expect((await getCycleView(a.id, "2026-11")).first).toBe("2026-09");
  });
});

describe("monthly costs", () => {
  it("count in going out and left over for the months they run, but not in what's owed", async () => {
    const u = await makeUser("a@test.com");
    await createDebt(u.id, debt(u.main, "Card", 300_000, 100_000), "2026-10");
    await setSalary(u.id, u.main, "2026-10", 1_000_000);
    const gym = await createCost(u.id, { bankAccountId: u.main, name: "Gym", amount: 50_000 }, "2026-10");
    await createCost(u.id, { bankAccountId: u.savings, name: "Netflix", amount: 19_900 }, "2026-11");

    const oct = await getCycleView(u.id, "2026-10");
    expect(oct.totals.total).toMatchObject({ owed: 300_000, toPay: 150_000, leftOver: 850_000 });
    expect(oct.accounts[0].costs).toEqual([{ id: gym.id, name: "Gym", amount: 50_000 }]);

    const nov = await getCycleView(u.id, "2026-11");
    expect(nov.totals.total.toPay).toBe(100_000 + 50_000 + 19_900);
    expect(nov.accounts[1].costs.map((c) => c.name)).toEqual(["Netflix"]);

    const h = await getHistory(u.id, "2026-11");
    expect(h.totals["2026-10"].leftOver).toBe(1_000_000 - 100_000 - 50_000);
    expect(h.totals["2026-11"].leftOver).toBe(1_000_000 - 100_000 - 50_000 - 19_900);
    expect(h.costs).toEqual({ "2026-10": 50_000, "2026-11": 69_900 });
  });

  it("stopping keeps earlier months, and stopping in its first month removes it", async () => {
    const u = await makeUser("a@test.com");
    const gym = await createCost(u.id, { bankAccountId: u.main, name: "Gym", amount: 50_000 }, "2026-09");
    await stopCost(u.id, gym.id, "2026-11");
    expect((await getCycleView(u.id, "2026-10")).totals.total.toPay).toBe(50_000);
    expect((await getCycleView(u.id, "2026-11")).totals.total.toPay).toBe(0);

    const typo = await createCost(u.id, { bankAccountId: u.main, name: "Typo", amount: 1 }, "2026-11");
    await stopCost(u.id, typo.id, "2026-11");
    expect(await prisma.cost.count({ where: { id: typo.id } })).toBe(0);
  });

  it("won't delete an account that still has costs", async () => {
    const u = await makeUser("a@test.com");
    await createCost(u.id, { bankAccountId: u.savings, name: "Fee", amount: 1 }, "2026-11");
    await expect(deleteBankAccount(u.id, u.savings)).rejects.toThrow(NotFoundError);
  });
});

describe("your data", () => {
  it("export has everything of yours and nothing of anyone else's", async () => {
    const a = await makeUser("a@test.com");
    const b = await makeUser("b@test.com");
    await createDebt(a.id, debt(a.main, "Card", 300_000, 100_000), "2026-11");
    await setSalary(a.id, a.main, "2026-11", 1_000_000);
    await createCost(a.id, { bankAccountId: a.main, name: "Netflix", amount: 19_900 }, "2026-11");
    await createDebt(b.id, debt(b.main, "B's loan", 1, 1), "2026-11");

    const out = await exportData(a.id);
    expect(out.user.email).toBe("a@test.com");
    expect(out.bankAccounts.map((x) => x.name)).toEqual(["Main", "Savings"]);
    expect(out.bankAccounts[0].months).toEqual([{ cycle: "2026-11", salary: "10000" }]);
    expect(out.debts).toHaveLength(1);
    expect(out.debts[0]).toMatchObject({ name: "Card", bankAccount: "Main", entries: [{ cycle: "2026-11", balance: "3000", installment: "1000" }] });
    expect(out.costs).toMatchObject([{ name: "Netflix", amount: "199", bankAccount: "Main" }]);
    expect(JSON.stringify(out)).not.toContain("B's loan");
  });

  it("deleting your account removes all of it and leaves others alone", async () => {
    const a = await makeUser("a@test.com");
    const b = await makeUser("b@test.com");
    await createDebt(a.id, debt(a.main, "Card", 1, 1), "2026-11");
    await createCost(a.id, { bankAccountId: a.main, name: "Netflix", amount: 1 }, "2026-11");
    await createDebt(b.id, debt(b.main, "Loan", 1, 1), "2026-11");

    await deleteUser(a.id);
    expect(await prisma.user.count({ where: { id: a.id } })).toBe(0);
    expect(await prisma.bankAccount.count({ where: { userId: a.id } })).toBe(0);
    expect(await prisma.debt.count({ where: { userId: a.id } })).toBe(0);
    expect(await prisma.cost.count({ where: { userId: a.id } })).toBe(0);
    expect(await prisma.debt.count({ where: { userId: b.id } })).toBe(1);
  });
});

describe("notifications", () => {
  const sub = (n: number) => ({ endpoint: `https://push.example/${n}`, p256dh: `key${n}`, auth: `auth${n}` });

  it("saves a phone once, moves it to whoever signed in last, and stores the time zone", async () => {
    const a = await makeUser("a@test.com");
    const b = await makeUser("b@test.com");
    await savePushSubscription(a.id, sub(1), "Europe/London");
    await savePushSubscription(a.id, sub(1), "Europe/London");
    expect(await listPushSubscriptions(a.id)).toHaveLength(1);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: a.id } })).timeZone).toBe("Europe/London");

    await savePushSubscription(b.id, sub(1), "Africa/Johannesburg"); // same phone, now B's
    expect(await listPushSubscriptions(a.id)).toHaveLength(0);
    expect(await listPushSubscriptions(b.id)).toHaveLength(1);
  });

  it("only removes your own phone", async () => {
    const a = await makeUser("a@test.com");
    const b = await makeUser("b@test.com");
    await savePushSubscription(a.id, sub(1), "UTC");
    await removePushSubscription(b.id, sub(1).endpoint);
    expect(await listPushSubscriptions(a.id)).toHaveLength(1);
    await removePushSubscription(a.id, sub(1).endpoint);
    expect(await listPushSubscriptions(a.id)).toHaveLength(0);
  });

  it("stores the reminder time and which reminders are off", async () => {
    const a = await makeUser("a@test.com");
    await updateNotifySettings(a.id, { notifyHour: 18, notifyOff: ["overdue"] });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({ notifyHour: 18, notifyOff: ["overdue"] });
  });
});

describe("what's new", () => {
  it("remembers the latest version once it's been seen, per user", async () => {
    const a = await makeUser("a@test.com");
    const b = await makeUser("b@test.com");
    expect((await getUser(a.id)).seenVersion).toBeNull();
    await markNewsSeen(a.id);
    expect((await getUser(a.id)).seenVersion).toBe(LATEST);
    expect((await getUser(b.id)).seenVersion).toBeNull();
  });
});
