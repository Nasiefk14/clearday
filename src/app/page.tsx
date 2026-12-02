import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { isAllowed } from "@/lib/access";
import { Logo } from "@/components/logo";
import { version } from "../../package.json";

// Auth.js sends failed sign-ins back here with ?error=<code>.
const SIGN_IN_ERRORS: Record<string, string> = {
  AccessDenied: "Google didn't confirm that email address, so we couldn't sign you in.",
  Configuration: "Sign-in isn't set up correctly on our side. Please try again later.",
};

const REPO = "https://github.com/Nasiefk14/clearday";

async function signInWithGoogle() {
  "use server";
  await signIn("google", { redirectTo: "/dashboard" });
}

function SignInButton() {
  return (
    <form action={signInWithGoogle}>
      <button className="btn px-6 py-4 font-semibold">Sign in with Google</button>
    </form>
  );
}

const icon = (d: string) => (
  <svg aria-hidden viewBox="0 0 24 24" className="size-4.5 text-[#8b90a0]" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);
const ICONS = {
  car: icon("M5 17H3v-4l2-5a2 2 0 0 1 2-1h10a2 2 0 0 1 2 1l2 5v4h-2M9 17h6M5 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0M15 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0"),
  card: icon("M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM2 10h20"),
  bag: icon("M6 7h12l-1 13H7zM9 7a3 3 0 0 1 6 0"),
};

const Tick = ({ on }: { on?: boolean }) => (
  <span className={`ml-3 inline-grid size-6 place-items-center rounded-lg border-2 ${on ? "border-lime bg-lime" : "border-[#2a2f3a]"}`}>
    {on && (
      <svg aria-hidden viewBox="0 0 24 24" className="size-3.5 text-night" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12l5 5 9-10" />
      </svg>
    )}
  </span>
);

const DateChip = ({ date, ghost }: { date: string; ghost?: boolean }) => (
  <div
    className={`flex items-center justify-between gap-6 rounded-2xl px-4 py-3 font-medium ${ghost ? "border border-dashed border-lime/50 text-white" : "bg-lime text-night"}`}
  >
    <span>Debt-free</span>
    <b className={`text-xl font-semibold ${ghost ? "text-lime" : ""}`}>{date}</b>
  </div>
);

