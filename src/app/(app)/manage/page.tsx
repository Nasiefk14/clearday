import { SaveButton } from "@/components/save-button";
import { requireUserId } from "@/auth";
import { ensureCycle, getUser, listCosts, listForManage } from "@/lib/data";
import { cycleFor, cycleMonthLabel, type Cycle } from "@/lib/cycle";
import { DeleteDebt } from "@/components/delete-debt";
import { formatMoney, toCents } from "@/lib/money";
import { DEBT_TYPES } from "@/lib/options";
import {
  createBankAccountAction,
  createCostAction,
  createDebtAction,
  deleteBankAccountAction,
  renameBankAccountAction,
  saveDebtAction,
  setDebtClosedAction,
  stopCostAction,
  updateCostAction,
  updateDebtAction,
} from "../actions";

type Account = Awaited<ReturnType<typeof listForManage>>[number];
type Debt = Account["debts"][number];

export default async function ManagePage() {
  const userId = await requireUserId();
  const user = await getUser(userId);
  // Bring debts up to this month first, so the amounts below are this month's, the same as on Home.
  await ensureCycle(userId, cycleFor(new Date(), user.payday));
  const [accounts, costs] = await Promise.all([listForManage(userId), listCosts(userId)]);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Debts</h1>

      {accounts.some((a) => a.debts.length > 0) && (
        <Section title="Your debts" hint="Tap one to change its amounts or details. Close it once it's paid off or settled.">
          {accounts.flatMap((a) => a.debts).map((d) => (
            <DebtRow key={d.id} debt={d} accounts={accounts} currency={user.currency} />
          ))}
        </Section>
      )}

      {accounts.length > 0 && (
        <Section id="add-debt" title="Add a debt" hint="It starts this month. Change its amounts later here or by tapping it on Home.">
          <form action={createDebtAction} className="card grid gap-3 p-4 sm:grid-cols-2">
            <DebtFields accounts={accounts} />
            <Field label="Balance owed">
              <input name="balance" inputMode="decimal" required placeholder="14200" className="field" />
            </Field>
            <Field label="Monthly installment">
              <input name="installment" inputMode="decimal" required placeholder="1500" className="field" />
            </Field>
            <SaveButton className="btn sm:col-span-2">Add debt</SaveButton>
          </form>
        </Section>
      )}

      {accounts.length > 0 && (
        <Section id="costs" title="Monthly costs" hint="Subscriptions and bills that never get paid off, like streaming, insurance or bank fees. They count in Going out.">
          {costs.map((c) => (
            <details key={c.id} className="card p-4">
              <summary className="flex cursor-pointer items-center justify-between gap-2 font-bold">
                <span>{c.name}</span>
                <span className="text-sm font-normal text-muted">{formatMoney(toCents(c.amount), user.currency)}/month</span>
              </summary>
              <form action={updateCostAction} className="mt-4 grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="id" value={c.id} />
                <CostFields accounts={accounts} cost={c} />
                <SaveButton className="btn-ghost sm:col-span-2">Save</SaveButton>
              </form>
              <form action={stopCostAction} className="mt-3 flex items-center justify-between border-t border-line pt-3">
                <input type="hidden" name="id" value={c.id} />
                <span className="text-sm text-muted">Cancelled it? Earlier months keep it.</span>
                <button className="shrink-0 text-sm font-bold whitespace-nowrap text-neg">Stop this cost</button>
              </form>
            </details>
          ))}
          <form action={createCostAction} className="card grid gap-3 p-4 sm:grid-cols-2">
            <CostFields accounts={accounts} />
            <SaveButton className="btn sm:col-span-2">Add monthly cost</SaveButton>
          </form>
        </Section>
      )}

      <Section id="accounts" title="Bank accounts" hint="The accounts your payments go off from.">
        {accounts.map((a) => (
          <div key={a.id} className="card flex flex-wrap items-center gap-2 p-3">
            <form action={renameBankAccountAction} className="flex flex-1 gap-2">
              <input type="hidden" name="id" value={a.id} />
              <input name="name" required maxLength={60} defaultValue={a.name} aria-label="Account name" className="field" />
              <SaveButton className="btn-ghost">Rename</SaveButton>
            </form>
            {a.debts.length === 0 && !costs.some((c) => c.bankAccountId === a.id) && (
              <form action={deleteBankAccountAction}>
                <input type="hidden" name="id" value={a.id} />
                <button className="btn-ghost text-neg">Delete</button>
              </form>
            )}
          </div>
        ))}
        <form action={createBankAccountAction} className="flex gap-2">
          <input name="name" required maxLength={60} placeholder="e.g. Main account" aria-label="New account name" className="field" />
          <SaveButton className="btn shrink-0">Add account</SaveButton>
        </form>
      </Section>

    </div>
  );
}

