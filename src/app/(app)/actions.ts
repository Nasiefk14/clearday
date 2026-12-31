"use server";

// Every action: validate input with zod, take the user id from the session (never the form), call the data layer.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUserId, signOut } from "@/auth";
import * as data from "@/lib/data";
import { cycleFor, isCycle } from "@/lib/cycle";
import { parseMoney } from "@/lib/money";
import { CURRENCIES, DEBT_TYPES } from "@/lib/options";
import { REMINDER_IDS } from "@/lib/reminders";
import { sendPush } from "@/lib/push";

const id = z.string().min(1).max(50);
const name = z.string().trim().min(1, "Give it a name").max(60);
const money = z.string().transform((s, ctx) => {
  const cents = parseMoney(s);
  if (cents === null) {
    ctx.addIssue({ code: "custom", message: "Enter an amount like 1500 or 1500.50" });
    return z.NEVER;
  }
  return cents;
});
const optionalNumber = (min: number, max: number, int: boolean) =>
  z
    .string()
    .trim()
    .transform((s) => (s === "" ? null : Number(s)))
    .refine((n) => n === null || (Number.isFinite(n) && n >= min && n <= max && (!int || Number.isInteger(n))), {
      message: `Must be between ${min} and ${max}`,
    });
const debtFields = {
  bankAccountId: id,
  name,
  type: z.enum(DEBT_TYPES.map((t) => t.value) as [string, ...string[]]).transform((t) => t as data.DebtInput["type"]),
  interestRate: optionalNumber(0, 100, false),
  dueDay: optionalNumber(1, 31, true),
};

const form = (fd: FormData) => Object.fromEntries(fd);
const done = () => revalidatePath("/", "layout");

export async function createBankAccountAction(fd: FormData) {
  const userId = await requireUserId();
  const input = z.object({ name }).parse(form(fd));
  await data.createBankAccount(userId, input.name);
  done();
}

export async function renameBankAccountAction(fd: FormData) {
  const userId = await requireUserId();
  const input = z.object({ id, name }).parse(form(fd));
  await data.renameBankAccount(userId, input.id, input.name);
  done();
}

export async function deleteBankAccountAction(fd: FormData) {
  const userId = await requireUserId();
  const input = z.object({ id }).parse(form(fd));
  await data.deleteBankAccount(userId, input.id);
  done();
}

export async function createDebtAction(fd: FormData) {
  const userId = await requireUserId();
  const input = z.object({ ...debtFields, balance: money, installment: money }).parse(form(fd));
  const user = await data.getUser(userId);
  await data.createDebt(userId, input, cycleFor(new Date(), user.payday));
  done();
}

export async function updateDebtAction(fd: FormData) {
  const userId = await requireUserId();
  const { id: debtId, ...input } = z.object({ id, ...debtFields }).parse(form(fd));
  await data.updateDebt(userId, debtId, input);
  done();
}

export async function setDebtClosedAction(fd: FormData) {
  const userId = await requireUserId();
  const input = z.object({ id, closed: z.enum(["0", "1"]) }).parse(form(fd));
  await data.setDebtClosed(userId, input.id, input.closed === "1");
  done();
}

const costFields = { bankAccountId: id, name, amount: money };
const thisCycle = async (userId: string) => cycleFor(new Date(), (await data.getUser(userId)).payday);

export async function createCostAction(fd: FormData) {
  const userId = await requireUserId();
  const input = z.object(costFields).parse(form(fd));
  await data.createCost(userId, input, await thisCycle(userId));
  done();
}

export async function updateCostAction(fd: FormData) {
  const userId = await requireUserId();
  const { id: costId, ...input } = z.object({ id, ...costFields }).parse(form(fd));
  await data.updateCost(userId, costId, input);
  done();
}

export async function stopCostAction(fd: FormData) {
  const userId = await requireUserId();
  const input = z.object({ id }).parse(form(fd));
  await data.stopCost(userId, input.id, await thisCycle(userId));
  done();
}

export async function deleteDebtAction(fd: FormData) {
  const userId = await requireUserId();
  const input = z.object({ id }).parse(form(fd));
  await data.deleteDebt(userId, input.id);
  done();
}

