"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { api } from "@/lib/api";

export interface ShareItem {
  id: string;
  lenderName: string;
  reportVersion: number;
  expiresAt: string;
  revokedAt: string | null;
  /** Computed on the server at request time. */
  active: boolean;
}

const fmt = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

export function SharePanel({ reportId, lenders, shares }: { reportId: string; lenders: { id: string; name: string }[]; shares: ShareItem[] }) {
  const router = useRouter();
  const [lenderId, setLenderId] = useState(lenders[0]?.id ?? "");
  const [days, setDays] = useState(7);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  async function create() {
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const r = await api<{ url: string }>("/api/shares", { method: "POST", json: { reportId, lenderId, days } });
      setLink(r.url);
      startTransition(() => router.refresh());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    try {
      await api(`/api/shares/${id}`, { method: "DELETE" });
      startTransition(() => router.refresh());
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-line bg-white p-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="mb-1 block font-medium">Lender</span>
            <select value={lenderId} onChange={(e) => setLenderId(e.target.value)} className="rounded-lg border border-line bg-white px-3 py-2">
              {lenders.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Link expires after</span>
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="rounded-lg border border-line bg-white px-3 py-2">
              <option value={1}>1 day</option>
              <option value={7}>7 days</option>
              <option value={30}>30 days</option>
            </select>
          </label>
          <button onClick={create} disabled={busy || !lenderId} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink/90 disabled:opacity-50">
            {busy ? "Creating..." : "Create share link"}
          </button>
        </div>
        <p className="mt-3 text-xs text-muted">
          The lender sees this report version only: the figures, the explanations and any open disputes. Not your documents, transactions or names. You can revoke the link at any time.
        </p>
        {link && (
          <div className="mt-4 rounded-lg bg-mint/60 p-3">
            <p className="text-xs font-semibold text-trail-dark">Link created. It is shown only once; copy it now.</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded bg-white px-2 py-1 text-xs">{link}</code>
              <button
                onClick={() => {
                  void navigator.clipboard.writeText(link);
                  setCopied(true);
                }}
                className="rounded-lg border border-line bg-white px-3 py-1 text-xs font-medium"
              >
                {copied ? "Copied" : "Copy"}
              </button>
              <a href={link} target="_blank" rel="noreferrer" className="rounded-lg bg-ink px-3 py-1 text-xs font-semibold text-white">
                Open as the lender
              </a>
            </div>
          </div>
        )}
        {error && <p className="mt-3 text-sm text-warn">{error}</p>}
      </div>

      {shares.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line bg-white text-sm">
          {shares.map((s) => {
            const active = s.active;
            return (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div>
                  <p className="font-medium">{s.lenderName}</p>
                  <p className="text-xs text-muted">
                    Report v{s.reportVersion} ·{" "}
                    {s.revokedAt ? `revoked ${fmt(s.revokedAt)}` : active ? `expires ${fmt(s.expiresAt)}` : `expired ${fmt(s.expiresAt)}`}
                  </p>
                </div>
                {active && (
                  <button onClick={() => revoke(s.id)} className="text-xs font-medium text-warn hover:underline">
                    Revoke
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
