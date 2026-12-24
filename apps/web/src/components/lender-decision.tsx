"use client";

import { simulateLoan } from "@proofly/engine";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { EXAMPLE_EVENT } from "@/components/tour";
import { useLocale, useT } from "@/i18n/client";
import { api } from "@/lib/api";
import { money } from "@/lib/format";

type Status = "approved" | "rejected" | "countered";

export function LenderDecision({ token, affordableQuota, currency }: { token: string; affordableQuota: number; currency: string }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [amount, setAmount] = useState(3000);
  const [termMonths, setTerm] = useState(12);
  const [annualRate, setRate] = useState(30);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The guided tour fills in its example offer here before pressing "Counteroffer".
  useEffect(() => {
    const fill = (e: Event) => {
      if ((e as CustomEvent).detail !== "lender") return;
      setAmount(2500);
      setTerm(12);
      setRate(28);
      setNote(t.tour.examples.lenderNote);
    };
    window.addEventListener(EXAMPLE_EVENT, fill);
    return () => window.removeEventListener(EXAMPLE_EVENT, fill);
  }, [t]);
  const [, startTransition] = useTransition();

  const sim = simulateLoan({ principal: amount, termMonths, annualRatePct: annualRate }, affordableQuota);

  async function decide(status: Status) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/l/${token}/decision`, {
        method: "POST",
        json: { status, amount, termMonths, annualRate, note },
      });
      setDone(status === "approved" ? t.lender.approved : status === "rejected" ? t.lender.declined : t.lender.countered);
      setNote("");
      startTransition(() => router.refresh());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const input = "w-full min-h-12 rounded border-[1.5px] border-ink/60 bg-surface px-3 py-2.5 tabular";
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3 text-sm">
          <label>
            <span className="mb-1 block font-medium">{t.lender.amount}</span>
            <input type="number" min={100} step={100} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className={input} />
          </label>
          <label>
            <span className="mb-1 block font-medium">{t.lender.months}</span>
            <input type="number" min={1} max={120} value={termMonths} onChange={(e) => setTerm(Number(e.target.value))} className={input} />
          </label>
          <label>
            <span className="mb-1 block font-medium">{t.lender.rate}</span>
            <input type="number" min={0} max={200} step={0.5} value={annualRate} onChange={(e) => setRate(Number(e.target.value))} className={input} />
          </label>
        </div>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">{t.lender.noteLabel}</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={500}
            placeholder={t.lender.notePlaceholder}
            className="w-full min-h-12 rounded border-[1.5px] border-ink/60 bg-surface px-3 py-2.5"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            disabled={busy}
            onClick={() => decide("approved")}
            className="inline-flex min-h-12 items-center justify-center rounded bg-inverse px-5 py-3 text-sm font-semibold text-on-inverse transition-transform hover:-translate-y-0.5 disabled:opacity-50"
          >
            {t.lender.approve}
          </button>
          <button
            data-tour-act="counter"
            disabled={busy}
            onClick={() => decide("countered")}
            className="inline-flex min-h-12 items-center justify-center rounded border-[1.5px] border-ink px-5 py-3 text-sm font-semibold transition-colors hover:bg-raised disabled:opacity-50"
          >
            {t.lender.counter}
          </button>
          <button
            disabled={busy}
            onClick={() => decide("rejected")}
            className="inline-flex min-h-12 items-center justify-center rounded border-[1.5px] border-ink/60 px-5 py-2.5 text-sm font-semibold transition-colors hover:border-ink disabled:opacity-50"
          >
            {t.lender.decline}
          </button>
        </div>
        {done && (
          <p data-tour-result className="text-sm font-medium" role="status">
            {done} {t.lender.seen}
          </p>
        )}
        {error && (
          <p data-tour-result="error" className="text-sm text-warn" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="slip rule border p-5 text-sm sm:p-6">
        {Number.isFinite(sim.monthlyInstallment) && (
          <>
            <p className="text-muted">{t.lender.installment}</p>
            <p className="tabular mt-1 text-4xl font-semibold">{money(sim.monthlyInstallment, currency, locale)}</p>
            <p
              className={`mt-2 inline-flex rounded-sm px-2 py-0.5 text-xs font-semibold ${sim.fitsQuota ? "bg-mint text-trail-dark" : "bg-warn-bg text-warn"}`}
            >
              {sim.fitsQuota ? t.lender.within : t.lender.above}
            </p>
            <dl className="mt-4 space-y-1.5">
              <div className="flex justify-between">
                <dt className="text-muted">{t.lender.affordable}</dt>
                <dd className="tabular font-medium">{money(affordableQuota, currency, locale)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">{t.lender.interest}</dt>
                <dd className="tabular font-medium">{money(sim.totalInterest, currency, locale)}</dd>
              </div>
            </dl>
          </>
        )}
      </div>
    </div>
  );
}
