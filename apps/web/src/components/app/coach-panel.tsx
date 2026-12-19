"use client";

import { useState } from "react";
import { useLocale, useT } from "@/i18n/client";
import { api } from "@/lib/api";
import { money } from "@/lib/format";

interface AiResult {
  summary: string;
  steps: { title: string; why: string }[];
  provider: string;
  model: string;
}

export interface SuggestionItem {
  id: string;
  title: string;
  detail: string;
  quotaNow: number;
  quotaIf: number | null;
}

export function CoachPanel({ suggestions, currency, aiConfigured }: { suggestions: SuggestionItem[]; currency: string; aiConfigured: boolean }) {
  const t = useT();
  const locale = useLocale();
  const [ai, setAi] = useState<AiResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function explain() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ ai: AiResult | null; aiError: string | null }>("/api/coach", { method: "POST" });
      if (r.ai) setAi(r.ai);
      else setError(r.aiError ?? t.coach.unavailable);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
      <div className="space-y-3">
        {suggestions.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface p-5 text-sm text-ink/75">{t.coach.nothing}</p>
        ) : (
          <ul className="space-y-3">
            {suggestions.map((s) => (
              <li
                key={s.id}
                className="rounded-2xl border border-line bg-surface p-5 transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-24px_rgba(15,23,42,0.45)]"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold">{s.title}</h3>
                  {s.quotaIf !== null && s.quotaIf > s.quotaNow && (
                    <span className="tabular rounded-full bg-mint px-2.5 py-0.5 text-xs font-semibold text-trail-dark">
                      {t.coach.gain(money(s.quotaNow, currency, locale), money(s.quotaIf, currency, locale))}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-ink/75">{s.detail}</p>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs leading-relaxed text-muted">{t.coach.rulesNote}</p>
      </div>

      <div data-tour="coach" className="h-fit rounded-2xl border border-line bg-raised p-5 sm:p-6">
        <h3 className="font-semibold">{t.coach.title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted">{t.coach.intro}</p>
        <button
          data-tour-act="coach"
          onClick={explain}
          disabled={busy || !aiConfigured}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-inverse px-5 py-2.5 text-sm font-semibold text-on-inverse transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50"
        >
          {busy && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
          {busy ? t.coach.thinking : ai ? t.coach.again : t.coach.explain}
        </button>
        {!aiConfigured && <p className="mt-3 text-sm text-muted">{t.coach.off}</p>}
        {error && (
          <p data-tour-result="error" className="mt-3 text-sm text-warn" role="alert">
            {error} {t.coach.stillApply}
          </p>
        )}
        {ai && (
          <div data-tour-result className="rise mt-5 border-t border-line pt-4">
            <p className="leading-relaxed">{ai.summary}</p>
            {ai.steps.length > 0 && (
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
                {ai.steps.map((s) => (
                  <li key={s.title}>
                    <span className="font-medium">{s.title}.</span> <span className="text-ink/75">{s.why}</span>
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-3 text-xs text-muted">{t.coach.footer(ai.model)}</p>
          </div>
        )}
      </div>
    </div>
  );
}
