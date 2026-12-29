import type { TopicProblemsResponse, TopicsResponse } from "@snowball/shared";

export const statusFilters = ["All", "Unsolved", "Solved", "Starred"] as const;
export type StatusFilter = typeof statusFilters[number];

export function matchingCount(topic: TopicsResponse["topics"][number], status: StatusFilter) {
  switch (status) {
    case "All": return topic.total;
    case "Unsolved": return topic.total - topic.solved;
    case "Solved": return topic.solved;
    case "Starred": return topic.starred;
  }
}

export function filterProblems(problems: TopicProblemsResponse["problems"], status: StatusFilter) {
  switch (status) {
    case "All": return problems;
    case "Unsolved": return problems.filter(problem => !problem.solved);
    case "Solved": return problems.filter(problem => problem.solved);
    case "Starred": return problems.filter(problem => problem.starred);
  }
}
