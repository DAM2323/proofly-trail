"use client";

import type { Suggestion } from "@proofly/engine";
import { useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/format";

interface AiResult {
  summary: string;
  steps: { title: string; why: string }[];
  provider: string;
  model: string;
}

export function CoachPanel({ suggestions, currency, aiConfigured }: { suggestions: Suggestion[]; currency: string; aiConfigured: boolean }) {
  const [ai, setAi] = useState<AiResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function explain() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ ai: AiResult | null; aiError: string | null }>("/api/coach", { method: "POST" });
      if (r.ai) setAi(r.ai);
      else setError(r.aiError ?? "The AI explainer is unavailable right now.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {suggestions.length === 0 ? (
        <p className="rounded-xl border border-line bg-white p-5 text-sm text-ink/75">
          Nothing to fix: every rule is already at its best for the data you provided. Keep paying on time and add new months as they come.
        </p>
      ) : (
        <ul className="space-y-3">
          {suggestions.map((s) => (
            <li key={s.id} className="rounded-xl border border-line bg-white p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-semibold">{s.title}</h3>
                {s.quotaIf !== null && s.quotaIf > s.quotaNow && (
                  <span className="tabular rounded-full bg-mint px-2.5 py-0.5 text-xs font-semibold text-trail-dark">
                    {money(s.quotaNow, currency)} → {money(s.quotaIf, currency)} a month
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm leading-relaxed text-ink/75">{s.detail}</p>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">These suggestions and their numbers come from re-running the same rules on a what-if copy of your data. No AI is involved in them.</p>

      <div className="rounded-xl border border-line bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold">Explain it in plain words</h3>
            <p className="text-sm text-muted">An AI explainer turns the figures above into a short note for you. It may only use numbers from your report.</p>
          </div>
          <button
            onClick={explain}
            disabled={busy || !aiConfigured}
            className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink/90 disabled:opacity-50"
          >
            {busy ? "Thinking..." : ai ? "Explain again" : "Explain my report"}
          </button>
        </div>
        {!aiConfigured && <p className="mt-3 text-sm text-muted">AI is not configured on this deployment yet.</p>}
        {error && <p className="mt-3 text-sm text-warn">{error} The suggestions above still apply.</p>}
        {ai && (
          <div className="mt-4 border-t border-line pt-4">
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
            <p className="mt-3 text-xs text-muted">
              Written by AI ({ai.model}), checked so that every number matches your report. Not financial advice.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
