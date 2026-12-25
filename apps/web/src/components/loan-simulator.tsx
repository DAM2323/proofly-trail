"use client";

import { maxPrincipal, simulateLoan } from "@proofly/engine";
import { useId, useState } from "react";
import { useLocale, useT } from "@/i18n/client";
import { EXAMPLE_LOAN } from "@/lib/example-loan";
import { money, num, pct } from "@/lib/format";

interface Props {
  affordableQuota: number;
  currency: string;
}

function Field(props: { label: string; value: number; display: string; min: number; max: number; step: number; onChange: (v: number) => void }) {
  const id = useId();
  const fill = ((props.value - props.min) / (props.max - props.min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-medium">
          {props.label}
        </label>
        <span className="tabular text-sm font-semibold">{props.display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="mt-3 h-2 w-full cursor-pointer appearance-none accent-ink"
        style={{
          background: `linear-gradient(to right, var(--ink) ${fill}%, var(--line) ${fill}%)`,
        }}
      />
    </div>
  );
}

export function LoanSimulator({ affordableQuota, currency }: Props) {
  const t = useT();
  const locale = useLocale();
  const [principal, setPrincipal] = useState(3000);
  const [termMonths, setTerm] = useState<number>(EXAMPLE_LOAN.months);
  const [annualRatePct, setRate] = useState<number>(EXAMPLE_LOAN.ratePct);

  const sim = simulateLoan({ principal, termMonths, annualRatePct }, affordableQuota);
  const ceiling = maxPrincipal(affordableQuota, annualRatePct, termMonths);
  const usage = Math.min(1, sim.quotaUsage ?? 0);

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_1.05fr]">
      <div className="space-y-6">
        <Field
          label={t.simulator.amount}
          value={principal}
          display={money(principal, currency, locale)}
          min={500}
          max={20000}
          step={100}
          onChange={setPrincipal}
        />
        <Field label={t.simulator.term} value={termMonths} display={`${termMonths}${t.simulator.monthsSuffix}`} min={3} max={48} step={1} onChange={setTerm} />
        <Field label={t.simulator.rate} value={annualRatePct} display={`${num(annualRatePct, locale)}%`} min={0} max={80} step={1} onChange={setRate} />
        <p className="text-xs leading-relaxed text-muted">{t.simulator.note}</p>
      </div>
      <div className="slip rule border p-5 sm:p-6">
        <p className="text-sm text-muted">{t.simulator.installment}</p>
        <p className="tabular mt-1 text-4xl font-semibold">{money(sim.monthlyInstallment, currency, locale)}</p>
        {/* How much of the affordable installment this loan uses; it changes color as soon as it no longer fits. */}
        <div className="mt-4 h-2 overflow-hidden bg-line" aria-hidden>
          <div
            className={`h-full transition-[width,background-color] duration-300 ${sim.fitsQuota ? "bg-trail" : "bg-warn"}`}
            style={{ width: `${usage * 100}%` }}
          />
        </div>
        <p
          role="status"
          className={`mt-3 inline-flex rounded-sm px-2 py-0.5 text-xs font-semibold ${sim.fitsQuota ? "bg-mint text-trail-dark" : "bg-warn-bg text-warn"}`}
        >
          {sim.fitsQuota ? t.simulator.fits : t.simulator.above}
        </p>
        <dl className="mt-5 space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{t.simulator.share}</dt>
            <dd className="tabular font-medium">{pct(sim.quotaUsage, locale)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{t.simulator.interest}</dt>
            <dd className="tabular font-medium">{money(sim.totalInterest, currency, locale)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{t.simulator.paid}</dt>
            <dd className="tabular font-medium">{money(sim.totalPaid, currency, locale)}</dd>
          </div>
          <div className="flex justify-between gap-4 rule border-t pt-3">
            <dt className="text-muted">{t.simulator.ceiling}</dt>
            <dd className="tabular font-semibold">{money(ceiling, currency, locale)}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
