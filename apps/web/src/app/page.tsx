import Link from "next/link";
import { Logo } from "@/components/logo";
import { StartDemoButton } from "@/components/start-demo";
import { SANDBOX_OFFLINE_NOTE, sandboxEnabled } from "@/server/deployment";

const STEPS = [
  {
    title: "Bring what you already have",
    body: "Wallet statements, payslips, rent receipts and utility bills. No bank login, no credit check.",
  },
  {
    title: "See every number explained",
    body: "A deterministic, tested rules engine turns them into monthly income, income stability, on-time payments and an affordable monthly installment. Each figure shows how it was computed.",
  },
  {
    title: "You decide who sees it",
    body: "The report belongs to you. You choose which lender gets it, and you can dispute any figure.",
  },
];

export default function Home() {
  return (
    <main>
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <Logo />
        <Link href="/app" className="text-sm font-medium text-ink/80 hover:text-ink">
          My report
        </Link>
      </header>

      <section className="mx-auto max-w-5xl px-6 pb-16 pt-10 sm:pt-16">
        <p className="text-sm font-semibold uppercase tracking-wider text-trail-dark">For the credit invisible</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
          Your payment history, <span className="text-trail">verified.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink/75">
          Millions of people pay rent and bills on time and get paid every month through digital wallets, yet lenders
          see no history at all because none of it reaches a credit bureau. Proofly Trail turns the documents you
          already have into a report you own, understand and control.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The demo opens a private sandbox filled with a synthetic persona&apos;s documents. Share the report with a demo lender, decide as
          the lender, and dispute a figure, all without an account.
        </p>
        {sandboxEnabled() ? (
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <StartDemoButton />
            <Link href="/demo" className="text-sm font-medium text-ink/80 underline-offset-4 hover:underline">
              Or take a quick read-only look
            </Link>
          </div>
        ) : (
          <div className="mt-8">
            <Link
              href="/demo"
              className="inline-block rounded-lg bg-ink px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-ink/90"
            >
              See the demo report, no account needed
            </Link>
            <p className="mt-3 max-w-2xl text-xs text-muted">{SANDBOX_OFFLINE_NOTE}</p>
          </div>
        )}
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto grid max-w-5xl gap-8 px-6 py-14 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <div key={s.title}>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-mint text-sm font-bold text-trail-dark">
                {i + 1}
              </span>
              <h2 className="mt-4 font-semibold">{s.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-14">
        <h2 className="text-2xl font-bold tracking-tight">On your side of the table</h2>
        <p className="mt-3 max-w-3xl leading-relaxed text-ink/75">
          Most alternative-data tools work for the lender, or ask you to open a credit line that gets reported to a
          bureau. Proofly Trail works for the person: a portable file built from your own documents, with the reasoning
          behind every number and control over who sees it. It is not a lender and not a credit bureau.
        </p>
      </section>
    </main>
  );
}
