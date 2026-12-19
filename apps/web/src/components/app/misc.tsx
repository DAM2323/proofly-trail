"use client";

import { useT } from "@/i18n/client";

export function PrintButton() {
  const t = useT();
  return (
    <button onClick={() => window.print()} className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium transition-colors hover:border-ink print:hidden">
      {t.app.print}
    </button>
  );
}
