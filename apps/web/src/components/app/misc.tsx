"use client";

import { useT } from "@/i18n/client";

export function PrintButton() {
  const t = useT();
  return (
    <button
      onClick={() => window.print()}
      className="inline-flex min-h-12 items-center justify-center rounded border-[1.5px] border-ink/60 bg-surface px-4 py-2.5 text-sm font-medium transition-colors hover:border-ink print:hidden"
    >
      {t.app.print}
    </button>
  );
}