/** The one bright moment: the real home screen with made-up numbers that add up. */
function Preview() {
  const debts = [
    { name: "Car", icon: ICONS.car, amount: "R4,850", paid: true },
    { name: "Credit card", icon: ICONS.card, amount: "R1,200", paid: true },
    { name: "Store card", icon: ICONS.bag, amount: "R450", paid: false },
  ];
  return (
    <div
      role="img"
      aria-label="Example of the Clearday home screen"
      className="w-full max-w-90 justify-self-center rounded-[32px] border border-white/8 bg-[#151821] p-6 shadow-[0_40px_80px_-40px_#000]"
    >
      <p className="text-[13px] text-[#8b90a0]">December · 31% paid</p>
      <p className="mt-1 text-[40px] leading-tight font-semibold tracking-tight">R184,320 left</p>
      <div className="mt-4 mb-5 flex gap-1">
        {Array.from({ length: 10 }, (_, i) => (
          <i key={i} className={`h-4 flex-1 rounded ${i < 3 ? "bg-lime" : "bg-[#1c2029]"}`} />
        ))}
      </div>
      <DateChip date="Aug 2028" />
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-night px-4 py-3">
          <span className="text-[13px] text-[#8b90a0]">Going out</span>
          <b className="block text-xl font-semibold">R6,500</b>
        </div>
        <div className="rounded-2xl bg-night px-4 py-3">
          <span className="text-[13px] text-[#8b90a0]">Left over</span>
          <b className="block text-xl font-semibold text-lime">R9,770</b>
        </div>
      </div>
      <ul className="mt-4">
        {debts.map((d) => (
          <li key={d.name} className="flex h-11 items-center justify-between border-t border-white/8 text-[15px]">
            <span className="flex items-center gap-2">
              {d.icon}
              {d.name}
            </span>
            <span className="flex items-center">
              {d.amount}
              <Tick on={d.paid} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const Frag = ({ children }: { children: React.ReactNode }) => <div className="mt-4 rounded-xl bg-night px-4 py-2 text-sm">{children}</div>;
const FragRow = ({ left, right }: { left: string; right: string }) => (
  <div className="flex h-9 items-center justify-between border-white/8 not-first:border-t">
    <span>{left}</span>
    <span>{right}</span>
  </div>
);

const STEPS = [
  {
    title: "Add your accounts",
    text: "Each bank account and the salary that lands in it",
    body: (
      <Frag>
        <FragRow left="Cheque account" right="R16,270" />
        <FragRow left="Savings" right="R0" />
      </Frag>
    ),
  },
  {
    title: "Add your debts",
    text: "What you still owe and what you pay each month",
    body: (
      <Frag>
        <FragRow left="Car" right="R212,400 · R4,850" />
        <FragRow left="Credit card" right="R18,900 · R1,200" />
      </Frag>
    ),
  },
  {
    title: "Tick when you pay",
    text: "Next month fills itself in, and paid-off debts drop to zero",
    body: (
      <Frag>
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-[#8b90a0]">
              <th />
              {["Oct", "Nov", "Dec"].map((m) => (
                <th key={m} className="py-1 pl-2 text-right font-normal">
                  {m}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="[&_td]:border-t [&_td]:border-white/8 [&_td]:py-2 [&_td]:pl-2 [&_td]:text-right [&_td:first-child]:pl-0 [&_td:first-child]:text-left">
            <tr>
              <td>Car</td>
              <td>R222,100</td>
              <td>R217,250</td>
              <td className="text-[#8b90a0]">R212,400</td>
            </tr>
            <tr>
              <td>Store card</td>
              <td>R900</td>
              <td>R450</td>
              <td>
                <span className="rounded-md bg-lime px-1.5 py-0.5 font-semibold text-night">R0</span>
              </td>
            </tr>
          </tbody>
        </table>
      </Frag>
    ),
  },
];

const TRUST = [
  { title: "No bank logins", text: "You type the numbers. Nothing connects to your bank." },
  { title: "Google sign-in only", text: "There's no password to leak, and only invited accounts get in." },
  { title: "Yours to take or delete", text: "Download everything as a file, or delete your account and all of it goes." },
  { title: "Open source", text: "The code is public on GitHub, so anyone can check what it does." },
];

const h2 = "text-[32px] leading-tight font-medium tracking-[-0.025em]";
const sub = "mt-2 max-w-[34em] text-[#b4b8c4]";

export default async function Landing({ searchParams }: PageProps<"/">) {
  const { error } = await searchParams;
  const session = await auth();
  if (session?.user && isAllowed(session.user.email)) redirect("/dashboard");

  return (
    <main className="flex-1 bg-night px-5 text-white tabular-nums">
      <div className="mx-auto max-w-260">
        <nav className="flex items-center justify-between py-6">
          <Logo mark="text-lime" className="font-semibold tracking-normal" />
          <form action={signInWithGoogle}>
            <button className="font-medium text-[#8b90a0] transition-colors hover:text-white">Sign in</button>
          </form>
        </nav>

        <div className="grid gap-12 pt-10 pb-20 min-[880px]:grid-cols-[1.1fr_.9fr] min-[880px]:items-center min-[880px]:pt-14 min-[880px]:pb-24">
          <div>
            <h1 className="text-5xl leading-[1.04] font-semibold tracking-[-0.035em] min-[880px]:text-[64px]">
              Know exactly when you&apos;ll be <span className="text-lime">debt-free</span>
            </h1>
            <p className="mt-5 max-w-[30em] text-lg text-[#b4b8c4]">
              Add your debts and your salary once. Each payday, Clearday shows what&apos;s going out, what&apos;s left over, and the
              month you&apos;ll owe nothing.
            </p>
            {error && (
              <p role="alert" className="mt-6 rounded-2xl border border-neg/50 bg-neg/10 px-4 py-3 text-sm">
                {SIGN_IN_ERRORS[String(error)] ?? "Sign-in didn't work. Please try again."}
              </p>
            )}
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <SignInButton />
              <a href="#how" className="border-b border-white/25 font-medium">
                See how it works
              </a>
            </div>
            <p className="mt-4 text-sm text-[#8b90a0]">Free · no bank logins · invite-only while it&apos;s being built</p>
            {process.env.NODE_ENV === "development" && (
              <a href="/api/dev-login" className="mt-4 inline-block font-medium text-lime">
                Sign in as demo (local only)
              </a>
            )}
          </div>
          <Preview />
        </div>

        <section id="how" className="border-t border-white/8 py-20">
          <h2 className={h2}>Three steps, then it runs itself</h2>
          <p className={sub}>Set it up once. After that you only tick what you&apos;ve paid.</p>
          <ol className="mt-10 grid gap-4 min-[880px]:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-[20px] border border-white/8 bg-[#151821] p-5">
                <span className="text-[13px] text-[#8b90a0]">Step {i + 1}</span>
                <h3 className="my-1 text-xl font-medium">{s.title}</h3>
                <p className="text-[15px] text-[#8b90a0]">{s.text}</p>
                {s.body}
              </li>
            ))}
          </ol>
        </section>

        <section className="border-t border-white/8 py-20">
          <h2 className={h2}>Your month starts on payday</h2>
          <p className={sub}>
            Paid on the 25th? Your month runs from the 25th to the 24th, so the numbers match your bank statement, not the calendar.
          </p>
          <div aria-hidden className="mt-8 flex max-w-140 gap-0.5">
            {Array.from({ length: 30 }, (_, i) => (
              <i key={i} className={`h-8 flex-1 rounded-sm ${i === 0 ? "bg-lime" : i === 6 || i === 29 ? "bg-[#2a2f3a]" : "bg-[#1c2029]"}`} />
            ))}
          </div>
          <div aria-hidden className="relative mt-2 flex max-w-140 justify-between text-[13px] text-[#8b90a0]">
            <b className="font-medium text-white">25 Nov</b>
            <span className="absolute left-1/5">1 Dec</span>
            <b className="font-medium text-white">24 Dec</b>
          </div>
        </section>

        <section className="border-t border-white/8 py-20">
          <h2 className={h2}>Private by design</h2>
          <ul className="mt-10 grid gap-6 min-[880px]:grid-cols-2">
            {TRUST.map((t) => (
              <li key={t.title} className="border-t border-white/8 pt-4">
                <b className="mb-1 block text-[17px] font-medium">{t.title}</b>
                <p className="text-[15px] text-[#8b90a0]">{t.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-white/8 pt-20 pb-10">
          <h2 className={h2}>See your debt-free date</h2>
          <div className="mt-6 inline-block">
            <DateChip date="Your date" ghost />
          </div>
          <div className="mt-8">
            <SignInButton />
          </div>
        </section>

        <footer className="flex justify-between border-t border-white/8 py-8 text-[13px] text-[#8b90a0]">
          <span>
            clearday · free and open source ·{" "}
            <Link href="/privacy" className="transition-colors hover:text-white">
              Privacy
            </Link>
          </span>
          <a href={REPO} className="transition-colors hover:text-white">
            v{version} · GitHub
          </a>
        </footer>
      </div>
    </main>
  );
}
