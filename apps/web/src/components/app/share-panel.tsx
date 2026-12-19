"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { rememberShare } from "@/lib/demo-share";
import { useLocale, useT } from "@/i18n/client";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";

export interface ShareItem {
  id: string;
  lenderName: string;
  reportVersion: number;
  expiresAt: string;
  revokedAt: string | null;
  /** Computed on the server at request time. */
  active: boolean;
}

export function SharePanel({
  ownerId,
  reportId,
  lenders,
  shares,
}: {
  ownerId: string;
  reportId: string;
  lenders: { id: string; name: string }[];
  shares: ShareItem[];
}) {
  const t = useT();
  const locale = useLocale();
  const fmt = (iso: string) => dateTime(iso, locale);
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
      rememberShare(ownerId, r.url);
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
      <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="mb-1 block font-medium">{t.share.lender}</span>
            <select value={lenderId} onChange={(e) => setLenderId(e.target.value)} className="rounded-xl border border-line bg-surface px-3 py-2">
              {lenders.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">{t.share.expires}</span>
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="rounded-xl border border-line bg-surface px-3 py-2">
              {[1, 7, 30].map((d) => (
                <option key={d} value={d}>
                  {t.share.days(d)}
                </option>
              ))}
            </select>
          </label>
          <button
            data-tour-act="share"
            onClick={create}
            disabled={busy || !lenderId}
            className="rounded-full bg-inverse px-5 py-2.5 text-sm font-semibold text-on-inverse transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50"
          >
            {busy ? t.share.creating : t.share.create}
          </button>
        </div>
        <p className="mt-3 max-w-[72ch] text-xs leading-relaxed text-muted">{t.share.note}</p>
        {link && (
          <div className="rise mt-4 rounded-xl bg-mint p-4">
            <p className="text-xs font-semibold text-trail-dark">{t.share.created}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg bg-surface px-2.5 py-1.5 text-xs">{link}</code>
              <button
                onClick={() => {
                  void navigator.clipboard.writeText(link);
                  setCopied(true);
                }}
                className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium"
              >
                {copied ? t.share.copied : t.share.copy}
              </button>
              <a href={link} className="rounded-full bg-lender px-3 py-1.5 text-xs font-semibold text-white">
                {t.share.open}
              </a>
            </div>
          </div>
        )}
        {error && <p className="mt-3 text-sm text-warn">{error}</p>}
      </div>

      {shares.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface text-sm">
          {shares.map((s) => {
            const active = s.active;
            return (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
                <div>
                  <p className="font-medium">{s.lenderName}</p>
                  <p className="text-xs text-muted">
                    {t.share.version(s.reportVersion)},{" "}
                    {s.revokedAt ? t.share.revokedAt(fmt(s.revokedAt)) : active ? t.share.expiresAt(fmt(s.expiresAt)) : t.share.expiredAt(fmt(s.expiresAt))}
                  </p>
                </div>
                {active && (
                  <button onClick={() => revoke(s.id)} className="rounded-full px-3 py-1 text-xs font-medium text-warn transition-colors hover:bg-warn-bg">
                    {t.share.revoke}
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
