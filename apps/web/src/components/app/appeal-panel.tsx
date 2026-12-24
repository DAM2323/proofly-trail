"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { EXAMPLE_EVENT } from "@/components/tour";
import { useT } from "@/i18n/client";
import { api } from "@/lib/api";

export interface AppealItem {
  id: string;
  field: string;
  explanation: string;
  status: string;
  createdAt: string;
}

export function AppealPanel({ reportId, appeals }: { reportId: string; appeals: AppealItem[] }) {
  const t = useT();
  const router = useRouter();
  const [field, setField] = useState("payment_compliance");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  // The guided tour fills in its example dispute here before filing it.
  useEffect(() => {
    const fill = (e: Event) => {
      if ((e as CustomEvent).detail !== "appeal") return;
      setField("payment_compliance");
      setText(t.tour.examples.appeal);
    };
    window.addEventListener(EXAMPLE_EVENT, fill);
    return () => window.removeEventListener(EXAMPLE_EVENT, fill);
  }, [t]);
  const [, startTransition] = useTransition();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/appeals", {
        method: "POST",
        json: { reportId, field, explanation: text },
      });
      setText("");
      setSent(true);
      startTransition(() => router.refresh());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">{t.appeal.which}</span>
          <select
            value={field}
            onChange={(e) => setField(e.target.value)}
            className="min-h-12 w-full max-w-full rounded border-[1.5px] border-ink/60 bg-surface px-3 py-2.5 sm:w-auto"
          >
            {Object.entries(t.fields).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-4 block text-sm">
          <span className="mb-1 block font-medium">{t.appeal.what}</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder={t.appeal.placeholder}
            className="w-full min-h-12 rounded border-[1.5px] border-ink/60 bg-surface px-3 py-2.5"
          />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            data-tour-act="appeal"
            disabled={busy}
            className="rounded bg-inverse min-h-12 inline-flex items-center justify-center px-5 py-3 text-sm font-semibold text-on-inverse transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50"
          >
            {busy ? t.appeal.sending : t.appeal.file}
          </button>
          {sent && (
            <span data-tour-result className="text-sm text-trail-dark">
              {t.appeal.filed}
            </span>
          )}
          {error && (
            <span data-tour-result="error" className="text-sm text-warn">
              {error}
            </span>
          )}
        </div>
      </form>
      {appeals.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface text-sm">
          {appeals.map((a) => (
            <li key={a.id} className="px-5 py-3.5">
              <p className="font-medium">
                {t.fields[a.field] ?? a.field}{" "}
                <span className="ml-1 rounded-full bg-warn-bg px-2 py-0.5 text-[11px] text-warn">{t.appealStatus[a.status] ?? a.status}</span>
              </p>
              <p className="mt-1 text-ink/75">{a.explanation}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
