import type { Metadata } from "next";
import Link from "next/link";
import { requireUserId } from "@/auth";
import { getUser, markNewsSeen } from "@/lib/data";
import { RELEASES, hasNews } from "@/lib/whats-new";

export const metadata: Metadata = { title: "What's new · Clearday" };

const dateLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default async function WhatsNew() {
  const userId = await requireUserId();
  // Opening the page counts as seeing it, so the card on Home goes away.
  if (hasNews((await getUser(userId)).seenVersion)) await markNewsSeen(userId);

  return (
    <div className="mt-6">
      <Link href="/settings" className="text-sm font-semibold text-muted">
        ‹ Settings
      </Link>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">What&apos;s new</h1>
      <p className="mt-1 text-muted">What&apos;s changed in Clearday, newest first.</p>
      {RELEASES.map((r, i) => (
        <section key={r.version} className="mt-6">
          <h2 className="flex items-baseline gap-2">
            <span className="text-xl font-bold">Version {r.version}</span>
            <span className="text-[13px] text-muted">
              {dateLabel(r.date)}
              {i === 0 && " · latest"}
            </span>
          </h2>
          <ul className="card mt-2 divide-y divide-line px-4">
            {r.items.map((item) => (
              <li key={item.title} className="py-3">
                <b className="block">{item.title}</b>
                <span className="text-sm text-muted">{item.text}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
