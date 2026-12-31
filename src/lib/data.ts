// The only place that touches user data. Every function takes the signed-in userId
// (from requireUser(), never from the client) and scopes every query by it.
import { prisma } from "@/lib/prisma";
import type { Appearance, DebtType, Style } from "@/generated/prisma/client";
import { monthsToPayoff, rollForward, tally, type Entry } from "@/lib/budget";
import { toCents, toDecimalString } from "@/lib/money";
import { shiftCycle, type Cycle } from "@/lib/cycle";
import { LATEST } from "@/lib/whats-new";

export class NotFoundError extends Error {
  constructor() {
    super("Not found");
  }
}

const assertFound = (count: number) => {
  if (count === 0) throw new NotFoundError();
};

export function getUser(userId: string) {
  return prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { id: true, name: true, email: true, image: true, currency: true, payday: true, style: true, appearance: true, notifyHour: true, notifyOff: true, seenVersion: true },
  });
}

/** Marks the newest What's new entry as seen, so the card on Home goes away. */
export async function markNewsSeen(userId: string) {
  await prisma.user.update({ where: { id: userId }, data: { seenVersion: LATEST } });
}

export async function updateSettings(
  userId: string,
  data: Partial<{ payday: number; currency: string; style: Style; appearance: Appearance }>,
) {
  await prisma.user.update({ where: { id: userId }, data });
}

/** Create this cycle's rows by carrying over each open debt's latest earlier entry and each account's latest salary. Idempotent. */
export async function ensureCycle(userId: string, cycle: Cycle) {
  // Skipped months (e.g. no visit in October) are filled one by one, so each carries over from the month before.
  const before = shiftCycle(cycle, -1);
  const stale = await prisma.debt.count({
    where: { userId, closedAt: null, entries: { some: { cycle: { lt: before } }, none: { cycle: { gte: before } } } },
  });
  if (stale) await ensureCycle(userId, before);

  const [debts, accounts] = await Promise.all([
    prisma.debt.findMany({
      where: { userId, closedAt: null },
      select: { id: true, entries: { where: { cycle: { lte: cycle } }, orderBy: { cycle: "desc" }, take: 1 } },
    }),
    prisma.bankAccount.findMany({
      where: { userId },
      select: { id: true, months: { where: { cycle: { lte: cycle } }, orderBy: { cycle: "desc" }, take: 1 } },
    }),
  ]);

  const prev = debts.flatMap(({ id, entries: [e] }) =>
    e && e.cycle < cycle
      ? [{ debtId: id, balance: toCents(e.balance), installment: toCents(e.installment), paid: e.paid }]
      : [],
  );
  const next = rollForward(prev, new Set(debts.map((d) => d.id)));
  const salaries = accounts.flatMap(({ id, months: [m] }) =>
    m?.cycle === cycle ? [] : [{ bankAccountId: id, cycle, salary: m?.salary ?? "0" }],
  );

  // skipDuplicates makes concurrent first visits safe (unique on debt+cycle / account+cycle).
  if (next.length)
    await prisma.monthEntry.createMany({
      data: next.map((e) => ({
        debtId: e.debtId,
        cycle,
        balance: toDecimalString(e.balance),
        installment: toDecimalString(e.installment),
        auto: true,
      })),
      skipDuplicates: true,
    });
  if (salaries.length) await prisma.bankMonth.createMany({ data: salaries, skipDuplicates: true });
}

/** Everything the dashboard and account pages need for one cycle. */
export async function getCycleView(userId: string, cycle: Cycle) {
  await ensureCycle(userId, cycle);
  const accounts = await prisma.bankAccount.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: {
      months: { where: { cycle } },
      debts: {
        where: { entries: { some: { cycle } } },
        orderBy: { createdAt: "asc" },
        include: { entries: { where: { cycle } } },
      },
      costs: { where: runningIn(cycle), orderBy: { createdAt: "asc" } },
    },
  });

  const view = accounts.map((a) => ({
    id: a.id,
    name: a.name,
    salary: a.months[0] ? toCents(a.months[0].salary) : 0,
    debts: a.debts.map((d) => {
      const e = d.entries[0];
      const rate = d.interestRate ? Number(d.interestRate) : 0;
      const balance = toCents(e.balance);
      const installment = toCents(e.installment);
      return {
        id: d.id,
        name: d.name,
        type: d.type,
        interestRate: d.interestRate ? Number(d.interestRate) : null,
        dueDay: d.dueDay,
        closed: d.closedAt !== null,
        entry: { id: e.id, balance, installment, paid: e.paid },
        monthsLeft: monthsToPayoff(balance, installment, rate),
      };
    }),
    costs: a.costs.map((c) => ({ id: c.id, name: c.name, amount: toCents(c.amount) })),
  }));

  const totals = tally(
    view.map((a) => ({ id: a.id, salary: a.salary })),
    [
      ...view.flatMap((a) => a.debts.map((d) => ({ bankAccountId: a.id, ...d.entry }))),
      // A cost is a payment with nothing owed: it adds to "going out" but never to the balance.
      ...view.flatMap((a) => a.costs.map((c) => ({ bankAccountId: a.id, balance: 0, installment: c.amount }))),
    ],
  );
  const startedByDebt = await startingBalances(userId, cycle);
  const started = [...startedByDebt.values()].reduce((a, b) => a + b, 0);
  // The earliest month with any debt: the month arrows stop here, and null means a brand-new user.
  const firstEntry = await prisma.monthEntry.findFirst({ where: { debt: { userId } }, orderBy: { cycle: "asc" }, select: { cycle: true } });
  const first = (firstEntry?.cycle as Cycle | undefined) ?? null;
  return { accounts: view, totals, started, startedByDebt, first };
}

