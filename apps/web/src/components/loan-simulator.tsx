"use client";

import { maxPrincipal, simulateLoan } from "@proofly/engine";
import { useId, useState } from "react";
import { money, pct } from "@/lib/format";

interface Props {
  affordableQuota: number;
  currency: string;
}

function Field(props: { label: string; value: number; min: number; max: number; step: number; suffix?: string; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-medium">
          {props.label}
        </label>
        <span className="tabular text-sm font-semibold">
          {props.value.toLocaleString("en-US")}
          {props.suffix}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="mt-2 w-full accent-trail"
      />
    </div>
  );
}

export function LoanSimulator({ affordableQuota, currency }: Props) {
  const [principal, setPrincipal] = useState(3000);
  const [termMonths, setTerm] = useState(12);
  const [annualRatePct, setRate] = useState(30);

  const sim = simulateLoan({ principal, termMonths, annualRatePct }, affordableQuota);
  const ceiling = maxPrincipal(affordableQuota, annualRatePct, termMonths);

  return (
    <div className="grid gap-8 sm:grid-cols-2">
      <div className="space-y-5">
        <Field label="Amount" value={principal} min={500} max={20000} step={100} onChange={setPrincipal} />
        <Field label="Term" value={termMonths} min={3} max={48} step={1} suffix=" months" onChange={setTerm} />
        <Field label="Annual rate (nominal)" value={annualRatePct} min={0} max={80} step={1} suffix="%" onChange={setRate} />
        <p className="text-xs text-muted">Fixed installments, interest compounded monthly. Fees and taxes are not included.</p>
      </div>
      <div className="rounded-xl border border-line bg-paper p-5">
        <p className="text-sm text-muted">Monthly installment</p>
        <p className="tabular mt-1 text-3xl font-bold">{money(sim.monthlyInstallment, currency)}</p>
        <p
          className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            sim.fitsQuota ? "bg-mint text-trail-dark" : "bg-warn-bg text-warn"
          }`}
        >
          {sim.fitsQuota ? "Fits the affordable installment" : "Above the affordable installment"}
        </p>
        <dl className="mt-5 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">Share of affordable installment</dt>
            <dd className="tabular font-medium">{pct(sim.quotaUsage)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">Total interest</dt>
            <dd className="tabular font-medium">{money(sim.totalInterest, currency)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">Total paid</dt>
            <dd className="tabular font-medium">{money(sim.totalPaid, currency)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-2">
            <dt className="text-muted">Largest amount that fits at this term and rate</dt>
            <dd className="tabular font-semibold">{money(ceiling, currency)}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
