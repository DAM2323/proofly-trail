"use client";

export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-medium hover:border-ink print:hidden">
      Download PDF
    </button>
  );
}
