import { ChevronRight, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import type { DashboardResponse } from "@snowball/shared";
import { useApiQuery } from "@/modules/auth/SessionProvider";
import { formatDate, localDay } from "@/modules/common/dates";
import { difficulties } from "@/modules/common/difficulties";
import QueryStatus from "@/modules/common/QueryStatus";
import ActivityDialog from "./components/ActivityDialog";
import Heatmap from "./components/Heatmap";
import Bar from "@/modules/common/Bar";
import Overview from "./components/Overview";
import ProblemPanel from "@/modules/problems/components/ProblemPanel";

export default function HomeScreen() {
  const { data, isFetching, isError, refetch } = useApiQuery<DashboardResponse>("dashboard");
  const [date, setDate] = useState("");
  const [problemId, setProblemId] = useState<number | null>(null);
  const today = localDay();

  useEffect(() => {
    // Refresh even when the tab stays open across midnight in Kolkata.
    const midnight = Date.parse(today + "T00:00:00+05:30") + 86400000;
    const timer = setTimeout(() => refetch(), midnight - Date.now() + 100);
    return () => clearTimeout(timer);
  }, [today, refetch]);

  return (
    <>
      <main className="mx-auto min-w-0 max-w-[1320px] flex-1 space-y-5 px-4 py-6 tabular-nums sm:px-7 lg:py-9 xl:px-10">
        <header className="flex items-center justify-between gap-3 pb-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Dashboard</h1>
          <div className="flex items-center gap-2 text-sm text-muted">
            <span className="hidden sm:block">{formatDate(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
            <button className="icon-button border border-line" aria-label="Refresh dashboard" disabled={isFetching} onClick={() => refetch()}>
              <RefreshCw size={16} className={isFetching ? "motion-safe:animate-spin" : ""} />
            </button>
          </div>
        </header>
        {(isError || !data) && <QueryStatus failed={isError} retry={refetch} />}
        {data && (
          <>
            <Overview progress={data.progress} today={data.today} streak={data.streak} />
            <Heatmap key={today} heatmap={data.heatmap} today={today} open={setDate} />
            <div className="grid items-start gap-5 md:grid-cols-2">
              <section className="panel">
                <h2 className="heading mb-2">Recent attempts</h2>
                {!data.recentAttempts.length && <p className="mt-4 text-sm text-muted">Your first logged problem will appear here.</p>}
                <ul className="-mx-2 divide-y divide-line">
                  {data.recentAttempts.map(item => {
                    const { name, color } = difficulties[item.difficulty];
                    return (
                      <li key={item.id}>
                        <button className="list-row" onClick={() => setProblemId(item.problemId)}>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{item.title}</span>
                            <span className="mt-1 block text-xs text-muted">
                              <span style={{ color }}>{name}</span> · {item.attemptNumber === 1 ? "Solved" : "Revised"}
                            </span>
                          </span>
                          <span className="text-xs text-muted">{formatDate(item.attemptedAt, { day: "numeric", month: "short" })}</span>
                          <ChevronRight size={15} className="text-muted" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
              <section className="panel">
                <h2 className="heading mb-5">Topic progress</h2>
                {!data.topics.length && <p className="text-sm text-muted">No topics available</p>}
                <ul className="space-y-5">
                  {data.topics.map(topic => (
                    <li key={topic.id}>
                      <div className="mb-2 flex items-center justify-between gap-3 text-sm text-subtle">
                        {topic.name}<span className="shrink-0 text-xs text-muted">{topic.solved} / {topic.total}</span>
                      </div>
                      <Bar {...topic} />
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </>
        )}
      </main>
      {date && <ActivityDialog date={date} close={() => setDate("")} select={setProblemId} />}
      {problemId !== null && <ProblemPanel id={problemId} close={() => setProblemId(null)} />}
    </>
  );
}
