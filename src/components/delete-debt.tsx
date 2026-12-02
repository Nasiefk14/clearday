import { CloseSheetButton, Sheet } from "@/components/sheet";
import { deleteDebtAction } from "@/app/(app)/actions";

/** "Delete debt" link that asks first, for debts added by mistake. Paid-off debts should be closed instead. */
export function DeleteDebt({ id, name, className = "" }: { id: string; name: string; className?: string }) {
  return (
    <Sheet label={`Delete ${name}`} trigger="Delete debt" triggerClassName={`text-sm font-bold text-neg ${className}`}>
      <h2 className="text-xl font-bold">Delete {name}?</h2>
      <p className="mt-2 text-muted">This removes the debt and all its months from History. It can&apos;t be undone.</p>
      <p className="mt-2 text-sm text-muted">
        Paid it off instead? Use <b className="text-ink">Close this debt</b> to keep its history.
      </p>
      <form action={deleteDebtAction} className="mt-5">
        <input type="hidden" name="id" value={id} />
        <button className="w-full rounded-2xl bg-neg py-3.5 font-bold text-night">Delete</button>
      </form>
      <CloseSheetButton className="mt-2 w-full py-3 font-bold">Cancel</CloseSheetButton>
    </Sheet>
  );
}
