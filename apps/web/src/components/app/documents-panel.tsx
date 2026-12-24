"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { useT } from "@/i18n/client";
import { api } from "@/lib/api";

export interface DocItem {
  id: string;
  kind: string;
  title: string;
  status: string;
  isSynthetic: boolean;
  errorMessage: string | null;
  transactionCount: number;
  billCount: number;
}

const SAMPLES = [
  {
    file: "/samples/synthetic-electricity-history-2026.png",
    kind: "utility_bill",
    key: "electricity",
  },
  {
    file: "/samples/synthetic-phone-history-2026.png",
    kind: "utility_bill",
    key: "phone",
  },
] as const;

export function DocumentsPanel({ docs, aiConfigured, maxDocs }: { docs: DocItem[]; aiConfigured: boolean; maxDocs: number }) {
  const t = useT();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState("wallet_statement");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const [, startTransition] = useTransition();

  async function upload(file: File, k: string, label: string) {
    setBusy(t.documents.reading(label));
    setMessage(null);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("kind", k);
      const r = await api<{ warnings: string[] }>("/api/documents", {
        method: "POST",
        body: form,
      });
      setMessage({
        tone: "ok",
        text: r.warnings.length ? t.documents.addedNotes(r.warnings.join(" ")) : t.documents.added,
      });
      startTransition(() => router.refresh());
    } catch (e) {
      setMessage({ tone: "error", text: (e as Error).message });
      startTransition(() => router.refresh());
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function uploadSample(s: (typeof SAMPLES)[number]) {
    const blob = await (await fetch(s.file)).blob();
    await upload(new File([blob], s.file.split("/").pop()!, { type: "image/png" }), s.kind, t.documents.samples[s.key]);
  }

  async function remove(d: DocItem) {
    if (!confirm(t.documents.confirmRemove(d.title))) return;
    setBusy(t.documents.removing);
    try {
      await api(`/api/documents/${d.id}`, { method: "DELETE" });
      startTransition(() => router.refresh());
    } catch (e) {
      setMessage({ tone: "error", text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  const full = docs.length >= maxDocs;

  return (
    <div className="space-y-5">
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {docs.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-sm">
            <div>
              <p className="font-medium">
                {d.title}
                {d.isSynthetic && <span className="ml-2 rounded-full bg-warn-bg px-2 py-0.5 text-[11px] font-medium text-warn">{t.common.syntheticShort}</span>}
              </p>
              <p className="text-xs text-muted">
                {t.kinds[d.kind] ?? d.kind}:{" "}
                {d.status === "failed" ? (
                  <span className="text-warn">
                    {t.documents.notUsed} {d.errorMessage}
                  </span>
                ) : (
                  t.documents.counts(d.transactionCount, d.billCount)
                )}
              </p>
            </div>
            <button
              onClick={() => remove(d)}
              disabled={!!busy}
              className="rounded-full px-3 py-1 text-xs font-medium text-muted transition-colors hover:bg-raised hover:text-ink disabled:opacity-50"
            >
              {t.documents.remove}
            </button>
          </li>
        ))}
        {docs.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted">{t.documents.none}</li>}
      </ul>

      <div className="rounded-2xl border-2 border-dashed border-line bg-surface p-5 sm:p-6">
        <h3 className="font-semibold">{t.documents.add}</h3>
        {!aiConfigured ? (
          <p className="mt-2 text-sm text-muted">{t.documents.aiOff}</p>
        ) : full ? (
          <p className="mt-2 text-sm text-muted">{t.documents.full(maxDocs)}</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted">{t.documents.help}</p>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <label className="text-sm">
                <span className="mb-1 block font-medium">{t.documents.type}</span>
                <select value={kind} onChange={(e) => setKind(e.target.value)} className="min-h-12 rounded border-[1.5px] border-ink/60 bg-surface px-3 py-2.5">
                  {Object.entries(t.kinds).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <input
                ref={fileRef}
                type="file"
                aria-label={t.documents.choose}
                accept="application/pdf,image/png,image/jpeg,image/webp"
                disabled={!!busy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void upload(f, kind, f.name);
                }}
                className="text-sm file:mr-3 file:cursor-pointer file:min-h-12 file:rounded file:border-0 file:bg-inverse file:px-4 file:py-3 file:text-sm file:font-semibold file:text-on-inverse"
              />
            </div>
            <div className="mt-4 border-t border-line pt-4">
              <p className="text-sm font-medium">{t.documents.samplesTitle}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {SAMPLES.map((s) => (
                  <button
                    key={s.file}
                    data-tour-act={`sample-${s.key}`}
                    onClick={() => void uploadSample(s)}
                    disabled={!!busy}
                    className="rounded-full border border-line px-3.5 py-1.5 text-sm transition-colors hover:border-ink disabled:opacity-50"
                  >
                    {t.documents.samples[s.key]}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        {busy && (
          <p className="mt-4 flex items-center gap-2 text-sm" role="status">
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-ink border-t-transparent" /> {busy}
          </p>
        )}
        {message && (
          <p data-tour-result={message.tone === "ok" ? "" : "error"} className={`mt-4 text-sm ${message.tone === "ok" ? "text-trail-dark" : "text-warn"}`}>
            {message.text}
          </p>
        )}
      </div>
    </div>
  );
}
