/** A page's title, with a line of context above it. */
export default function PageHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="pb-1">
      {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
    </div>
  );
}
