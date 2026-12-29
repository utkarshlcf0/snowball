import { ChevronRight, CircleCheck, RefreshCw } from "lucide-react";
import { useState } from "react";
import type { DayActivityResponse, DayAttempt } from "@snowball/shared";
import { useApiQuery } from "@/modules/auth/SessionProvider";
import Dialog from "@/modules/common/Dialog";
import QueryStatus from "@/modules/common/QueryStatus";
import { formatDate } from "@/modules/common/dates";

type Props = { date: string; close: () => void; select: (id: number) => void };

function Attempts({ solved, items, select }: { solved: boolean; items: DayAttempt[]; select: Props["select"] }) {
  const [expanded, setExpanded] = useState(false);
  const compact = items.length > 4 && !expanded;
  return (
    <section className="mt-4 border-t border-track pt-4">
      <h3 className="mb-1 font-medium text-accent">{solved ? "Solved" : "Revised"} ({items.length})</h3>
      {!items.length && <p className="mt-3 text-sm text-muted">{solved ? "No problems solved" : "No problems revised"}</p>}
      {(compact ? items.slice(0, 3) : items).map(item => (
        <button key={item.id} className="list-row" onClick={() => select(item.problemId)}>
          {solved ? <CircleCheck className="shrink-0 text-emerald-400" size={15} /> : <RefreshCw className="shrink-0 text-accent" size={15} />}
          <span className="flex-1 wrap-anywhere">{item.title}</span><ChevronRight size={15} className="text-muted" />
        </button>
      ))}
      {items.length > 4 && (
        <button className="py-2 text-sm text-subtle hover:text-highlight" onClick={() => setExpanded(!expanded)}>
          {compact ? "+ " + (items.length - 3) + " more" : "Show less"}
        </button>
      )}
    </section>
  );
}

export default function ActivityDialog({ date, close, select }: Props) {
  const query = useApiQuery<DayActivityResponse>("dashboard/activity?date=" + date);
  const { data } = query;
  return (
    <Dialog title={formatDate(date, { dateStyle: "long" })} close={close}>
      <p className="mt-1 text-sm text-muted">{formatDate(date, { weekday: "long" })}</p>
      {query.isError || !data ? <QueryStatus failed={query.isError} retry={query.refetch} /> : (
        <>
          <div className="mt-4 grid grid-cols-2 text-sm text-subtle">
            <p><strong className="mb-2 block text-2xl text-accent">{data.solved.length}</strong>Problems solved</p>
            <p><strong className="mb-2 block text-2xl text-ink">{data.revisions.length}</strong>Revisions</p>
          </div>
          <Attempts solved items={data.solved} select={select} />
          <Attempts solved={false} items={data.revisions} select={select} />
        </>
      )}
    </Dialog>
  );
}