export async function updateEntryAction(fd: FormData) {
  const userId = await requireUserId();
  const input = z.object({ id, balance: money, installment: money }).parse(form(fd));
  await data.updateEntry(userId, input.id, { balance: input.balance, installment: input.installment });
  done();
}

export async function setPaidAction(fd: FormData) {
  const userId = await requireUserId();
  const input = z.object({ id, paid: z.enum(["0", "1"]) }).parse(form(fd));
  await data.updateEntry(userId, input.id, { paid: input.paid === "1" });
  done();
}

export async function setSalaryAction(fd: FormData) {
  const userId = await requireUserId();
  const input = z.object({ bankAccountId: id, cycle: z.string().refine(isCycle), salary: money }).parse(form(fd));
  await data.setSalary(userId, input.bankAccountId, input.cycle, input.salary);
  done();
}

/** Edit sheet: the debt's terms and this month's numbers in one save. */
export async function saveDebtAction(fd: FormData) {
  const userId = await requireUserId();
  const { id: debtId, entryId, balance, installment, ...terms } = z
    .object({ id, entryId: id, ...debtFields, balance: money, installment: money })
    .parse(form(fd));
  await data.updateDebt(userId, debtId, terms);
  await data.updateEntry(userId, entryId, { balance, installment });
  done();
}

/** Salary sheet: one "salary:<bankAccountId>" field per account for a cycle. */
export async function setSalariesAction(fd: FormData) {
  const userId = await requireUserId();
  const cycle = z.string().refine(isCycle).parse(fd.get("cycle"));
  const salaries = [...fd.entries()].filter(([k]) => k.startsWith("salary:"));
  for (const [key, value] of salaries) {
    await data.setSalary(userId, id.parse(key.slice(7)), cycle, money.parse(value));
  }
  done();
}

export async function updatePreferenceAction(fd: FormData) {
  const userId = await requireUserId();
  const input = z
    .object({ style: z.enum(["BOLD", "PLAYFUL"]).optional(), appearance: z.enum(["SYSTEM", "LIGHT", "DARK"]).optional() })
    .parse(form(fd));
  await data.updateSettings(userId, input);
  done();
}

export async function updateSettingsAction(fd: FormData) {
  const userId = await requireUserId();
  const input = z
    .object({
      payday: z.coerce.number().int().min(1).max(31),
      currency: z.enum(CURRENCIES as [string, ...string[]]),
    })
    .parse(form(fd));
  await data.updateSettings(userId, input);
  done();
}

export async function deleteAccountAction() {
  const userId = await requireUserId();
  await data.deleteUser(userId); // the session row goes with it, so the browser is signed out too
  redirect("/");
}

// ---------- notifications ----------

const pushKeys = z.object({
  endpoint: z.string().url().startsWith("https://").max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/** Called from the browser right after it subscribes: remembers this phone and the user's time zone. */
export async function savePushSubscriptionAction(sub: unknown, timeZone: unknown) {
  const userId = await requireUserId();
  const { endpoint, keys } = pushKeys.parse(sub);
  const tz = z.string().max(64).refine((t) => Intl.supportedValuesOf("timeZone").includes(t) || t === "UTC").catch("Africa/Johannesburg").parse(timeZone);
  await data.savePushSubscription(userId, { endpoint, ...keys }, tz);
}

export async function removePushSubscriptionAction(endpoint: unknown) {
  const userId = await requireUserId();
  await data.removePushSubscription(userId, z.string().max(1000).parse(endpoint));
}

export async function sendTestPushAction(): Promise<number> {
  const userId = await requireUserId();
  return sendPush(userId, { title: "Clearday", body: "Notifications are on. You'll get your reminders here.", url: "/settings" });
}

export async function updateNotifyAction(fd: FormData) {
  const userId = await requireUserId();
  const notifyHour = z.coerce.number().int().min(0).max(23).parse(fd.get("notifyHour"));
  const on = new Set(fd.getAll("on").map(String));
  await data.updateNotifySettings(userId, { notifyHour, notifyOff: REMINDER_IDS.filter((r) => !on.has(r)) });
  done();
}

export async function markNewsSeenAction() {
  await data.markNewsSeen(await requireUserId());
  revalidatePath("/dashboard");
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
