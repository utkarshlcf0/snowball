import { difficulties } from "@/modules/common/theme/difficulties";
import colors from "@/modules/common/theme/colors.json";
import { Text, View } from "react-native";
import type { DashboardResponse, Difficulty } from "@snowball/shared";

export function Bar({ solved, total, color = colors.accent }: { solved: number; total: number; color?: string }) {
  return (
    <View className="h-1.5 overflow-hidden rounded-full bg-track">
      <View className="h-full rounded-full" style={{ width: `${total ? solved / total * 100 : 0}%`, backgroundColor: color }} />
    </View>
  );
}

function Ring({ fraction }: { fraction: number }) {
  return (
    <View className="items-center justify-center" style={{ width: 116, height: 116 }}>
      <View className="absolute inset-0 rounded-full border-8 border-track" />
      {/* Clip each rotating half to its side so the arc starts at twelve o'clock. */}
      {[false, true].map(left => {
        const angle = Math.max(0, Math.min(180, fraction * 360 - (left ? 180 : 0)));
        return (
          <View key={String(left)} className="absolute overflow-hidden" style={{ width: 58, height: 116, left: left ? 0 : 58 }}>
            <View style={{
              width: 116, height: 116, left: left ? 0 : -58,
              transform: [{ rotate: `${angle}deg` }],
            }}>
              <View style={{ width: 58, height: 116, left: left ? 58 : 0, overflow: "hidden" }}>
                <View style={{ width: 116, height: 116, left: left ? -58 : 0, borderWidth: 8, borderRadius: 58, borderColor: colors.accent }} />
              </View>
            </View>
          </View>
        );
      })}
      <Text className="text-2xl font-bold tracking-tight text-ink">{Number((fraction * 100).toFixed(1))}%</Text>
      <Text className="text-xs text-muted">Solved</Text>
    </View>
  );
}

export default function Progress({ progress }: Pick<DashboardResponse, "progress">) {
  const { solved, total, difficulty } = progress;
  return (
    <View className="rounded-3xl border border-line bg-surface p-5">
      <View className="mb-5 flex-row flex-wrap items-center justify-between">
        <Text className="text-base font-semibold text-subtle">Problems solved</Text>
        <Text className="text-base text-muted">
          <Text className="text-xl font-bold text-ink">{solved}</Text> / {total}
        </Text>
      </View>
      <View className="flex-row flex-wrap items-center justify-center gap-5">
        <Ring fraction={total ? solved / total : 0} />
        <View className="flex-1 gap-3" style={{ minWidth: 135 }}>
          {(Object.keys(difficulties) as Difficulty[]).map(level => {
            const { name, color } = difficulties[level];
            const counts = difficulty[level];
            return (
              <View key={level}>
                <View className="mb-1 flex-row flex-wrap justify-between">
                  <Text className="text-sm font-medium" style={{ color }}>{name}</Text>
                  <Text className="text-sm text-subtle">{counts.solved} / {counts.total}</Text>
                </View>
                <Bar {...counts} color={color} />
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}
