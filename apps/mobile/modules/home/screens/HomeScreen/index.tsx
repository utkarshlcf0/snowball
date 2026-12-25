import { PendingAttempts, useProgress } from "@/modules/problems/progress";
import { router } from "expo-router";
import colors from "@/modules/common/theme/colors.json";
import LoopMark from "@/modules/common/components/LoopMark";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { DashboardResponse } from "@snowball/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AppState, Image, Modal, Pressable, RefreshControl, ScrollView, Text, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSession } from "@/modules/auth/session/context";
import { getAuthenticated } from "@/modules/auth/session";
import InfinityLoader from "./components/InfinityLoader";
import ActivityHeatmap from "./components/ActivityHeatmap";
import { kolkataDate } from "./components/ActivityHeatmap/calendar";
import Progress, { Bar } from "./components/Progress";
import RecentAttempts from "./components/RecentAttempts";

export default function HomeScreen() {
  const { session, onSessionChange, onSignOut, signingOut, signOutError } = useSession();
  const [data, setData] = useState<DashboardResponse>();
  const [profileOpen, setProfileOpen] = useState(false);
  const [today, setToday] = useState(() => kolkataDate());
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const requestId = useRef(0);
  const { version } = useProgress();
  const { user } = session;

  const refresh = useCallback(async () => {
    const current = ++requestId.current;
    setLoading(true);
    setFailed(false);
    try {
      const result = await getAuthenticated<DashboardResponse>("dashboard", session, onSessionChange);
      if (result && current === requestId.current) {
        setData(result);
        setToday(kolkataDate());
      }
    } catch {
      if (current === requestId.current) setFailed(true);
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [session, onSessionChange]);

  useEffect(() => {
    refresh();
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") refresh();
    });
    return () => subscription.remove();
  }, [refresh, version]);

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={!!data && loading} onRefresh={refresh} colors={[colors.accent]} />}
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 }}
      >
        <View className="mb-5 flex-row items-center justify-between">
          <LoopMark width={88} />
          <Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={() => setProfileOpen(true)}
            className="h-11 w-11 items-center justify-center rounded-full bg-tint">
            {user.avatarUrl
              ? <Image source={{ uri: user.avatarUrl }} className="h-11 w-11 rounded-full" />
              : <Text className="text-lg font-semibold text-highlight">{user.name[0]}</Text>}
          </Pressable>
        </View>
        <PendingAttempts />
        {!data && loading && <InfinityLoader />}
        {failed && (
          <View className="mb-4 flex-row items-center rounded-2xl bg-surface p-4">
            <Text accessibilityRole="alert" className="flex-1 text-subtle">Couldn’t update your dashboard.</Text>
            <Pressable accessibilityRole="button" onPress={refresh} className="p-2">
              <Text className="font-semibold text-highlight">Retry</Text>
            </Pressable>
          </View>
        )}
        {data && (
          <>
            <Progress progress={data.progress} />
            <View className="mt-4 flex-row gap-3">
              <View className="flex-1 rounded-2xl bg-surface p-4">
                <View className="flex-row items-center gap-2">
                  <Ionicons name="flame-outline" color={colors.highlight} size={18} />
                  <Text className="font-semibold text-subtle">Streak</Text>
                </View>
                <Text className="mt-2 text-2xl font-bold text-ink">{data.streak.current} {data.streak.current === 1 ? "day" : "days"}</Text>
                <Text className="mt-1 text-sm text-muted">Best · {data.streak.best} {data.streak.best === 1 ? "day" : "days"}</Text>
              </View>
              <View className="flex-1 rounded-2xl bg-surface p-4">
                <View className="flex-row items-center gap-2">
                  <Ionicons name="calendar-outline" color={colors.accent} size={18} />
                  <Text className="font-semibold text-subtle">Today</Text>
                </View>
                <Text className="mt-2 text-2xl font-bold text-ink">{data.today.solved} solved</Text>
                <Text className="mt-1 text-sm text-muted">{data.today.revisions} revised</Text>
              </View>
            </View>
            <RecentAttempts recentAttempts={data.recentAttempts} onSelect={attempt => router.push(`/problems/${attempt.problemId}`)} />
            <ActivityHeatmap key={today} heatmap={data.heatmap} today={today} />
            <Text className="mb-2 mt-8 text-xl font-semibold text-ink">Topic progress</Text>
            {data.topics.map(topic => (
              <View key={topic.id} className="py-3">
                <View className="mb-2 flex-row items-center gap-2">
                  <Text className="flex-1 text-base text-subtle">{topic.name}</Text>
                  <Text className="text-sm text-muted">{topic.solved} / {topic.total}</Text>
                </View>
                <Bar solved={topic.solved} total={topic.total} />
              </View>
            ))}
          </>
        )}
      </ScrollView>
      <Modal visible={profileOpen} transparent animationType="fade" onRequestClose={() => setProfileOpen(false)}>
        <View className="flex-1 justify-end bg-black/60">
          <Pressable accessibilityLabel="Dismiss" className="flex-1" onPress={() => setProfileOpen(false)} />
          <SafeAreaView edges={["bottom"]} style={{ backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24 }}>
            <View className="p-6">
              <View className="mb-4 flex-row items-center justify-between">
                <Text className="font-semibold text-highlight">Account</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={() => setProfileOpen(false)}>
                  <Ionicons name="close" color={colors.subtle} size={24} />
                </Pressable>
              </View>
              <Text className="text-xl font-semibold text-ink">{user.name}</Text>
              <Text className="mt-1 text-subtle">{user.email}</Text>
              {signOutError && <Text accessibilityRole="alert" className="mt-3 text-rose-300">{signOutError}</Text>}
              <Pressable accessibilityRole="button" disabled={signingOut || loading} onPress={onSignOut}
                className="mt-6 items-center rounded-full border border-track py-3 active:bg-line">
                <Text className="text-base font-semibold text-highlight">
                  {signingOut ? "Signing out…" : signOutError ? "Retry sign out" : "Sign out"}
                </Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
