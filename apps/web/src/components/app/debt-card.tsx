"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useT } from "@/i18n/client";
import { api } from "@/lib/api";

/** Asks the one thing documents cannot show: loans the person already pays. */
export function DebtCard({ declared, currency }: { declared: number | null; currency: string }) {
  const t = useT();
  const router = useRouter();
  const [value, setValue] = useState(declared ? String(declared) : "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [, startTransition] = useTransition();

  async function save(amount: number) {
    setBusy(true);
    setMessage(null);
    try {
      await api("/api/debt", { method: "POST", json: { amount } });
      setMessage({ ok: true, text: t.debt.saved });
      startTransition(() => router.refresh());
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const none = declared === 0;
  return (
    <section data-tour="debt" className="rounded border border-line bg-surface p-5 sm:p-6 print:hidden">
      <h2 className="text-lg font-semibold tracking-[-0.01em]">{t.debt.title}</h2>
      <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-4">
        <button
          onClick={() => {
            setValue("");
            void save(0);
          }}
          disabled={busy}
          aria-pressed={none}
          data-tour-act="no-debt"
          className={`min-h-12 rounded border-[1.5px] px-4 text-sm font-semibold disabled:opacity-60 ${none ? "border-trail bg-mint text-trail-dark" : "border-ink/60 hover:border-ink"}`}
        >
          {t.debt.none}
        </button>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (value !== "") void save(Number(value));
          }}
        >
          <label className="text-sm">
            <span className="mb-1 block font-medium">
              {t.debt.amount} ({currency})
            </span>
            <input
              type="number"
              min="0"
              max="1000000"
              step="0.01"
              inputMode="decimal"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="tabular min-h-12 w-36 rounded border-[1.5px] border-ink/60 bg-surface px-3"
            />
          </label>
          <button disabled={busy || value === ""} className="min-h-12 rounded bg-inverse px-4 text-sm font-semibold text-on-inverse disabled:opacity-50">
            {t.debt.save}
          </button>
        </form>
      </div>
      <p className="mt-3 max-w-[60ch] text-sm text-muted">{t.debt.note}</p>
      {message && (
        <p role="status" data-tour-result={message.ok ? "ok" : "error"} className={`mt-2 text-sm font-medium ${message.ok ? "text-trail-dark" : "text-warn"}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}
