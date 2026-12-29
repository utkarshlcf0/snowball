import { CalendarDays, Flame, Trophy } from "lucide-react";
import type { DashboardResponse, Difficulty } from "@snowball/shared";
import { difficulties } from "@/modules/common/difficulties";

import Bar from "@/modules/common/Bar";

export default function Overview({ progress, today, streak }: Pick<DashboardResponse, "progress" | "today" | "streak">) {
  const percent = progress.total ? progress.solved / progress.total * 100 : 0;
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <section className="panel col-span-2">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="heading">Problems solved</h2>
          <span className="text-sm text-muted"><b className="text-lg text-ink">{progress.solved}</b> / {progress.total}</span>
        </div>
        <div className="flex items-center gap-5 xl:gap-9">
          <div className="relative grid w-1/3 max-w-28 shrink-0 place-items-center">
            <svg aria-hidden="true" viewBox="0 0 112 112" className="w-full -rotate-90 fill-none stroke-8">
              <circle cx="56" cy="56" r="51" className="stroke-track" />
              {percent > 0 && <circle cx="56" cy="56" r="51" pathLength="100" strokeDasharray={percent + " 100"} strokeLinecap="round" className="stroke-accent" />}
            </svg>
            <span className="absolute text-xl font-semibold sm:text-2xl">{Math.round(percent)}%</span>
          </div>
          <div className="flex-1 space-y-2.5">
            {(Object.keys(difficulties) as Difficulty[]).map(level => {
              const { name, color } = difficulties[level];
              const counts = progress.difficulty[level];
              return (
                <div key={level}>
                  <div className="mb-1 flex justify-between gap-1 text-xs text-subtle sm:text-sm">
                    <span style={{ color }}>{name}</span>{counts.solved} / {counts.total}
                  </div>
                  <Bar {...counts} color={color} />
                </div>
              );
            })}
          </div>
        </div>
      </section>
      <section className="panel flex flex-col justify-between gap-5 max-sm:p-4">
        <h2 className="heading flex items-center gap-2"><CalendarDays size={19} className="text-accent" />Today</h2>
        <div>
          <p className="text-sm text-subtle"><strong className="mr-1 text-3xl font-semibold text-ink xl:text-4xl">{today.solved}</strong> solved</p>
          <p className="mt-2 text-xs text-muted sm:text-sm">{today.revisions} revised</p>
        </div>
      </section>
      <section className="panel flex flex-col justify-between gap-5 max-sm:p-4">
        <h2 className="heading flex items-center gap-2"><Flame size={20} className="text-accent" />Streak</h2>
        <div>
          <p className="text-sm text-subtle"><strong className="mr-1 text-3xl font-semibold text-ink xl:text-4xl">{streak.current}</strong> {streak.current === 1 ? "day" : "days"}</p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted sm:text-sm"><Trophy className="max-[360px]:hidden" size={14} />Best · {streak.best} {streak.best === 1 ? "day" : "days"}</p>
        </div>
      </section>
    </div>
  );
}
