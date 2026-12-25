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

/** One bill in one month, printed like a receipt mark: an outlined OK, or a solid LATE. Always a word, never color alone. */
function Stamp({ status, label, short, i }: { status: "on_time" | "late" | "none"; label: string; short: string; i: number }) {
  if (status === "none") return <span className="h-7 w-full" aria-hidden />;
  const late = status === "late";
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={`stamp tabular flex h-7 w-full items-center justify-center rounded-sm text-[9px] font-bold sm:text-xs ${
        late ? "bg-warn text-on-warn" : "border-[1.5px] border-trail text-trail"
      }`}
      style={{ "--i": i } as React.CSSProperties}
    >
      {short}
    </span>
  );
}

export function PaymentTrail(props: Props) {
  const t = useT();
  const [run, setRun] = useState(0);
  const quota = useCountUp(props.quota, STAMPS_MS, run);

  return (
    <figure className="relative rounded border-2 border-ink bg-surface pb-6 px-5 pt-5 sm:px-7 sm:pt-7">
      <div key={run}>
        <div className="flex items-start justify-between gap-3">
          <figcaption className="max-w-[26ch] text-sm font-medium leading-snug">{t.landing.trail.caption}</figcaption>
          <button
            onClick={() => setRun((r) => r + 1)}
            className="inline-flex min-h-10 shrink-0 items-center rounded border border-line px-3 text-xs text-muted transition-colors hover:border-ink hover:text-ink"
          >
            {t.landing.trail.replay}
          </button>
        </div>

        <div className="relative mt-5">
          <table className="relative w-full table-fixed border-separate border-spacing-x-1 border-spacing-y-1.5 text-sm">
            <thead>
              <tr>
                <th className="w-[4.4rem] sm:w-[6.5rem]" />
                {props.months.map((m, i) => (
                  <th key={m} scope="col" title={props.monthTitles[i]} className="label pb-1 text-center font-medium text-muted">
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
                      <span className="flex">
                        <Stamp
                          status={c}
                          i={m * props.rows.length + r}
                          short={c === "late" ? t.landing.trail.lateShort : t.landing.trail.okShort}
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
            <span className="tabular rounded-sm border-[1.5px] border-trail px-1 text-[10px] font-semibold text-trail" aria-hidden>
              {t.landing.trail.okShort}
            </span>{" "}
            {t.landing.trail.onTime}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="tabular rounded-sm bg-warn px-1 text-[10px] font-semibold text-on-warn" aria-hidden>
              {t.landing.trail.lateShort}
            </span>{" "}
            {t.landing.trail.late}
          </span>
          <span className="ml-auto font-medium text-ink">{t.landing.trail.onTimeCount(props.onTime, props.total)}</span>
        </div>

        <div className="rise mt-5 grid gap-4 rule border-t pt-5 sm:grid-cols-[1fr_auto]" style={{ "--d": `${STAMPS_MS - 200}ms` } as React.CSSProperties}>
          <div>
            <p className="label text-muted">{t.landing.trail.quotaLabel}</p>
            <p className="figure tabular mt-1 text-4xl text-ink sm:text-[3rem]" aria-live="off">
              {money(quota, props.currency, props.locale)}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="label text-muted">{t.landing.trail.incomeLabel}</p>
            <p className="tabular mt-1 text-lg font-semibold">{money(props.income, props.currency, props.locale)}</p>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-muted">{t.landing.trail.persona}</p>
      </div>
    </figure>
  );
}
