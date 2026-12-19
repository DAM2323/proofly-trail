"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { api } from "@/lib/api";
import { DOC_KIND_LABEL } from "@/lib/fields";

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
  { file: "/samples/synthetic-electricity-history-2026.png", kind: "utility_bill", label: "Electricity payment history" },
  { file: "/samples/synthetic-phone-history-2026.png", kind: "utility_bill", label: "Phone payment history" },
];

export function DocumentsPanel({ docs, aiConfigured, maxDocs }: { docs: DocItem[]; aiConfigured: boolean; maxDocs: number }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState("wallet_statement");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [, startTransition] = useTransition();

  async function upload(file: File, k: string, label: string) {
    setBusy(`Reading "${label}" with AI. This can take up to a minute.`);
    setMessage(null);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("kind", k);
      const r = await api<{ warnings: string[] }>("/api/documents", { method: "POST", body: form });
      setMessage({ tone: "ok", text: r.warnings.length ? `Added, with notes: ${r.warnings.join(" ")}` : "Added. Your report was recomputed." });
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
    await upload(new File([blob], s.file.split("/").pop()!, { type: "image/png" }), s.kind, s.label);
  }

  async function remove(d: DocItem) {
    if (!confirm(`Remove "${d.title}" and everything extracted from it?`)) return;
    setBusy("Removing...");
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
      <ul className="divide-y divide-line rounded-xl border border-line bg-white">
        {docs.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <div>
              <p className="font-medium">
                {d.title}
                {d.isSynthetic && <span className="ml-2 rounded bg-warn-bg px-1.5 py-0.5 text-[11px] font-medium text-warn">synthetic</span>}
              </p>
              <p className="text-xs text-muted">
                {DOC_KIND_LABEL[d.kind] ?? d.kind} ·{" "}
                {d.status === "failed" ? (
                  <span className="text-warn">Not used: {d.errorMessage}</span>
                ) : (
                  `${d.transactionCount} transaction(s), ${d.billCount} bill(s)`
                )}
              </p>
            </div>
            <button onClick={() => remove(d)} disabled={!!busy} className="text-xs font-medium text-muted hover:text-ink disabled:opacity-50">
              Remove
            </button>
          </li>
        ))}
        {docs.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">No documents yet.</li>}
      </ul>

      <div className="rounded-xl border border-dashed border-line bg-white p-5">
        <h3 className="font-semibold">Add a document</h3>
        {!aiConfigured ? (
          <p className="mt-2 text-sm text-muted">AI reading is not configured on this deployment yet, so new uploads are disabled. The report above uses the synthetic documents.</p>
        ) : full ? (
          <p className="mt-2 text-sm text-muted">You reached the limit of {maxDocs} documents. Remove one to add another.</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted">
              PDF or image, up to 8 MB. AI reads dates, amounts and categories; names are replaced by a one-way code and the file itself is not kept.
            </p>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <label className="text-sm">
                <span className="mb-1 block font-medium">Document type</span>
                <select value={kind} onChange={(e) => setKind(e.target.value)} className="rounded-lg border border-line bg-white px-3 py-2">
                  {Object.entries(DOC_KIND_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,image/png,image/jpeg,image/webp"
                disabled={!!busy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void upload(f, kind, f.name);
                }}
                className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-ink file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white"
              />
            </div>
            <div className="mt-4 border-t border-line pt-4">
              <p className="text-sm font-medium">No document at hand? Try a synthetic sample:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {SAMPLES.map((s) => (
                  <button
                    key={s.file}
                    onClick={() => void uploadSample(s)}
                    disabled={!!busy}
                    className="rounded-lg border border-line px-3 py-1.5 text-sm hover:border-trail disabled:opacity-50"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        {busy && (
          <p className="mt-4 flex items-center gap-2 text-sm text-trail-dark" role="status">
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-trail border-t-transparent" /> {busy}
          </p>
        )}
        {message && <p className={`mt-4 text-sm ${message.tone === "ok" ? "text-trail-dark" : "text-warn"}`}>{message.text}</p>}
      </div>
    </div>
  );
}
