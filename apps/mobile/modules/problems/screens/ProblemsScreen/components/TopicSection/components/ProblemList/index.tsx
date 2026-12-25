import LogAttempt from "@/modules/problems/components/LogAttempt";
import colors from "@/modules/common/theme/colors.json";
import { difficulties } from "@/modules/common/theme/difficulties";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { TopicProblemsResponse } from "@snowball/shared";
import type { StatusFilter } from "../../../../filters";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

const filters = ["ALL", "EASY", "MEDIUM", "HARD"] as const;
const batchSize = 10;

type Props = TopicProblemsResponse & { status: StatusFilter };

export default function ProblemList({ problems, status }: Props) {
  const [filter, setFilter] = useState<typeof filters[number]>("ALL");

  if (!problems.length) {
    return <Text className="px-4 pb-4 text-muted">No problems in this topic.</Text>;
  }

  const matches = filter === "ALL" ? problems : problems.filter(problem => problem.difficulty === filter);

  return (
    <>
      <View className="mb-3 flex-row gap-1 px-3">
        {filters.map(level => {
          const selected = level === filter;
          const label = level === "ALL" ? "All" : difficulties[level].name;
          const disabled = level !== "ALL" && !problems.some(problem => problem.difficulty === level);
          return (
            <Pressable
              key={level}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected, disabled }}
              disabled={disabled}
              onPress={() => {
                if (selected) return;
                setFilter(level);
              }}
              className={`${disabled ? "opacity-50" : ""} min-h-11 flex-1 items-center justify-center rounded-xl py-1 ${selected ? "bg-tint" : "bg-canvas"}`}
            >
              <Text className={`text-sm font-medium ${selected ? "text-highlight" : "text-subtle"}`}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {matches.length === 0 && (
        <Text className="px-4 pb-4 text-muted">No matches at this difficulty. Try All.</Text>
      )}
      <ProblemRows key={`${status}-${filter}`} problems={matches} />
    </>
  );
}

function ProblemRows({ problems }: TopicProblemsResponse) {
  const [limit, setLimit] = useState(batchSize);
  const remaining = problems.length - limit;

  return (
    <>
      {problems.slice(0, limit).map(problem => {
        const difficulty = difficulties[problem.difficulty];
        return (
          <View key={problem.id} className="mx-4 flex-row items-center border-t border-line">
            <Pressable className="min-h-16 flex-1 flex-row items-center gap-3 py-3 active:bg-line"
              accessibilityRole="button"
              accessibilityLabel={`${problem.title}, ${difficulty.name}, ${problem.solved ? "Solved" : "Unsolved"}${problem.starred ? ", Starred" : ""}`}
              onPress={() => router.push(`/problems/${problem.id}`)}
            >
              <Ionicons name={problem.solved ? "checkmark-circle" : "ellipse-outline"}
                accessibilityLabel={problem.solved ? "Solved" : "Unsolved"}
                color={problem.solved ? colors.accent : colors.muted} size={19} />
              <View className="flex-1">
                <Text className="text-base text-ink">{problem.title}</Text>
                <Text className="mt-1 text-sm text-muted">
                  <Text style={{ color: difficulty.color }}>{difficulty.name}</Text>
                  {problem.attemptCount > 0 && `  ·  ${problem.attemptCount} ${problem.attemptCount === 1 ? "attempt" : "attempts"}`}
                </Text>
              </View>
              {problem.starred && <Ionicons name="star" accessibilityLabel="Starred" size={17} color={colors.highlight} />}
            </Pressable>
            <LogAttempt compact problem={problem} />
          </View>
        );
      })}
      {remaining > 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setLimit(current => current + batchSize)}
          className="mx-4 min-h-12 flex-row items-center justify-center gap-2 border-t border-line py-3"
        >
          <Text className="font-semibold text-highlight">Show {Math.min(batchSize, remaining)} more</Text>
          <Text className="text-sm text-muted">{limit} of {problems.length}</Text>
        </Pressable>
      )}
    </>
  );
}