export type CycleView = Awaited<ReturnType<typeof getCycleView>>;

/** Every month up to `upTo`, spreadsheet-style: each debt's numbers per month plus the month totals. */
export async function getHistory(userId: string, upTo: Cycle) {
  await ensureCycle(userId, upTo);
  const [debts, accounts] = await Promise.all([
    prisma.debt.findMany({
      where: { userId, entries: { some: { cycle: { lte: upTo } } } },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        type: true,
        closedAt: true,
        bankAccount: { select: { name: true } },
        entries: { where: { cycle: { lte: upTo } }, orderBy: { cycle: "asc" } },
      },
    }),
    prisma.bankMonth.findMany({ where: { bankAccount: { userId }, cycle: { lte: upTo } } }),
  ]);
  const allCosts = await prisma.cost.findMany({ where: { userId, fromCycle: { lte: upTo } } });

  const first = debts.flatMap((d) => d.entries.map((e) => e.cycle as Cycle)).sort()[0];
  const months: Cycle[] = [];
  for (let c = first; c && c <= upTo; c = shiftCycle(c, 1)) months.push(c);

  const totals: Record<string, { owed: number; leftOver: number }> = {};
  for (const m of months) totals[m] = { owed: 0, leftOver: 0 };
  for (const s of accounts) if (totals[s.cycle]) totals[s.cycle].leftOver += toCents(s.salary);

  const rows = debts.map((d) => {
    const cells: Record<string, { balance: number; installment: number; auto: boolean; paid: boolean }> = {};
    for (const e of d.entries) {
      const cell = { balance: toCents(e.balance), installment: toCents(e.installment), auto: e.auto, paid: e.paid };
      cells[e.cycle] = cell;
      totals[e.cycle].owed += cell.balance;
      totals[e.cycle].leftOver -= cell.installment;
    }
    return { id: d.id, name: d.name, type: d.type, account: d.bankAccount.name, closed: d.closedAt !== null, cells };
  });
  const costs: Record<string, number> = {};
  for (const m of months) {
    costs[m] = allCosts.filter((c) => c.fromCycle <= m && (c.toCycle === null || c.toCycle >= m)).reduce((sum, c) => sum + toCents(c.amount), 0);
    totals[m].leftOver -= costs[m];
  }
  return { months, debts: rows, totals, costs };
}

/** Each debt's first recorded balance (up to this cycle), closed debts included: the baseline for progress. */
async function startingBalances(userId: string, cycle: Cycle) {
  const debts = await prisma.debt.findMany({
    where: { userId },
    select: {
      id: true,
      entries: { where: { cycle: { lte: cycle } }, orderBy: { cycle: "asc" }, take: 1, select: { balance: true } },
    },
  });
  return new Map(debts.flatMap((d) => (d.entries[0] ? [[d.id, toCents(d.entries[0].balance)] as const] : [])));
}

// ---------- bank accounts ----------

export function createBankAccount(userId: string, name: string) {
  return prisma.bankAccount.create({ data: { userId, name } });
}

export async function renameBankAccount(userId: string, id: string, name: string) {
  assertFound((await prisma.bankAccount.updateMany({ where: { id, userId }, data: { name } })).count);
}

/** Only empty accounts can be deleted, so a misclick can't wipe debts or costs. */
export async function deleteBankAccount(userId: string, id: string) {
  assertFound((await prisma.bankAccount.deleteMany({ where: { id, userId, debts: { none: {} }, costs: { none: {} } } })).count);
}

