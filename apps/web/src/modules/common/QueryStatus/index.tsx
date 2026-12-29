type Props = { failed: boolean; retry: () => void };

export default function QueryStatus({ failed, retry }: Props) {
  if (failed) {
    return (
      <p role="alert" className="py-5 text-center text-sm text-subtle">
        Couldn’t load data. <button className="ml-2 text-highlight hover:underline" onClick={retry}>Retry</button>
      </p>
    );
  }
  return (
    <div role="status" className="grid place-items-center py-12">
      <span className="sr-only">Loading</span>
      <svg viewBox="0 0 256 176" aria-hidden="true" className="w-16 fill-none stroke-accent">
        <path d="M196 42 C252 42 252 134 197 134 C144 134 112 42 59 42 C4 42 4 134 60 134 C112 134 144 42 196 42"
          strokeWidth="24" strokeLinecap="round" pathLength="100" className="motion-safe:animate-[trace_1.3s_linear_infinite] motion-safe:[stroke-dasharray:65_35]" />
      </svg>
    </div>
  );
}
