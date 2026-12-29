import { ExternalLink, Plus } from "lucide-react";
import StarButton from "../StarButton";
import { useLogAttempt } from "../LogAttempt";
import type { ProblemDetailResponse } from "@snowball/shared";
import { useApiQuery } from "@/modules/auth/SessionProvider";
import Dialog from "@/modules/common/Dialog";
import QueryStatus from "@/modules/common/QueryStatus";
import { formatDate } from "@/modules/common/dates";
import { difficulties } from "@/modules/common/difficulties";

const assistance = { NONE: "No assistance", HINT: "Hint", SOLUTION: "Saw solution" };
const hiccups = { NONE: "No hiccups", MINOR: "Minor hiccups", MAJOR: "Major hiccups" };

export default function ProblemPanel({ id, close }: { id: number; close: () => void }) {
  const log = useLogAttempt();
  const query = useApiQuery<ProblemDetailResponse>("problems/" + id);
  const { data } = query;
  return (
    <Dialog panel title={data?.title ?? "Problem history"} close={close}>
      {query.isError || !data ? <QueryStatus failed={query.isError} retry={query.refetch} /> : (
        <>
          <div className="mt-4 mb-3 flex flex-wrap items-center gap-3 text-sm">
            <span style={{ color: difficulties[data.difficulty].color }}>{difficulties[data.difficulty].name}</span>
            <span className="text-muted">{data.solved ? "Solved" : "Unsolved"} · {data.revisionCount} {data.revisionCount === 1 ? "revision" : "revisions"}</span>
            <StarButton {...data} />
          </div>
          {data.practiceUrl && /^https?:\/\//i.test(data.practiceUrl) && (
            <a href={data.practiceUrl} target="_blank" rel="noopener noreferrer"
              className="mb-4 inline-flex w-fit items-center gap-2 text-sm font-medium text-highlight hover:underline">
              Open practice link <ExternalLink size={15} />
            </a>
          )}
          <h3 className="my-4 font-semibold">Attempt history ({data.attemptCount})</h3>
          {!data.attempts.length && <p className="text-sm text-muted">No attempts yet</p>}
          {data.attempts.map(item => (
            <article key={item.id} className="space-y-2 border-t border-line py-4 text-sm">
              <p>{item.attemptNumber === 1 ? "Solved" : "Revised"} · {formatDate(item.attemptedAt, { dateStyle: "medium" })}</p>
              <p className="text-muted">{assistance[item.assistance]} · {hiccups[item.hiccups]}</p>
              {item.notes && <p className="whitespace-pre-wrap wrap-anywhere text-subtle">{item.notes}</p>}
            </article>
          ))}
          <footer className="sticky bottom-0 mt-auto border-t border-line bg-surface py-5">
            <button className="primary w-full" onClick={() => log(data)}>
              <Plus size={18} />{data.attemptCount ? "Log revision" : "Log solve"}
            </button>
          </footer>
        </>
      )}
    </Dialog>
  );
}