export async function setSalary(userId: string, bankAccountId: string, cycle: Cycle, cents: number) {
  await assertOwnsAccount(userId, bankAccountId);
  const salary = toDecimalString(cents);
  await prisma.bankMonth.upsert({
    where: { bankAccountId_cycle: { bankAccountId, cycle } },
    create: { bankAccountId, cycle, salary },
    update: { salary },
  });
}

async function assertOwnsAccount(userId: string, id: string) {
  if (!(await prisma.bankAccount.findFirst({ where: { id, userId }, select: { id: true } }))) throw new NotFoundError();
}

// ---------- debts ----------

export type DebtInput = {
  bankAccountId: string;
  name: string;
  type: DebtType;
  interestRate: number | null;
  dueDay: number | null;
};

export async function createDebt(
  userId: string,
  input: DebtInput & { balance: number; installment: number },
  cycle: Cycle,
) {
  await assertOwnsAccount(userId, input.bankAccountId);
  // Make sure this cycle already exists so the new debt doesn't block other debts carrying over.
  await ensureCycle(userId, cycle);
  const { bankAccountId, name, type, interestRate, dueDay, balance, installment } = input;
  return prisma.debt.create({
    data: {
      bankAccountId,
      name,
      type,
      interestRate,
      dueDay,
      userId,
      entries: {
        create: { cycle, balance: toDecimalString(balance), installment: toDecimalString(installment) },
      },
    },
  });
}

export async function updateDebt(userId: string, id: string, input: DebtInput) {
  await assertOwnsAccount(userId, input.bankAccountId);
  // Copy fields explicitly so nothing extra (userId, closedAt…) can be written.
  const { bankAccountId, name, type, interestRate, dueDay } = input;
  const data = { bankAccountId, name, type, interestRate, dueDay };
  assertFound((await prisma.debt.updateMany({ where: { id, userId }, data })).count);
}

export async function setDebtClosed(userId: string, id: string, closed: boolean) {
  assertFound(
    (await prisma.debt.updateMany({ where: { id, userId }, data: { closedAt: closed ? new Date() : null } })).count,
  );
}

/** For debts added by mistake. Its months go too (cascade). Paid-off debts should be closed instead, to keep history. */
export async function deleteDebt(userId: string, id: string) {
  assertFound((await prisma.debt.deleteMany({ where: { id, userId } })).count);
}

export async function updateEntry(
  userId: string,
  entryId: string,
  data: { balance?: number; installment?: number; paid?: boolean },
) {
  const result = await prisma.monthEntry.updateMany({
    where: { id: entryId, debt: { userId } },
    data: {
      paid: data.paid,
      balance: data.balance === undefined ? undefined : toDecimalString(data.balance),
      installment: data.installment === undefined ? undefined : toDecimalString(data.installment),
      // Typing a number in means it's no longer the carried-over guess.
      auto: data.balance !== undefined || data.installment !== undefined ? false : undefined,
    },
  });
  assertFound(result.count);
  await recalcAfter(entryId);
}

/**
 * After a month changes, redo the carried-over months that follow it, in order, so they match again.
 * Stops at the first month the user typed in (their numbers win), and keeps each month's own tick.
 */
async function recalcAfter(entryId: string) {
  const changed = await prisma.monthEntry.findUniqueOrThrow({ where: { id: entryId } });
  const later = await prisma.monthEntry.findMany({
    where: { debtId: changed.debtId, cycle: { gt: changed.cycle } },
    orderBy: { cycle: "asc" },
  });
  let prev: Entry = { debtId: changed.debtId, balance: toCents(changed.balance), installment: toCents(changed.installment), paid: changed.paid };
  for (const e of later) {
    if (!e.auto) break;
    const [next] = rollForward([prev], new Set([e.debtId]));
    await prisma.monthEntry.update({
      where: { id: e.id },
      data: { balance: toDecimalString(next.balance), installment: toDecimalString(next.installment) },
    });
    prev = { ...next, paid: e.paid };
  }
}

/** Manage page: all accounts and debts, including closed ones, with each debt's latest numbers. */
export function listForManage(userId: string) {
  return prisma.bankAccount.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: {
      debts: {
        orderBy: [{ closedAt: { sort: "asc", nulls: "first" } }, { createdAt: "asc" }],
        include: { entries: { orderBy: { cycle: "desc" }, take: 1 } },
      },
    },
  });
}

// ---------- monthly costs ----------

/** Costs that count in a month: started on or before it and not stopped before it. */
const runningIn = (cycle: Cycle) => ({ fromCycle: { lte: cycle }, OR: [{ toCycle: null }, { toCycle: { gte: cycle } }] });

