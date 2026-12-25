import { useProgress } from "@/modules/problems/progress";
import { getAuthenticated } from "@/modules/auth/session";
import { useSession } from "@/modules/auth/session/context";
import colors from "@/modules/common/theme/colors.json";
import { filterProblems, matchingCount, type StatusFilter } from "../../filters";
import ProblemList from "./components/ProblemList";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { TopicProblemsResponse, TopicsResponse } from "@snowball/shared";
import { memo, useEffect, useLayoutEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

export const topicDuration = 220;
const collapseTiming = { duration: 340, easing: Easing.bezier(0.3, 0.15, 0.55, 1) };

type Topic = TopicsResponse["topics"][number];
type Problems = TopicProblemsResponse["problems"];

type Props = {
  topic: Topic;
  status: StatusFilter;
  viewportHeight: number;
  expanded: boolean;
  requested: boolean;
  onRequest: (id: number | null) => void;
  onExpand: (id: number) => void;
  onClose: (id: number) => void;
  onPosition: (id: number, y: number) => void;
};

export default memo(function TopicSection({
  topic, status, viewportHeight, expanded, requested, onRequest, onExpand, onClose, onPosition,
}: Props) {
  const { session, onSessionChange } = useSession();
  const { version } = useProgress();
  const [closing, setClosing] = useState(false);
  const height = useSharedValue(0);
  const progress = useSharedValue(0);
  useLayoutEffect(() => {
    if (!expanded) {
      progress.value = 0;
      setClosing(false);
      return;
    }
    if (!closing) {
      progress.value = withTiming(1, { duration: topicDuration });
      return;
    }
    const id = topic.id;
    progress.value = withTiming(0, collapseTiming, finished => {
      if (finished) scheduleOnRN(onClose, id);
    });
  }, [expanded, closing, progress, topic.id, onClose]);

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${progress.value * 180}deg` }],
  }));
  // Rows below the viewport shouldn't speed up the visible part of a long collapse.
  const bodyStyle = useAnimatedStyle(() => ({
    height: closing ? Math.min(height.value, viewportHeight || height.value) * progress.value : undefined,
  }));
  const [cache, setCache] = useState<{ version: number; problems: Problems | "failed" }>();
  const problems = cache?.problems;
  const ready = cache?.version === version;

  useLayoutEffect(() => {
    if (requested && ready) onExpand(topic.id);
  }, [requested, ready, onExpand, topic.id]);

  useEffect(() => {
    if ((!expanded && !requested) || ready) return;
    let active = true;
    getAuthenticated<TopicProblemsResponse>(`topics/${topic.id}/problems`, session, onSessionChange).then(
      data => {
        if (active && data) setCache({ version, problems: data.problems });
      },
      () => {
        if (active) setCache({ version, problems: "failed" });
      },
    );
    return () => { active = false; };
  }, [expanded, requested, version, topic.id, session, onSessionChange, ready]);

  // Keep each section mounted so hidden topics retain their cached problems.
  const count = matchingCount(topic, status);
  if (!count) return null;
  const summary = status === "All" ? `${topic.solved} / ${topic.total}` : `${count} ${status.toLowerCase()}`;

  return (
    <View className="mb-3 overflow-hidden rounded-2xl bg-surface"
      onLayout={event => {
        if (expanded) onPosition(topic.id, event.nativeEvent.layout.y);
      }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded, busy: requested }}
        accessibilityLabel={status === "All" ? `${topic.name}, ${topic.solved} of ${topic.total} solved` : `${topic.name}, ${summary}`}
        onPress={() => {
          if (expanded) {
            onRequest(null);
            setClosing(current => !current);
          }
          else if (ready) onExpand(topic.id);
          else onRequest(requested ? null : topic.id);
        }}
        className="flex-row items-center gap-3 p-4 active:bg-line"
      >
        <Text className="flex-1 text-base font-medium text-ink">{topic.name}</Text>
        <Text className="text-sm text-muted">{summary}</Text>
        {(requested || (expanded && !ready && !problems)) ? (
          <ActivityIndicator style={{ width: 18, height: 18 }} accessibilityLabel="Loading problems" color={colors.accent} />
        ) : (
          <Animated.View style={chevronStyle}>
            <Ionicons name="chevron-down" size={18} color={expanded ? colors.accent : colors.muted} />
          </Animated.View>
        )}
      </Pressable>
      {expanded && (
        <Animated.View
          style={bodyStyle}
          className="overflow-hidden"
          pointerEvents={closing ? "none" : "auto"}
          importantForAccessibility={closing ? "no-hide-descendants" : "auto"}
          accessibilityElementsHidden={closing}
        >
          <View onLayout={event => {
            if (!closing) height.value = event.nativeEvent.layout.height;
          }}>
            {problems === "failed" && (
              <View className="flex-row items-center px-4 pb-3">
                <Text accessibilityRole="alert" className="flex-1 text-subtle">Couldn’t load problems.</Text>
                <Pressable accessibilityRole="button" onPress={() => setCache(undefined)} className="p-3">
                  <Text className="font-semibold text-highlight">Retry</Text>
                </Pressable>
              </View>
            )}
            {Array.isArray(problems) && (
              <ProblemList problems={filterProblems(problems, status)} status={status} />
            )}
          </View>
        </Animated.View>
      )}
    </View>
  );
});
