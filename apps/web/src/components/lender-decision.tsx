"use client";

import { simulateLoan } from "@proofly/engine";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/format";

type Status = "approved" | "rejected" | "countered";

export function LenderDecision({ token, affordableQuota, currency }: { token: string; affordableQuota: number; currency: string }) {
  const router = useRouter();
  const [amount, setAmount] = useState(3000);
  const [termMonths, setTerm] = useState(12);
  const [annualRate, setRate] = useState(30);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  const sim = simulateLoan({ principal: amount, termMonths, annualRatePct: annualRate }, affordableQuota);

  async function decide(status: Status) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/l/${token}/decision`, { method: "POST", json: { status, amount, termMonths, annualRate, note } });
      setDone(status === "approved" ? "Approval recorded." : status === "rejected" ? "Decision recorded." : "Counteroffer sent.");
      setNote("");
      startTransition(() => router.refresh());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const input = "w-full rounded-lg border border-line px-3 py-2 tabular";
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3 text-sm">
          <label>
            <span className="mb-1 block font-medium">Amount</span>
            <input type="number" min={100} step={100} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className={input} />
          </label>
          <label>
            <span className="mb-1 block font-medium">Months</span>
            <input type="number" min={1} max={120} value={termMonths} onChange={(e) => setTerm(Number(e.target.value))} className={input} />
          </label>
          <label>
            <span className="mb-1 block font-medium">Rate %/yr</span>
            <input type="number" min={0} max={200} step={0.5} value={annualRate} onChange={(e) => setRate(Number(e.target.value))} className={input} />
          </label>
        </div>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Note to the person</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} placeholder="Required for a counteroffer or a decline." className="w-full rounded-lg border border-line px-3 py-2" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button disabled={busy} onClick={() => decide("approved")} className="rounded-lg bg-trail px-4 py-2 text-sm font-semibold text-white hover:bg-trail-dark disabled:opacity-50">
            Approve
          </button>
          <button disabled={busy} onClick={() => decide("countered")} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink/90 disabled:opacity-50">
            Counteroffer
          </button>
          <button disabled={busy} onClick={() => decide("rejected")} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold hover:border-ink disabled:opacity-50">
            Decline
          </button>
        </div>
        {done && <p className="text-sm text-trail-dark">{done} The person sees it in their file.</p>}
        {error && <p className="text-sm text-warn">{error}</p>}
      </div>
      <div className="rounded-xl border border-line bg-paper p-5 text-sm">
        {Number.isFinite(sim.monthlyInstallment) && (
          <>
            <p className="text-muted">Monthly installment</p>
            <p className="tabular mt-1 text-3xl font-bold">{money(sim.monthlyInstallment, currency)}</p>
            <p className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${sim.fitsQuota ? "bg-mint text-trail-dark" : "bg-warn-bg text-warn"}`}>
              {sim.fitsQuota ? "Within the affordable installment" : "Above the affordable installment"}
            </p>
            <dl className="mt-4 space-y-1.5">
              <div className="flex justify-between">
                <dt className="text-muted">Affordable installment</dt>
                <dd className="tabular font-medium">{money(affordableQuota, currency)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Total interest</dt>
                <dd className="tabular font-medium">{money(sim.totalInterest, currency)}</dd>
              </div>
            </dl>
          </>
        )}
      </div>
    </div>
  );
}
