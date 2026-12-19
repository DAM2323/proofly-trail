import { Disclaimer } from "./disclaimer";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto max-w-5xl px-6 py-6">
        <Disclaimer />
        <p className="mt-2 text-xs text-muted">All demo data is synthetic and labelled as such. No real personal data is used.</p>
      </div>
    </footer>
  );
}
