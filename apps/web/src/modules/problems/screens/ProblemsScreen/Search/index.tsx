import { useEffect, useState } from "react";
import type { ProblemSearchResponse } from "@snowball/shared";
import { useApiQuery } from "@/modules/auth/SessionProvider";
import QueryStatus from "@/modules/common/QueryStatus";
import ProblemRow from "../ProblemRow";

export default function Search({ text, select }: { text: string; select: (id: number) => void }) {
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(text), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const query = useApiQuery<ProblemSearchResponse>("problems/search?q=" + encodeURIComponent(term), !!term && term === text);
  if (term !== text) return <p className="text-sm text-muted" role="status">Searching…</p>;
  if (query.isError || !query.data) return <QueryStatus failed={query.isError} retry={query.refetch} />;
  if (!query.data.problems.length) return <p className="panel text-sm text-muted">No matching problems</p>;
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
      {query.data.problems.map(item => <ProblemRow key={item.id} problem={item} select={select} />)}
    </ul>
  );
}
