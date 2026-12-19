"use client";

import { useEffect, useState } from "react";
import { useT } from "@/i18n/client";
import type { Locale } from "@/i18n/config";
import { money } from "@/lib/format";

export interface TrailRow {
  kind: string;
  cells: ("on_time" | "late" | "none")[];
}

interface Props {
  months: string[];
  monthTitles: string[];
  rows: TrailRow[];
  onTime: number;
  total: number;
  quota: number;
  income: number;
  currency: string;
  locale: Locale;
}

const STAMPS_MS = 250 + 24 * 70 + 420;

function useCountUp(target: number, delay: number, run: number): number {
  const [value, setValue] = useState(target);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / 900));
      setValue(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, delay, run]);
  return value;
}

function Stamp({ status, label, i }: { status: "on_time" | "late" | "none"; label: string; i: number }) {
  if (status === "none") return <span className="h-8 w-8" aria-hidden />;
  const late = status === "late";
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={`stamp flex h-8 w-8 items-center justify-center rounded-full sm:h-9 sm:w-9 ${
        late ? "border-2 border-dashed border-warn bg-warn-bg text-warn" : "bg-trail text-white shadow-[0_0_0_4px_var(--mint)] dark:text-[#07110e]"
      }`}
      style={{ "--i": i } as React.CSSProperties}
    >
      {late ? (
        <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden>
          <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M8 5v3.2l2 1.3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden>
          <path d="M3.5 8.4l2.9 2.8 6-6.4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

export function PaymentTrail(props: Props) {
  const t = useT();
  const [run, setRun] = useState(0);
  const quota = useCountUp(props.quota, STAMPS_MS, run);

  return (
    <figure className="relative rounded-[28px] border border-line bg-surface p-5 shadow-[0_30px_60px_-30px_rgba(15,23,42,0.35)] sm:p-7 dark:shadow-[0_30px_60px_-30px_rgba(0,0,0,0.8)]">
      <div key={run}>
        <div className="flex items-start justify-between gap-3">
          <figcaption className="max-w-[26ch] text-sm font-medium leading-snug">{t.landing.trail.caption}</figcaption>
          <button
            onClick={() => setRun((r) => r + 1)}
            className="shrink-0 rounded-full border border-line px-2.5 py-1 text-xs text-muted transition-colors hover:border-trail hover:text-ink"
          >
            {t.landing.trail.replay}
          </button>
        </div>

        <div className="relative mt-5">
          {/* The trail: one line through the six months, drawn as the stamps land. */}
          <svg className="pointer-events-none absolute inset-x-0 top-7 h-[calc(100%-1.75rem)] w-full" viewBox="0 0 600 200" preserveAspectRatio="none" aria-hidden>
            <path
              className="trail-path"
              pathLength={1}
              d="M70 20 C 150 20, 150 180, 230 170 S 330 30, 400 60 S 520 190, 590 150"
              fill="none"
              stroke="var(--trail)"
              strokeOpacity="0.35"
              strokeWidth="3"
              strokeDasharray="1"
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
            />
          </svg>

          <table className="relative w-full border-separate border-spacing-y-2 text-sm">
            <thead>
              <tr>
                <th className="w-[5.5rem]" />
                {props.months.map((m, i) => (
                  <th key={m} scope="col" title={props.monthTitles[i]} className="pb-1 text-center text-xs font-medium capitalize text-muted">
                    {m}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {props.rows.map((row, r) => (
                <tr key={row.kind}>
                  <th scope="row" className="pr-2 text-left text-xs font-medium text-ink/80 sm:text-sm">
                    {t.landing.trail.rows[row.kind] ?? row.kind}
                  </th>
                  {row.cells.map((c, m) => (
                    <td key={m} className="text-center">
                      <span className="inline-flex">
                        <Stamp
                          status={c}
                          i={m * props.rows.length + r}
                          label={`${t.landing.trail.rows[row.kind]}, ${props.monthTitles[m]}: ${c === "late" ? t.landing.trail.late : t.landing.trail.onTime}`}
                        />
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-trail" aria-hidden /> {t.landing.trail.onTime}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-dashed border-warn" aria-hidden /> {t.landing.trail.late}
          </span>
          <span className="ml-auto font-medium text-ink">{t.landing.trail.onTimeCount(props.onTime, props.total)}</span>
        </div>

        <div className="rise mt-5 grid gap-4 border-t border-dashed border-line pt-5 sm:grid-cols-[1fr_auto]" style={{ "--d": `${STAMPS_MS - 200}ms` } as React.CSSProperties}>
          <div>
            <p className="text-xs text-muted">{t.landing.trail.quotaLabel}</p>
            <p className="tabular mt-1 text-4xl font-bold tracking-[-0.03em] text-ink sm:text-[2.75rem]" aria-live="off">
              {money(quota, props.currency, props.locale)}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-muted">{t.landing.trail.incomeLabel}</p>
            <p className="tabular mt-1 text-lg font-semibold">{money(props.income, props.currency, props.locale)}</p>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-muted">{t.landing.trail.persona}</p>
      </div>
    </figure>
  );
}
