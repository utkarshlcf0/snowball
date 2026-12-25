import { useProgress } from "@/modules/problems/progress";
import { getAuthenticated } from "@/modules/auth/session";
import { useSession } from "@/modules/auth/session/context";
import colors from "@/modules/common/theme/colors.json";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import type { TopicsResponse } from "@snowball/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, LayoutAnimation, Modal, Pressable, ScrollView, Text, type TextInput, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import ProblemSearch from "./components/ProblemSearch";
import TopicSection, { topicDuration } from "./components/TopicSection";
import { matchingCount, statusFilters, type StatusFilter } from "./filters";

export default function ProblemsScreen() {
  const { session, onSessionChange } = useSession();
  const reduceMotion = useReducedMotion();
  const { version } = useProgress();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const searchInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [requestedId, setRequestedId] = useState<number | null>(null);
  const scrollTarget = useRef<number | null>(null);
  const [searching, setSearching] = useState(false);
  const [status, setStatus] = useState<StatusFilter>("All");
  const [topics, setTopics] = useState<TopicsResponse["topics"]>();
  const [failed, setFailed] = useState(false);

  const showTopic = useCallback((id: number) => {
    if (!reduceMotion) {
      LayoutAnimation.configureNext({
        duration: topicDuration,
        update: { type: "easeOut" },
      });
    }
    scrollTarget.current = id;
    setExpandedId(id);
    setRequestedId(null);
  }, [reduceMotion]);

  const closeTopic = useCallback((id: number) => {
    setExpandedId(current => current === id ? null : current);
  }, []);

  const scrollToTopic = useCallback((id: number, y: number) => {
    if (scrollTarget.current !== id) return;
    scrollTarget.current = null;
    scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: !reduceMotion });
  }, [reduceMotion]);

  useEffect(() => {
    if (failed) return;
    let active = true;
    getAuthenticated<TopicsResponse>("topics", session, onSessionChange).then(
      data => {
        if (active && data) setTopics(data.topics);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [version, failed, session, onSessionChange]);

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1 }}>
      <View className="px-5 pt-5">
        {/* Leave room for Expo’s floating tools button in development. */}
        <View className="mb-2 flex-row items-center justify-between" style={{ paddingRight: __DEV__ ? 48 : 0 }}>
          <Text className="text-2xl font-bold text-ink">Problems</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Search all problems"
            onPress={() => setSearching(true)}
            className="h-11 w-11 items-center justify-center rounded-full bg-surface">
            <Ionicons name="search" size={22} color={colors.ink} />
          </Pressable>
        </View>
        <View className="flex-row gap-1 rounded-2xl bg-surface p-1">
          {statusFilters.map(option => {
            const selected = status === option;
            return (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityLabel={`${option} problems`}
                accessibilityState={{ selected }}
                onPress={() => {
                  if (selected) return;
                  scrollTarget.current = null;
                  setRequestedId(null);
                  setStatus(option);
                  scroll.current?.scrollTo({ y: 0, animated: false });
                }}
                className={`min-h-11 flex-1 items-center justify-center rounded-xl ${selected ? "bg-tint" : ""}`}
              >
                <Text className={`text-sm font-semibold ${selected ? "text-highlight" : "text-muted"}`}>{option}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <ScrollView
        ref={scroll}
        onLayout={event => setViewportHeight(event.nativeEvent.layout.height)}
        contentContainerStyle={{ padding: 20 }}
      >
        {failed ? (
          <View className="flex-row items-center rounded-2xl bg-surface p-4">
            <Text accessibilityRole="alert" className="flex-1 text-subtle">Couldn’t load topics.</Text>
            <Pressable accessibilityRole="button" onPress={() => setFailed(false)} className="p-2">
              <Text className="font-semibold text-highlight">Retry</Text>
            </Pressable>
          </View>
        ) : !topics && <ActivityIndicator accessibilityLabel="Loading topics" color={colors.accent} />}
        {topics && !topics.some(topic => matchingCount(topic, status) > 0) && (
          <Text className="mt-8 text-center text-muted">
            {status === "Starred" ? "No starred problems yet." : "No matching problems."}
          </Text>
        )}
        {topics?.map(topic => (
          <TopicSection key={topic.id} topic={topic} status={status}
            viewportHeight={viewportHeight}
            expanded={expandedId === topic.id}
            requested={requestedId === topic.id}
            onRequest={setRequestedId}
            onExpand={showTopic}
            onClose={closeTopic}
            onPosition={scrollToTopic}
          />
        ))}
      </ScrollView>
      {searching && (
        <Modal
          onShow={() => {
            // Android can focus the field before the modal is ready for the keyboard.
            const input = searchInput.current;
            setTimeout(() => {
              if (input && input === searchInput.current) input.focus();
            }, 150);
          }}
          onRequestClose={() => setSearching(false)}
        >
          <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
            <ProblemSearch
              inputRef={searchInput}
              onClose={() => setSearching(false)}
              onSelect={problem => {
                setSearching(false);
                router.push(`/problems/${problem.id}`);
              }}
            />
          </SafeAreaView>
        </Modal>
      )}
    </SafeAreaView>
  );
}
