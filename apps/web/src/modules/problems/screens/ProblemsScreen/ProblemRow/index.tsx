import { Circle, CircleCheck, Plus, RefreshCw } from "lucide-react";
import type { Difficulty } from "@snowball/shared";
import { difficulties } from "@/modules/common/difficulties";
import { useLogAttempt } from "../../../components/LogAttempt";
import StarButton from "../../../components/StarButton";

type Row = {
  id: number;
  title: string;
  difficulty: Difficulty;
  attemptCount: number;
  starred?: boolean;
  topicName?: string;
};

export default function ProblemRow({ problem, select }: { problem: Row; select: (id: number) => void }) {
  const log = useLogAttempt();
  const solved = problem.attemptCount > 0;
  const { name, color } = difficulties[problem.difficulty];
  const action = solved ? "Log revision" : "Log solve";
  return (
    <li className="flex items-center gap-1 px-2 transition-colors hover:bg-white/[0.025] sm:gap-4 sm:px-5">
      <button className="flex min-w-0 flex-1 items-center gap-3 py-4 text-left text-sm hover:text-highlight"
        onClick={() => select(problem.id)}>
        {solved ? <CircleCheck size={17} className="shrink-0 text-emerald-400" aria-label="Solved" /> :
          <Circle size={17} className="shrink-0 text-neutral-600" aria-label="Unsolved" />}
        <span className="min-w-0 flex-1 wrap-anywhere">
          <span className="font-medium">{problem.title}</span>
          {problem.topicName && <span className="mt-1 block text-xs text-muted">{problem.topicName}</span>}
          <span style={{ color }} className="mt-1 block text-xs sm:hidden">{name}</span>
        </span>
        <span className="hidden w-16 text-xs sm:block" style={{ color }}>{name}</span>
        <span className="hidden w-24 text-xs text-muted md:block">
          {problem.attemptCount === 0 ? "Unsolved" : problem.attemptCount === 1 ? "Solved" : (problem.attemptCount - 1) + (problem.attemptCount === 2 ? " revision" : " revisions")}
        </span>
      </button>
      {problem.starred !== undefined && <StarButton id={problem.id} title={problem.title} starred={problem.starred} />}
      <button onClick={() => log(problem)} aria-label={action + " for " + problem.title}
        className="flex min-h-9 min-w-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-track p-2 text-xs font-medium text-subtle hover:border-accent/60 hover:text-highlight sm:w-30">
        {solved ? <RefreshCw size={14} /> : <Plus size={15} />}
        <span className="hidden sm:inline">{action}</span>
      </button>
    </li>
  );
}
