"use client";

import { useFormStatus } from "react-dom";

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className="rounded-lg bg-ink px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-ink/90 disabled:opacity-70"
    >
      {pending ? "Preparing your sandbox..." : label}
    </button>
  );
}

/** Plain form POST, so it also works before JavaScript loads. */
export function StartDemoButton({ label = "Try the demo, no account needed" }: { label?: string }) {
  return (
    <form action="/api/demo" method="post">
      <Submit label={label} />
    </form>
  );
}
