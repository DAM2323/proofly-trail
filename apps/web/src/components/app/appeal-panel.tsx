"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { api } from "@/lib/api";
import { APPEALABLE_FIELDS } from "@/lib/fields";

export interface AppealItem {
  id: string;
  field: string;
  explanation: string;
  status: string;
  createdAt: string;
}

export function AppealPanel({ reportId, appeals }: { reportId: string; appeals: AppealItem[] }) {
  const router = useRouter();
  const [field, setField] = useState("payment_compliance");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/appeals", { method: "POST", json: { reportId, field, explanation: text } });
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
      <form onSubmit={submit} className="rounded-xl border border-line bg-white p-5">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Which figure is wrong?</span>
          <select value={field} onChange={(e) => setField(e.target.value)} className="rounded-lg border border-line bg-white px-3 py-2">
            {Object.entries(APPEALABLE_FIELDS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-4 block text-sm">
          <span className="mb-1 block font-medium">What is wrong, and what is the right value?</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="For example: the September rent was paid on the 4th, the receipt was misread."
            className="w-full rounded-lg border border-line px-3 py-2"
          />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button disabled={busy} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink/90 disabled:opacity-50">
            {busy ? "Sending..." : "File a dispute"}
          </button>
          {sent && <span className="text-sm text-trail-dark">Dispute filed. Lenders with a link to this report will see it.</span>}
          {error && <span className="text-sm text-warn">{error}</span>}
        </div>
      </form>
      {appeals.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line bg-white text-sm">
          {appeals.map((a) => (
            <li key={a.id} className="px-4 py-3">
              <p className="font-medium">
                {APPEALABLE_FIELDS[a.field] ?? a.field} <span className="ml-1 rounded bg-warn-bg px-1.5 py-0.5 text-[11px] text-warn">{a.status}</span>
              </p>
              <p className="mt-1 text-ink/75">{a.explanation}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
