export function Disclaimer({ className = "" }: { className?: string }) {
  return (
    <p className={`text-xs leading-relaxed text-muted ${className}`}>
      Proofly Trail is not a lender and not a credit bureau. It does not report to bureaus or offer credit. The
      affordability estimate is computed by transparent rules from documents the user provides; it is not a regulated
      credit score.
    </p>
  );
}