export type CostInput = { bankAccountId: string; name: string; amount: number };

export async function createCost(userId: string, input: CostInput, cycle: Cycle) {
  await assertOwnsAccount(userId, input.bankAccountId);
  return prisma.cost.create({
    data: { userId, bankAccountId: input.bankAccountId, name: input.name, amount: toDecimalString(input.amount), fromCycle: cycle },
  });
}

/** shortcut: a new amount applies to every month the cost ran, past ones too; track price changes per month if that matters. */
export async function updateCost(userId: string, id: string, input: CostInput) {
  await assertOwnsAccount(userId, input.bankAccountId);
  const data = { bankAccountId: input.bankAccountId, name: input.name, amount: toDecimalString(input.amount) };
  assertFound((await prisma.cost.updateMany({ where: { id, userId }, data })).count);
}

/** Stops a cost from `cycle` on; earlier months keep it. One stopped in its first month never counted, so it's removed. */
export async function stopCost(userId: string, id: string, cycle: Cycle) {
  const before = shiftCycle(cycle, -1);
  const removed = await prisma.cost.deleteMany({ where: { id, userId, fromCycle: { gt: before } } });
  if (removed.count) return;
  assertFound((await prisma.cost.updateMany({ where: { id, userId }, data: { toCycle: before } })).count);
}

/** Debts page: the costs still running, newest last. */
export function listCosts(userId: string) {
  return prisma.cost.findMany({ where: { userId, toCycle: null }, orderBy: { createdAt: "asc" } });
}

// ---------- your data ----------

/** Everything stored about the user, as plain JSON for "Download my data". Amounts are decimal strings, e.g. "1500.5". */
export async function exportData(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      email: true,
      name: true,
      currency: true,
      payday: true,
      style: true,
      appearance: true,
      timeZone: true,
      notifyHour: true,
      notifyOff: true,
      seenVersion: true,
      createdAt: true,
      bankAccounts: { orderBy: { createdAt: "asc" }, select: { name: true, months: { orderBy: { cycle: "asc" }, select: { cycle: true, salary: true } } } },
      debts: {
        orderBy: { createdAt: "asc" },
        select: {
          name: true,
          type: true,
          interestRate: true,
          dueDay: true,
          closedAt: true,
          createdAt: true,
          bankAccount: { select: { name: true } },
          entries: { orderBy: { cycle: "asc" }, select: { cycle: true, balance: true, installment: true, paid: true, auto: true } },
        },
      },
      costs: { orderBy: { createdAt: "asc" }, select: { name: true, amount: true, fromCycle: true, toCycle: true, bankAccount: { select: { name: true } } } },
    },
  });
  const { bankAccounts, debts, costs, ...settings } = user;
  return {
    exportedAt: new Date().toISOString(),
    user: settings,
    bankAccounts: bankAccounts.map((a) => ({ name: a.name, months: a.months.map((m) => ({ cycle: m.cycle, salary: m.salary.toString() })) })),
    debts: debts.map((d) => ({
      ...d,
      interestRate: d.interestRate?.toString() ?? null,
      bankAccount: d.bankAccount.name,
      entries: d.entries.map((e) => ({ ...e, balance: e.balance.toString(), installment: e.installment.toString() })),
    })),
    costs: costs.map((c) => ({ ...c, amount: c.amount.toString(), bankAccount: c.bankAccount.name })),
  };
}

/** Deletes the user and, by cascade, their sessions, accounts, debts, months and costs. */
export async function deleteUser(userId: string) {
  await prisma.user.delete({ where: { id: userId } });
}

// ---------- notifications ----------

export type PushKeys = { endpoint: string; p256dh: string; auth: string };

/** Remembers this phone for push. A phone belongs to whoever turned notifications on last, so a shared device follows the sign-in. */
export async function savePushSubscription(userId: string, sub: PushKeys, timeZone: string) {
  await prisma.$transaction([
    prisma.pushSubscription.upsert({ where: { endpoint: sub.endpoint }, create: { userId, ...sub }, update: { userId, p256dh: sub.p256dh, auth: sub.auth } }),
    prisma.user.update({ where: { id: userId }, data: { timeZone } }),
  ]);
}

export async function removePushSubscription(userId: string, endpoint: string) {
  await prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
}

export function listPushSubscriptions(userId: string) {
  return prisma.pushSubscription.findMany({ where: { userId } });
}

export async function updateNotifySettings(userId: string, input: { notifyHour: number; notifyOff: string[] }) {
  await prisma.user.update({ where: { id: userId }, data: { notifyHour: input.notifyHour, notifyOff: input.notifyOff } });
}
