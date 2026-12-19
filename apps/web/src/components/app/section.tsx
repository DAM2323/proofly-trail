export function Section({
  id,
  tour,
  title,
  intro,
  children,
  printable = false,
}: {
  id: string;
  tour?: string;
  title: string;
  intro?: string;
  children: React.ReactNode;
  printable?: boolean;
}) {
  return (
    <section id={id} data-tour={tour} className={`scroll-mt-24 ${printable ? "" : "print:hidden"}`}>
      <h2 data-reveal="left" className="text-2xl font-bold tracking-[-0.025em]">
        {title}
      </h2>
      {intro ? <p className="mb-5 mt-1.5 max-w-[68ch] text-sm leading-relaxed text-muted">{intro}</p> : <div className="mb-5" />}
      <div data-reveal style={{ "--d": "120ms" } as React.CSSProperties}>
        {children}
      </div>
    </section>
  );
}
