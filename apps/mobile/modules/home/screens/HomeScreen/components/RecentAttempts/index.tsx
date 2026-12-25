import { attemptDate } from "@/modules/common/attemptDate";
import colors from "@/modules/common/theme/colors.json";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { DashboardResponse } from "@snowball/shared";
import { Pressable, Text, View } from "react-native";
import { difficulties } from "@/modules/common/theme/difficulties";

type Attempt = DashboardResponse["recentAttempts"][number];
type Props = Pick<DashboardResponse, "recentAttempts"> & { onSelect: (attempt: Attempt) => void };

export default function RecentAttempts({ recentAttempts, onSelect }: Props) {
  return (
    <View className="mt-7">
      <Text className="mb-2 text-xl font-semibold text-ink">Recent attempts</Text>
      {!recentAttempts.length && <Text className="text-muted">Your first logged problem will appear here.</Text>}
      {recentAttempts.map(attempt => {
        const { name, color } = difficulties[attempt.difficulty];
        return (
          <Pressable
            key={attempt.id}
            accessibilityRole="button"
            className="flex-row items-center gap-3 border-b border-line py-3 active:bg-surface"
            onPress={() => onSelect(attempt)}
          >
            <View className="flex-1">
              <Text numberOfLines={1} className="text-base font-medium text-ink">{attempt.title}</Text>
              <Text className="mt-1 text-sm text-muted">
                <Text style={{ color }}>{name}</Text>  ·  {attempt.attemptNumber === 1 ? "Solved" : "Revised"}
              </Text>
            </View>
            <Text className="text-sm text-muted">{attemptDate(attempt.attemptedAt)}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.muted} />
          </Pressable>
        );
      })}
    </View>
  );
}
