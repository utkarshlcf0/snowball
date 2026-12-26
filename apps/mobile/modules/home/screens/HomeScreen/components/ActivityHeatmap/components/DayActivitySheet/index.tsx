import { getAuthenticated } from "@/modules/auth/session";
import { useSession } from "@/modules/auth/session/context";
import colors from "@/modules/common/theme/colors.json";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { DayActivityResponse, DayAttempt } from "@snowball/shared";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, PanResponder, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Props = {
  date: string;
  solved: number;
  revisions: number;
  onClose: () => void;
};

export default function DayActivitySheet({ date, solved, revisions, onClose }: Props) {
  const { session, onSessionChange } = useSession();
  const [activity, setActivity] = useState<DayActivityResponse>();
  const [failed, setFailed] = useState(false);
  const empty = solved + revisions === 0;
  const day = new Date(date);
  const drag = PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dy, dx }) => dy > 8 && dy > Math.abs(dx),
    onPanResponderRelease: (_, { dy, vy }) => {
      if (dy > 48 || vy > 0.8) onClose();
    },
  });

  useEffect(() => {
    if (empty || failed) return;
    let current = true;
    getAuthenticated<DayActivityResponse>(`dashboard/activity?date=${date}`, session, onSessionChange).then(
      data => {
        if (current && data) setActivity(data);
      },
      () => {
        if (current) setFailed(true);
      },
    );
    return () => { current = false; };
  }, [date, empty, failed, session, onSessionChange]);

  function openProblem(id: number) {
    onClose();
    router.push(`/problems/${id}`);
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/60">
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss activity" className="flex-1" onPress={onClose} />
        <SafeAreaView edges={["bottom"]} style={{ maxHeight: "85%", backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24 }}>
          <View {...drag.panHandlers} className="px-5">
            <Pressable accessibilityRole="button" accessibilityLabel="Close activity" onPress={onClose} className="items-center py-4">
              <View className="h-1 w-10 rounded-full bg-muted" />
            </Pressable>
            <Text accessibilityRole="header" className="text-xl font-semibold text-ink">
              {day.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}
            </Text>
            <Text className="mt-1 text-sm text-muted">
              {day.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" })}
            </Text>
          </View>
          <ScrollView className="shrink px-5" contentContainerStyle={{ paddingBottom: 16 }}>
            <View className="flex-row gap-3 py-4">
              <View className="flex-1">
                <Text className="text-2xl font-semibold text-accent">{activity?.solved.length ?? solved}</Text>
                <Text className="mt-1 text-sm text-subtle">Problems solved</Text>
              </View>
              <View className="flex-1">
                <Text className="text-2xl font-semibold text-ink">{activity?.revisions.length ?? revisions}</Text>
                <Text className="mt-1 text-sm text-subtle">Revisions</Text>
              </View>
            </View>
            {empty || activity ? (
              <>
                <Section title="Solved" rows={activity?.solved ?? []} onSelect={openProblem} />
                <Section title="Revised" rows={activity?.revisions ?? []} onSelect={openProblem} />
              </>
            ) : failed ? (
              <View className="flex-row items-center border-t border-track py-3">
                <Text accessibilityRole="alert" className="flex-1 text-subtle">Couldn’t load this day’s activity.</Text>
                <Pressable accessibilityRole="button" className="p-3" onPress={() => setFailed(false)}>
                  <Text className="font-semibold text-highlight">Retry</Text>
                </Pressable>
              </View>
            ) : (
              <ActivityIndicator className="my-6" color={colors.accent} accessibilityLabel="Loading activity" />
            )}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function Section({ title, rows, onSelect }: {
  title: "Solved" | "Revised";
  rows: DayAttempt[];
  onSelect: (id: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const solved = title === "Solved";
  const visible = !expanded && rows.length > 4 ? rows.slice(0, 3) : rows;
  return (
    <View className="border-t border-track pb-2 pt-4">
      <Text accessibilityRole="header" className="mb-1 text-base font-medium text-accent">{title} ({rows.length})</Text>
      {!rows.length && (
        <Text className="py-3 text-muted">{solved ? "No problems solved" : "No revisions"}</Text>
      )}
      {visible.map(row => (
        <Pressable key={row.id} accessibilityRole="button" onPress={() => onSelect(row.problemId)}
          className="min-h-12 flex-row items-center gap-2 py-2 active:opacity-60">
          <Ionicons name={solved ? "checkmark-circle-outline" : "sync-outline"} size={16}
            color={solved ? "#22C55E" : colors.accent} />
          <Text className="flex-1 text-base text-ink">{row.title}</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.muted} />
        </Pressable>
      ))}
      {rows.length > 4 && (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
          className="min-h-12 justify-center active:opacity-60">
          <Text className="text-subtle">{expanded ? "Show less" : `+ ${rows.length - 3} more`}</Text>
        </Pressable>
      )}
    </View>
  );
}
