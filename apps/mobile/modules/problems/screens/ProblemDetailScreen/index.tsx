import LogAttempt from "@/modules/problems/components/LogAttempt";
import { useProgress } from "@/modules/problems/progress";
import { authenticatedRequest, getAuthenticated } from "@/modules/auth/session";
import { useSession } from "@/modules/auth/session/context";
import { attemptDate } from "@/modules/common/attemptDate";
import colors from "@/modules/common/theme/colors.json";
import { difficulties } from "@/modules/common/theme/difficulties";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ProblemDetailResponse, StarResponse } from "@snowball/shared";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Linking, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const assistance = { NONE: "No help", HINT: "Used a hint", SOLUTION: "Saw solution" };
const hiccups = { NONE: "No hiccups", MINOR: "Minor hiccups", MAJOR: "Major hiccups" };

export default function ProblemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, onSessionChange } = useSession();
  const { version } = useProgress();
  const [problem, setProblem] = useState<ProblemDetailResponse>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (failed) return;
    let active = true;
    getAuthenticated<ProblemDetailResponse>(`problems/${encodeURIComponent(id)}`, session, onSessionChange).then(
      data => {
        if (active && data) setProblem(data);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [id, session, onSessionChange, version, failed]);

  if (failed) {
    return (
      <View className="flex-1 items-center justify-center px-5">
        <Text accessibilityRole="alert" className="text-base text-subtle">Couldn’t load problem details.</Text>
        <Pressable accessibilityRole="button" onPress={() => setFailed(false)} className="p-4">
          <Text className="font-semibold text-highlight">Retry</Text>
        </Pressable>
      </View>
    );
  }

  if (!problem || problem.id !== Number(id)) {
    return <ActivityIndicator className="flex-1" accessibilityLabel="Loading problem" color={colors.accent} />;
  }

  return (
    <SafeAreaView edges={["left", "right", "bottom"]} style={{ flex: 1 }}>
      <FlatList
        data={problem.attempts}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32 }}
        keyExtractor={attempt => attempt.id}
        ListHeaderComponent={<ProblemSummary problem={problem} onStar={starred => setProblem({ ...problem, starred })} />}
        ListEmptyComponent={<Text className="text-muted">No attempts logged yet.</Text>}
        renderItem={({ item }) => (
          <View className="mb-3 rounded-2xl bg-surface p-4">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text className="text-base font-semibold text-ink">
                {item.attemptNumber === 1 ? "First solve" : `Revision ${item.attemptNumber - 1}`}
              </Text>
              <Text className="text-sm text-muted">{attemptDate(item.attemptedAt, true)}</Text>
            </View>
            <Text className="mt-2 text-subtle">{assistance[item.assistance]}  ·  {hiccups[item.hiccups]}</Text>
            {item.notes ? (
              <Text selectable className="mt-3 border-t border-line pt-3 text-base leading-6 text-ink">{item.notes}</Text>
            ) : null}
          </View>
        )}
      />
      <View className="border-t border-line px-5 py-3">
        <LogAttempt problem={problem} />
      </View>
    </SafeAreaView>
  );
}

function ProblemSummary({ problem, onStar }: { problem: ProblemDetailResponse; onStar: (value: boolean) => void }) {
  const { session, onSessionChange } = useSession();
  const { refresh } = useProgress();
  const [starring, setStarring] = useState(false);
  const [starFailed, setStarFailed] = useState(false);
  const [linkFailed, setLinkFailed] = useState(false);
  const { practiceUrl, attemptCount, revisionCount } = problem;
  const difficulty = difficulties[problem.difficulty];

  async function toggleStar() {
    if (starring) return;
    setStarring(true);
    setStarFailed(false);
    try {
      const result = await authenticatedRequest<StarResponse>(
        `problems/${problem.id}/star`, session, onSessionChange,
        { method: problem.starred ? "DELETE" : "PUT" },
      );
      if (result) {
        onStar(result.starred);
        refresh();
      }
    } catch {
      setStarFailed(true);
    } finally {
      setStarring(false);
    }
  }

  return (
    <View>
      <View className="flex-row items-start gap-3">
        <Text accessibilityRole="header" className="flex-1 text-2xl font-bold text-ink">{problem.title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={problem.starred ? "Remove star" : "Star problem"}
          accessibilityState={{ selected: problem.starred }} disabled={starring} onPress={toggleStar}
          className="h-11 w-11 items-center justify-center rounded-full bg-surface">
          {starring ? <ActivityIndicator color={colors.highlight} /> :
            <Ionicons name={problem.starred ? "star" : "star-outline"} size={23}
              color={problem.starred ? colors.highlight : colors.subtle} />}
        </Pressable>
      </View>
      {starFailed && <Text accessibilityRole="alert" className="text-rose-300">Couldn’t update star. Tap again to retry.</Text>}
      <View className="mt-2 flex-row items-center gap-3">
        <Text className="font-medium" style={{ color: difficulty.color }}>{difficulty.name}</Text>
        <Text className="text-subtle">{problem.solved ? "Solved" : "Unsolved"}</Text>
      </View>
      <Text className="mt-4 text-base text-subtle">
        {attemptCount} {attemptCount === 1 ? "attempt" : "attempts"}  ·  {revisionCount} {revisionCount === 1 ? "revision" : "revisions"}
      </Text>
      {practiceUrl && /^https?:\/\//i.test(practiceUrl) && (
        <Pressable
          accessibilityRole="link"
          onPress={async () => {
            setLinkFailed(false);
            try {
              await Linking.openURL(practiceUrl);
            } catch {
              setLinkFailed(true);
            }
          }}
          className="mt-5 min-h-12 flex-row items-center justify-center gap-2 rounded-xl bg-tint active:bg-line"
        >
          <Text className="text-base font-semibold text-highlight">Open practice link</Text>
          <Ionicons name="open-outline" color={colors.highlight} size={17} />
        </Pressable>
      )}
      {linkFailed && <Text accessibilityRole="alert" className="mt-2 text-rose-300">Couldn’t open the practice link.</Text>}
      <Text className="mb-3 mt-7 text-xl font-semibold text-ink">Attempt history</Text>
    </View>
  );
}
