import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { title: "Privacy policy · Clearday" };

const CONTACT = "nasiefk14@gmail.com";

export default function Privacy() {
  return (
    <main className="flex-1 bg-night px-5 text-white">
      <article className="mx-auto max-w-xl py-6 pb-16 text-[15px] leading-relaxed text-[#c9ccd6]">
        <Link href="/" aria-label="Clearday home">
          <Logo mark="text-lime" className="font-semibold tracking-normal" />
        </Link>
        <h1 className="mt-10 text-4xl font-bold tracking-tight text-white">Privacy policy</h1>
        <p className="mt-2 text-sm text-[#8b90a0]">Last updated 30 December 2026</p>
        <p className="mt-6">
          Clearday is a free, open-source debt tracker run by <B>Nasief Khan</B>, an individual in South Africa. This page
          says what we keep about you, why, and how to get rid of it. Short version:{" "}
          <B>we keep only what you type in, we never sell it, and you can delete all of it in one tap.</B>
        </p>

        <H>What we keep</H>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li><B>From Google when you sign in:</B> your name, email address and profile picture link.</li>
          <li>
            <B>What you type in:</B> bank account names (never account numbers), debts, balances, monthly payments,
            interest rates, due days, salaries, monthly costs and what you&apos;ve ticked as paid.
          </li>
          <li><B>Your settings:</B> currency, payday, theme, time zone, which reminders you want and the last &ldquo;What&apos;s new&rdquo; you&apos;ve seen.</li>
          <li>
            <B>If you turn on notifications:</B> an address for your phone that lets us send them, and a note of which
            reminders were already sent so you don&apos;t get one twice.
          </li>
        </ul>
        <p className="mt-2">We use all of this only to run Clearday for you: to show your totals and send the reminders you chose.</p>

        <H>What we don&apos;t do</H>
        <p className="mt-2">
          No bank logins or connections. No card numbers. No ads, no analytics, no tracking. We never sell or share your
          data for marketing.
        </p>

        <H>Who else handles it</H>
        <p className="mt-2">
          A few services run Clearday for us. Your data is stored in <B>Frankfurt, Germany</B>, outside South Africa, and
          each service protects it under its own security and privacy terms:
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li><B>Vercel</B> hosts the app (Frankfurt).</li>
          <li><B>Neon</B> hosts the database on AWS (Frankfurt). Data is encrypted in transit and at rest.</li>
          <li><B>Google</B> handles sign-in.</li>
          <li>
            <B>Apple, Google or Mozilla</B> deliver notifications to your phone. A reminder can include a debt&apos;s name
            and amount.
          </li>
        </ul>

        <H>Cookies</H>
        <p className="mt-2">
          One cookie keeps you signed in. Your browser also remembers if you hid the &quot;Install Clearday&quot; card.
          Nothing else.
        </p>

        <H>How long we keep it</H>
        <p className="mt-2">
          Until you delete your account. <B>Settings → Delete my account</B> removes everything straight away. Database
          backups clear within a few days.
        </p>

        <H>Your rights</H>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li><B>See it:</B> Settings → Download my data.</li>
          <li><B>Fix it:</B> edit anything in the app.</li>
          <li><B>Delete it:</B> Settings → Delete my account.</li>
          <li>
            <B>Ask or complain:</B> email{" "}
            <a href={`mailto:${CONTACT}`} className="font-semibold text-white underline">
              {CONTACT}
            </a>
            . You can also complain to South Africa&apos;s Information Regulator at{" "}
            <a href="https://inforegulator.org.za" className="underline">
              inforegulator.org.za
            </a>
            .
          </li>
        </ul>

        <H>Keeping it safe</H>
        <p className="mt-2">
          Google sign-in only, so there are no passwords to leak. You can only ever see your own data, and the code is
          public on GitHub for anyone to check.
        </p>

        <H>Changes</H>
        <p className="mt-2">If this policy changes, we&apos;ll update the date at the top. Clearday is for adults (18+).</p>
      </article>
    </main>
  );
}

const H = ({ children }: { children: React.ReactNode }) => <h2 className="mt-8 text-xl font-bold text-white">{children}</h2>;
const B = ({ children }: { children: React.ReactNode }) => <b className="text-white">{children}</b>;
