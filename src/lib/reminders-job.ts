import { prisma } from "@/lib/prisma";
import { getCycleView } from "@/lib/data";
import { cycleFor } from "@/lib/cycle";
import { localTime, remindersFor } from "@/lib/notify";
import type { PushMessage } from "@/lib/push";

type Send = (userId: string, message: PushMessage) => Promise<number>;

/** The hourly job: for everyone with a phone signed up, send the reminders that are due in their time zone, each once. */
export async function runReminders(now: Date, send: Send) {
  const users = await prisma.user.findMany({
    where: { pushSubscriptions: { some: {} } },
    select: { id: true, payday: true, currency: true, timeZone: true, notifyHour: true, notifyOff: true },
  });
  let sent = 0;
  for (const u of users) {
    const { today, hour } = localTime(now, u.timeZone);
    if (hour < u.notifyHour) continue; // skip the database work until it's time
    const [y, m, d] = today.split("-").map(Number);
    const cycle = cycleFor(new Date(Date.UTC(y, m - 1, d)), u.payday);
    const view = await getCycleView(u.id, cycle);
    const debts = view.accounts.flatMap((a) =>
      a.debts.map((x) => ({ id: x.id, name: x.name, dueDay: x.dueDay, paid: x.entry.paid, installment: x.entry.installment })),
    );
    const due = remindersFor({ today, hour, cycle, payday: u.payday, notifyHour: u.notifyHour, off: u.notifyOff, currency: u.currency, debts });
    for (const r of due) {
      // Claim it first (unique per user + key) so two overlapping runs can't both send it.
      const claimed = await prisma.notificationLog.createMany({ data: [{ userId: u.id, key: r.key }], skipDuplicates: true });
      if (!claimed.count) continue;
      if (await send(u.id, { title: r.title, body: r.body, url: r.url })) sent++;
      else await prisma.notificationLog.delete({ where: { userId_key: { userId: u.id, key: r.key } } });
    }
  }
  return { users: users.length, sent };
}
