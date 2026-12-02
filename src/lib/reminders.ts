/** The reminders a user can switch on or off in Settings. All are on until switched off. */
export const REMINDERS = [
  { id: "payday", label: "Payday", hint: "A new month has started: tick off last month and check your salary" },
  { id: "midmonth", label: "Mid-month check-in", hint: "Halfway through the month, review your payments to plan for month end" },
  { id: "due", label: "Payment due soon", hint: "Two days before a debt's due day" },
  { id: "overdue", label: "Overdue", hint: "The day after a due day, if it isn't ticked" },
] as const;

export type ReminderId = (typeof REMINDERS)[number]["id"];
export const REMINDER_IDS: readonly string[] = REMINDERS.map((r) => r.id);
