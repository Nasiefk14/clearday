// What's new, in plain words, newest first. Every release PR adds an entry at the top.
// `version` is major.minor only: patch releases don't get an entry unless they change something you can see.

export type Release = {
  version: string;
  date: string; // YYYY-MM-DD, the day it went live
  headline: string; // one line for the "New in Clearday" card on Home
  items: { title: string; text: string }[];
};

export const RELEASES: Release[] = [
  {
    version: "1.2",
    date: "2026-12-25",
    headline: "See how much sooner you could be debt-free",
    items: [
      {
        title: "What if I paid more?",
        text: "Pick an extra amount and see your new debt-free date, how many months sooner, and the interest you'd save.",
      },
      {
        title: "Which debt first?",
        text: "Put spare money on the highest interest (saves the most) or the smallest balance (quick wins). When a debt is paid off, its payment moves to the next one.",
      },
    ],
  },
  {
    version: "1.1",
    date: "2026-12-11",
    headline: "Plan next month before payday",
    items: [
      { title: "Plan next month", text: "Once this month is all paid, get next month ready before payday." },
      { title: "Anyone can sign up", text: "Clearday is open to everyone, with a privacy policy that says what's kept and why." },
      { title: "Nicer on iPhone", text: "A splash screen when the app opens, a loading screen between pages, and bigger month arrows." },
    ],
  },
  {
    version: "1.0",
    date: "2026-12-03",
    headline: "Clearday is here",
    items: [
      {
        title: "Clearday is here",
        text: "Your debts, what you pay each month, what's left over, your debt-free date, history and reminders.",
      },
    ],
  },
];

export const LATEST = RELEASES[0].version;

/** True while the user hasn't seen the newest release. null = an account from before What's new existed. */
export function hasNews(seenVersion: string | null): boolean {
  return seenVersion !== LATEST;
}
