import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { createBankAccount, createDebt, savePushSubscription } from "@/lib/data";
import { runReminders } from "@/lib/reminders-job";

beforeEach(async () => {
  await prisma.user.deleteMany();
});
afterAll(() => prisma.$disconnect());

async function user(email: string, withPhone = true) {
  const u = await prisma.user.create({ data: { email, payday: 25, notifyHour: 8 } });
  const acc = await createBankAccount(u.id, "Main");
  await createDebt(u.id, { bankAccountId: acc.id, name: "Car", type: "CAR", interestRate: null, dueDay: 28, balance: 1_000_000, installment: 430_000 }, "2026-11");
  if (withPhone) await savePushSubscription(u.id, { endpoint: `https://push.example/${email}`, p256dh: "k", auth: "a" }, "Africa/Johannesburg");
  return u;
}

describe("runReminders", () => {
  it("sends each due reminder once, at the user's hour, only to users with a phone", async () => {
    const a = await user("a@test.com");
    await user("nophone@test.com", false);
    const send = vi.fn().mockResolvedValue(1);

    const payday8am = new Date("2026-11-25T06:00:00Z"); // 08:00 in Johannesburg
    expect(await runReminders(payday8am, send)).toEqual({ users: 1, sent: 1 });
    expect(send).toHaveBeenCalledWith(a.id, expect.objectContaining({ title: "It's payday" }));

    expect(await runReminders(payday8am, send)).toEqual({ users: 1, sent: 0 }); // same hour again: nothing new
    expect(await runReminders(new Date("2026-11-25T07:00:00Z"), send)).toEqual({ users: 1, sent: 0 }); // 09:00: already sent today
    expect(await runReminders(new Date("2026-11-25T05:00:00Z"), send)).toEqual({ users: 1, sent: 0 }); // 07:00: too early

    await runReminders(new Date("2026-11-26T06:00:00Z"), send); // two days before the 28th
    expect(send).toHaveBeenLastCalledWith(a.id, expect.objectContaining({ title: "Car is due in 2 days" }));
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("doesn't mark a reminder as sent if no phone got it, so the next run tries again", async () => {
    await user("a@test.com");
    const failing = vi.fn().mockResolvedValue(0);
    await runReminders(new Date("2026-11-25T06:00:00Z"), failing);
    expect(await prisma.notificationLog.count()).toBe(0);
    const working = vi.fn().mockResolvedValue(1);
    expect((await runReminders(new Date("2026-11-25T07:00:00Z"), working)).sent).toBe(1);
  });
});
