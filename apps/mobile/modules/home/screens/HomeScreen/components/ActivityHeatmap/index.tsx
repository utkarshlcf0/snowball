import colors from "@/modules/common/theme/colors.json";
import { calendarWeeks } from "./calendar";
import DayActivitySheet from "./components/DayActivitySheet";
import { memo, useRef, useState } from "react";
import { Pressable, ScrollView, type ScrollViewInstance, Text, View } from "react-native";
import type { DashboardResponse } from "@snowball/shared";

const shades = [colors.line, "#66320F", "#AD4D0C", colors.accent, colors.highlight];

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Props = Pick<DashboardResponse, "heatmap"> & { today: string };

function ActivityHeatmap({ heatmap, today }: Props) {
  const scroll = useRef<ScrollViewInstance>(null);
  const [selected, setSelected] = useState(today);
  const [open, setOpen] = useState(false);
  const counts = new Map(heatmap.map(day => [day.date, day]));
  const active = counts.get(selected);
  const weeks = calendarWeeks(today);
  const label = new Date(selected).toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });

  return (
    <View className="mt-8">
      <View className="mb-4 flex-row items-center justify-between">
        <Text className="text-xl font-semibold text-ink">Activity</Text>
        <Text className="text-sm text-muted">Last 365 days</Text>
      </View>
      <View className="flex-row">
        <View style={{ paddingTop: 23, width: 34 }}>
          {["Mon", "", "Wed", "", "Fri", "", "Sun"].map((day, index) => (
            <Text key={index} style={{ height: 20 }} className="text-xs text-muted">{day}</Text>
          ))}
        </View>
        <ScrollView
          horizontal
          ref={scroll}
          showsHorizontalScrollIndicator={false}
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
        >
          {weeks.map((week, i) => {
            const start = week.find(day => day?.endsWith("-01"));
            return (
              <View key={i} style={{ width: 20 }}>
                {start && i < weeks.length - 1 && (
                  <Text className="absolute text-xs text-muted" style={{ width: 40 }}>
                    {months[Number(start.slice(5, 7)) - 1]}
                  </Text>
                )}
                <View style={{ height: 22 }} />
                {week.map((date, j) => {
                  if (!date) return <View key={j} style={{ height: 20 }} />;
                  const day = counts.get(date);
                  const total = day ? day.solved + day.revisions : 0;
                  return (
                    <Pressable
                      key={date}
                      accessibilityRole="button"
                      accessibilityState={{ selected: date === selected }}
                      accessibilityLabel={`${date}, ${total} attempts`}
                      onPress={() => {
                        setSelected(date);
                        setOpen(true);
                      }}
                      style={{ padding: 2 }}
                    >
                      <View style={{
                        height: 16, width: 16, borderRadius: 4,
                        backgroundColor: shades[Math.min(total, 4)],
                        borderWidth: selected === date ? 2 : 0, borderColor: colors.ink,
                      }} />
                    </Pressable>
                  );
                })}
              </View>
            );
          })}
        </ScrollView>
      </View>
      <Text accessibilityLiveRegion="polite" className="mt-3 text-sm text-subtle">
        {label}  ·  {active?.solved ?? 0} solved  ·  {active?.revisions ?? 0} revised
      </Text>
      {open && (
        <DayActivitySheet key={selected} date={selected} solved={active?.solved ?? 0}
          revisions={active?.revisions ?? 0} onClose={() => setOpen(false)} />
      )}
    </View>
  );
}

export default memo(ActivityHeatmap);
