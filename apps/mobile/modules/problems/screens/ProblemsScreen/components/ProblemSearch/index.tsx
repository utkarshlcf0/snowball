import { useProgress } from "@/modules/problems/progress";
import { getAuthenticated } from "@/modules/auth/session";
import { useSession } from "@/modules/auth/session/context";
import colors from "@/modules/common/theme/colors.json";
import { difficulties } from "@/modules/common/theme/difficulties";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ProblemSearchResponse } from "@snowball/shared";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from "react-native";

type Result = ProblemSearchResponse["problems"][number];

export default function ProblemSearch({ inputRef, onSelect, onClose }: {
  inputRef: React.Ref<React.ComponentRef<typeof TextInput>>;
  onSelect: (problem: Result) => void;
  onClose: () => void;
}) {
  const { session, onSessionChange } = useSession();
  const { version } = useProgress();
  const [input, setInput] = useState("");
  const [results, setResults] = useState<Result[]>();
  const [failed, setFailed] = useState(false);
  const query = input.trim();

  useEffect(() => {
    if (!query || failed) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const data = await getAuthenticated<ProblemSearchResponse>(
          `problems/search?q=${encodeURIComponent(query)}`, session, onSessionChange,
        );
        if (active && data) setResults(data.problems);
      } catch {
        if (active) setFailed(true);
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, session, onSessionChange, failed, version]);

  return (
    <View className="flex-1 bg-canvas px-5 pt-4">
      <View className="mb-3 flex-row items-center gap-3">
        <View className="min-h-12 flex-1 flex-row items-center gap-2 rounded-xl bg-surface px-3">
          <Ionicons name="search" size={19} color={colors.muted} />
          <TextInput
            ref={inputRef}
            autoCorrect={false}
            autoCapitalize="none"
            accessibilityLabel="Search all problems"
            placeholder="Search all problems"
            placeholderTextColor={colors.muted}
            selectionColor={colors.accent}
            className="flex-1 text-base text-ink"
            value={input}
            onChangeText={value => {
              setInput(value);
              if (value.trim() !== query) {
                setResults(undefined);
                setFailed(false);
              }
            }}
          />
        </View>
        <Pressable accessibilityRole="button" onPress={onClose} className="py-3">
          <Text className="font-medium text-highlight">Cancel</Text>
        </Pressable>
      </View>
      {failed ? (
        <Pressable accessibilityRole="button" onPress={() => setFailed(false)} className="py-4">
          <Text className="text-center text-highlight">Search failed. Tap to retry.</Text>
        </Pressable>
      ) : query && !results ? (
        <ActivityIndicator accessibilityLabel="Searching" color={colors.accent} />
      ) : (
        <FlatList
          key={query}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          data={results ?? []}
          keyExtractor={item => String(item.id)}
          ListEmptyComponent={query ? <Text className="mt-6 text-center text-muted">No matching problems.</Text> : undefined}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" onPress={() => onSelect(item)}
              className="flex-row items-center gap-3 border-b border-line py-4 active:bg-surface">
              <View className="flex-1">
                <Text className="text-base font-medium text-ink">{item.title}</Text>
                <Text className="mt-1 text-sm text-muted">
                  <Text style={{ color: difficulties[item.difficulty].color }}>{difficulties[item.difficulty].name}</Text>
                  {`  ·  ${item.topicName}  ·  ${item.attemptCount ? "Solved" : "Unsolved"}`}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.muted} />
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
