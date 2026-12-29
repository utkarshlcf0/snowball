import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { Difficulty, TopicProblemsResponse, TopicsResponse } from "@snowball/shared";
import { useApiQuery } from "@/modules/auth/SessionProvider";
import { difficulties } from "@/modules/common/difficulties";
import Bar from "@/modules/common/Bar";
import QueryStatus from "@/modules/common/QueryStatus";
import { filterProblems, matchingCount, statusFilters, type StatusFilter } from "../filters";
import ProblemRow from "../ProblemRow";

type Select = (id: number) => void;
const levels = Object.keys(difficulties) as Difficulty[];

function Rows({ topicId, status, select }: { topicId: number; status: StatusFilter; select: Select }) {
  const query = useApiQuery<TopicProblemsResponse>("topics/" + topicId + "/problems", true, 5 * 60_000);
  const [level, setLevel] = useState<Difficulty | "All">("All");
  const [limit, setLimit] = useState(10);
  if (!query.data || query.isError) return <QueryStatus failed={query.isError} retry={query.refetch} />;
  const matches = filterProblems(query.data.problems, status).filter(item => level === "All" || item.difficulty === level);
  const remaining = matches.length - limit;
  return (
    <div className="border-t border-line">
      <div role="group" aria-label="Difficulty" className="flex flex-wrap gap-1 bg-black/15 px-2 py-3 sm:px-5">
        {(["All", ...levels] as const).map(value => (
          <button key={value} aria-pressed={level === value}
            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:text-ink aria-pressed:bg-track aria-pressed:text-ink"
            onClick={() => { setLevel(value); setLimit(10); }}>
            {value === "All" ? "All" : difficulties[value].name}
          </button>
        ))}
      </div>
      <ul className="divide-y divide-line">
        {matches.slice(0, limit).map(problem => <ProblemRow key={problem.id} problem={problem} select={select} />)}
      </ul>
      {!matches.length && <p className="p-5 text-sm text-muted">No problems match these filters.</p>}
      {remaining > 0 && (
        <button className="w-full border-t border-line py-4 text-sm font-medium text-highlight hover:underline focus-visible:-outline-offset-4"
          onClick={() => setLimit(limit + 10)}>Show {Math.min(remaining, 10)} more</button>
      )}
    </div>
  );
}

function TopicBody({ active, children }: { active: boolean; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useLayoutEffect(() => {
    const container = panel.current!;
    const body = content.current!;
    if (!active) {
      container.style.height = "0px";
      if (!container.getAnimations().length) setMounted(false);
      return;
    }

    setMounted(true);
    // The loading indicator and the fetched rows have different heights.
    function measure() {
      container.style.height = body.offsetHeight + "px";
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    return () => observer.disconnect();
  }, [active]);

  return (
    <div ref={panel} inert={!active} className="h-0 overflow-clip motion-safe:transition-[height] motion-safe:duration-200 ease-out"
      onTransitionEnd={event => {
        if (!active && event.target === event.currentTarget) setMounted(false);
      }}>
      <div ref={content}>{(active || mounted) && children}</div>
    </div>
  );
}

export default function TopicList({ select }: { select: Select }) {
  const query = useApiQuery<TopicsResponse>("topics");
  const [status, setStatus] = useState<StatusFilter>("All");
  const [open, setOpen] = useState<number>();
  const expanded = useRef<HTMLDivElement>(null);
  const anchor = useRef<ResizeObserver | null>(null);
  useLayoutEffect(() => () => anchor.current?.disconnect(), []);

  function toggle(id: number, button: HTMLButtonElement) {
    anchor.current?.disconnect();
    if (open === id) {
      setOpen(undefined);
      return;
    }
    const previous = expanded.current;
    // A closing topic above the new one can pull its header behind the sticky toolbar.
    if (previous && previous.getBoundingClientRect().top < button.getBoundingClientRect().top) {
      const observer = new ResizeObserver(() => {
        button.scrollIntoView({ block: "nearest", behavior: "instant" });
        if (!previous.offsetHeight) observer.disconnect();
      });
      observer.observe(previous);
      anchor.current = observer;
    }
    setOpen(id);
  }

  const topics = query.data?.topics.filter(topic => status === "All" || matchingCount(topic, status) > 0);
  return (
    <>
      <div role="group" aria-label="Status" className="flex flex-wrap gap-1 sm:gap-2">
        {statusFilters.map(value => (
          <button className="chip" key={value} aria-pressed={status === value} onClick={() => setStatus(value)}>{value}</button>
        ))}
      </div>
      {(!topics || query.isError) && <QueryStatus failed={query.isError} retry={query.refetch} />}
      {topics?.length === 0 && <p className="panel text-sm text-muted">
        {status === "Starred" ? "No starred problems yet. Use the star beside a problem to save it here." : "No matching problems."}
      </p>}
      <div className="space-y-3 [&_button]:scroll-mt-36 sm:[&_button]:scroll-mt-20">
        {topics?.map(topic => {
          const active = open === topic.id;
          return (
            <section key={topic.id}
              className="overflow-hidden rounded-2xl border border-line bg-surface">
              <h2>
                <button className="flex w-full items-center gap-3 px-4 py-5 text-left hover:bg-white/[0.025] focus-visible:-outline-offset-4 sm:gap-6 sm:px-5"
                  aria-expanded={active} onClick={event => toggle(topic.id, event.currentTarget)}>
                  <span className="flex-1 text-sm font-semibold sm:text-base">{topic.name}</span>
                  <span className="w-20 shrink-0 text-right text-sm text-muted">{topic.solved} / {topic.total}</span>
                  <div className="hidden w-1/5 sm:block"><Bar solved={topic.solved} total={topic.total} /></div>
                  <ChevronDown size={18} className={"shrink-0 text-muted motion-safe:transition-transform motion-safe:duration-200 ease-out " + (active ? "rotate-180" : "")} />
                </button>
              </h2>
              <div ref={active ? expanded : undefined}>
                <TopicBody active={active}>
                  <Rows topicId={topic.id} status={status} select={select} />
                </TopicBody>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
