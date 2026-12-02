import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { createBankAccount, createDebt, getCycleView, updateEntry } from "@/lib/data";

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
  return { id: user.id, main: main.id };
}

beforeEach(async () => {
  await prisma.user.deleteMany();
});
afterAll(() => prisma.$disconnect());

describe("changing an old month", () => {
  const rows = async (debtId: string) =>
    (await prisma.monthEntry.findMany({ where: { debtId }, orderBy: { cycle: "asc" } })).map((r) => [
      r.cycle,
      Number(r.balance),
      Number(r.installment),
    ]);

  it("ticking or editing an old month updates the carried-over months after it", async () => {
    const u = await makeUser("a@test.com");
    const card = await createDebt(u.id, debt(u.main, "Card", 300_000, 100_000), "2026-08");
    await getCycleView(u.id, "2026-11"); // Sep–Nov carried over, all still R3,000
    const aug = await prisma.monthEntry.findFirstOrThrow({ where: { debtId: card.id, cycle: "2026-08" } });

    await updateEntry(u.id, aug.id, { paid: true });
    expect(await rows(card.id)).toEqual([
      ["2026-08", 3000, 1000],
      ["2026-09", 2000, 1000],
      ["2026-10", 2000, 1000],
      ["2026-11", 2000, 1000],
    ]);

    await updateEntry(u.id, aug.id, { installment: 150_000 });
    expect((await rows(card.id)).slice(1)).toEqual([
      ["2026-09", 1500, 1500],
      ["2026-10", 1500, 1500],
      ["2026-11", 1500, 1500],
    ]);

    await updateEntry(u.id, aug.id, { paid: false });
    expect((await rows(card.id)).map((r) => r[1])).toEqual([3000, 3000, 3000, 3000]);
  });

  it("keeps later ticks and stops at a month the user typed in", async () => {
    const u = await makeUser("a@test.com");
    const card = await createDebt(u.id, debt(u.main, "Card", 300_000, 50_000), "2026-08");
    await getCycleView(u.id, "2026-12");
    const at = async (cycle: string) => prisma.monthEntry.findFirstOrThrow({ where: { debtId: card.id, cycle } });

    await updateEntry(u.id, (await at("2026-09")).id, { paid: true }); // Oct and later drop to R2,500
    await updateEntry(u.id, (await at("2026-11")).id, { balance: 100_000 }); // typed in: Nov is the user's word
    await updateEntry(u.id, (await at("2026-08")).id, { paid: true }); // now Sep is R2,500, and Oct R2,000 since Sep stays paid

    expect((await rows(card.id)).map((r) => r[1])).toEqual([3000, 2500, 2000, 1000, 1000]);
    expect((await at("2026-09")).paid).toBe(true);
  });
});
