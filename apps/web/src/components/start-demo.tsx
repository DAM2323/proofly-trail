"use client";

import { useFormStatus } from "react-dom";
import { useT } from "@/i18n/client";

function Submit({ label, pending: pendingLabel }: { label: string; pending: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className="group inline-flex items-center gap-2.5 rounded-full bg-inverse px-6 py-3.5 text-sm font-semibold text-on-inverse shadow-sm transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-70"
    >
      {pending ? (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
      ) : (
        <span className="h-2 w-2 rounded-full bg-trail transition-transform group-hover:scale-150" aria-hidden />
      )}
      {pending ? pendingLabel : label}
    </button>
  );
}

/** Plain form POST, so it also works before JavaScript loads. */
export function StartDemoButton() {
  const t = useT();
  return (
    <form action="/api/demo" method="post">
      <Submit label={t.cta.start} pending={t.cta.preparing} />
    </form>
  );
}
