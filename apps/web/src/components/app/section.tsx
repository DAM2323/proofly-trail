export function Section({ id, title, intro, children, printable = false }: { id: string; title: string; intro?: string; children: React.ReactNode; printable?: boolean }) {
  return (
    <section id={id} className={`scroll-mt-20 ${printable ? "" : "print:hidden"}`}>
      <h2 className="text-xl font-bold tracking-tight">{title}</h2>
      {intro && <p className="mb-4 mt-1 max-w-3xl text-sm text-muted">{intro}</p>}
      {!intro && <div className="mb-4" />}
      {children}
    </section>
  );
}
