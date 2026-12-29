export default function Bar({ solved, total, color = "var(--color-accent)" }: {
  solved: number;
  total: number;
  color?: string;
}) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-track">
      <div className="h-full rounded-full" style={{ width: (total ? solved / total * 100 : 0) + "%", background: color }} />
    </div>
  );
}