function DebtRow({ debt, accounts, currency }: { debt: Debt; accounts: Account[]; currency: string }) {
  const latest = debt.entries[0];
  return (
    <details className="card p-4">
      <summary className="flex cursor-pointer items-center justify-between gap-2 font-bold">
        <span className={debt.closedAt ? "text-muted line-through" : ""}>{debt.name}</span>
        <span className="text-sm font-normal text-muted">
          {debt.closedAt ? "Closed" : latest ? `${formatMoney(toCents(latest.balance), currency)} owed` : ""}
        </span>
      </summary>
      {/* Open debts edit this month's amounts too; closed ones only their details. */}
      <form action={latest && !debt.closedAt ? saveDebtAction : updateDebtAction} className="mt-4 grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="id" value={debt.id} />
        {latest && !debt.closedAt && (
          <div className="grid grid-cols-2 gap-3 rounded-2xl bg-field p-3 sm:col-span-2">
            <input type="hidden" name="entryId" value={latest.id} />
            <p className="col-span-2 text-sm font-semibold">This month ({cycleMonthLabel(latest.cycle as Cycle).split(" ")[0]})</p>
            <Field label="Still owe">
              <input name="balance" inputMode="decimal" required defaultValue={toCents(latest.balance) / 100} className="field" />
            </Field>
            <Field label="Pay each month">
              <input name="installment" inputMode="decimal" required defaultValue={toCents(latest.installment) / 100} className="field" />
            </Field>
          </div>
        )}
        <DebtFields accounts={accounts} debt={debt} />
        <SaveButton className="btn-ghost sm:col-span-2">Save details</SaveButton>
      </form>
      <form action={setDebtClosedAction} className="mt-2">
        <input type="hidden" name="id" value={debt.id} />
        <input type="hidden" name="closed" value={debt.closedAt ? "0" : "1"} />
        <button className="text-sm font-semibold text-muted underline">{debt.closedAt ? "Reopen this debt" : "Close this debt"}</button>
      </form>
      <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
        <span className="text-sm text-muted">Added by mistake?</span>
        <DeleteDebt id={debt.id} name={debt.name} />
      </div>
    </details>
  );
}

function DebtFields({ accounts, debt }: { accounts: Account[]; debt?: Debt }) {
  return (
    <>
      <Field label="Name">
        <input name="name" required maxLength={60} defaultValue={debt?.name} placeholder="e.g. Credit card" className="field" />
      </Field>
      <Field label="Type">
        <select name="type" defaultValue={debt?.type ?? "OTHER"} className="field">
          {DEBT_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Paid from">
        <select name="bankAccountId" defaultValue={debt?.bankAccountId ?? accounts[0]?.id} className="field">
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Interest % (optional)">
          <input name="interestRate" inputMode="decimal" defaultValue={debt?.interestRate?.toString() ?? ""} placeholder="20.75" className="field" />
        </Field>
        <Field label="Due day (optional)">
          <input name="dueDay" type="number" min={1} max={31} defaultValue={debt?.dueDay ?? ""} placeholder="1" className="field" />
        </Field>
      </div>
    </>
  );
}

function CostFields({ accounts, cost }: { accounts: Account[]; cost?: Awaited<ReturnType<typeof listCosts>>[number] }) {
  return (
    <>
      <Field label="Name">
        <input name="name" required maxLength={60} defaultValue={cost?.name} placeholder="e.g. Netflix" className="field" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Each month">
          <input name="amount" inputMode="decimal" required defaultValue={cost ? toCents(cost.amount) / 100 : undefined} placeholder="199" className="field" />
        </Field>
        <Field label="Paid from">
          <select name="bankAccountId" defaultValue={cost?.bankAccountId ?? accounts[0]?.id} className="field">
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </>
  );
}

function Section({ id, title, hint, children }: { id?: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 space-y-2">
      <h2 className="text-xl font-bold">{title}</h2>
      {hint && <p className="text-sm text-muted">{hint}</p>}
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
