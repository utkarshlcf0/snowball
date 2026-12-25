import colors from "@/modules/common/theme/colors.json";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { Assistance, Hiccups } from "@snowball/shared";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { BackHandler, KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Animated, { SlideInDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useProgress } from "../../progress";

type Problem = { id: number; title: string; attemptCount: number };

const OpenSheet = createContext<((problem: Problem) => void) | null>(null);

// Keep the sheet in the app window so it receives Android keyboard insets.
export function LogSheetProvider({ children }: { children: React.ReactNode }) {
  const [problem, setProblem] = useState<Problem | null>(null);
  return (
    <OpenSheet.Provider value={setProblem}>
      <View style={{ flex: 1 }} importantForAccessibility={problem ? "no-hide-descendants" : "auto"}
        accessibilityElementsHidden={!!problem}>
        {children}
      </View>
      {problem && <LogSheet problem={problem} close={() => setProblem(null)} />}
    </OpenSheet.Provider>
  );
}

export default function LogAttempt({ problem, compact = false }: { problem: Problem; compact?: boolean }) {
  const { pending, ready, busy, retry } = useProgress();
  const open = useContext(OpenSheet);
  if (!open) throw new Error("Log sheet provider missing");
  const entry = pending.find(item => item.problemId === problem.id);
  const saving = busy.includes(problem.id);
  const action = problem.attemptCount ? "Log revision" : "Log solve";
  const label = saving ? "Saving…" : entry?.rejected ? "Review on Home" : entry ? "Retry pending save" : action;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} for ${problem.title}`}
      disabled={!ready || saving || entry?.rejected}
      onPress={() => entry ? retry(entry) : open(problem)}
      hitSlop={compact ? undefined : { top: 4, bottom: 4 }}
      className={compact
        ? "h-12 w-11 items-center justify-center"
        : "min-h-11 flex-row items-center justify-center gap-1.5 rounded-xl border border-accent/30 bg-surface active:bg-tint"}
    >
      {compact
        ? <Ionicons name={entry ? "time-outline" : "add-circle-outline"} size={23} color={colors.highlight} />
        : (
          <>
            {!entry && !saving && <Ionicons name="add" size={18} color={colors.highlight} />}
            <Text className="text-[15px] font-medium text-highlight">{label}</Text>
          </>
        )}
    </Pressable>
  );
}

function LogSheet({ problem, close }: { problem: Problem; close: () => void }) {
  const action = problem.attemptCount ? "Log revision" : "Log solve";
  const { submit } = useProgress();
  const form = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const notesInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [assistance, setAssistance] = useState<Assistance>();
  const [hiccups, setHiccups] = useState<Hiccups>();
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!saving) close();
      return true;
    });
    return () => subscription.remove();
  }, [close, saving]);

  function revealNotes() {
    if (notesInput.current?.isFocused()) {
      form.current?.scrollToEnd({ animated: false });
    }
  }

  async function save() {
    if (!assistance || !hiccups || saving) return;
    setSaving(true);
    setFailed(false);
    try {
      await submit(problem.id, problem.title, { assistance, hiccups, notes: notes.trim() || undefined });
      close();
    } catch {
      setSaving(false);
      setFailed(true);
    }
  }

  return (
    <View className="absolute inset-0" accessibilityViewIsModal>
      <KeyboardAvoidingView behavior="padding" className="flex-1 justify-end bg-black/60">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss logging sheet"
          disabled={saving}
          onPress={close}
          className="flex-1"
        />
        <Animated.View entering={SlideInDown.duration(220)} style={{ maxHeight: "92%" }}>
          <SafeAreaView edges={["bottom"]} style={{ flexShrink: 1, backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24 }}>
            <ScrollView ref={form} onLayout={revealNotes} onContentSizeChange={revealNotes}
              keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20 }}>
              <View className="flex-row items-center justify-between">
                <Text className="text-xl font-semibold text-ink">{action}</Text>
                <Pressable accessibilityRole="button" disabled={saving} onPress={close} className="py-3 pl-4">
                  <Text className="text-subtle">Cancel</Text>
                </Pressable>
              </View>
              <Text className="text-base text-muted">{problem.title}</Text>
              <Choices<Assistance> title="Assistance" value={assistance} select={setAssistance} disabled={saving}
                options={{ NONE: "None", HINT: "Hint", SOLUTION: "Saw solution" }} />
              <Choices<Hiccups> title="Hiccups" value={hiccups} select={setHiccups} disabled={saving}
                options={{ NONE: "None", MINOR: "Minor", MAJOR: "Major" }} />
              <TextInput ref={notesInput} onFocus={revealNotes} accessibilityLabel="Notes"
                multiline scrollEnabled editable={!saving} value={notes} onChangeText={setNotes}
                placeholder="Notes (optional)" placeholderTextColor={colors.muted} textAlignVertical="top"
                className="mt-5 min-h-24 max-h-36 rounded-xl bg-canvas p-3 text-base text-ink" />
              {failed && <Text accessibilityRole="alert" className="mt-3 text-rose-300">Couldn’t save on this device. Check storage and retry.</Text>}
              <Pressable accessibilityRole="button" onPress={save} disabled={!assistance || !hiccups || saving}
                className={`mt-5 min-h-12 items-center justify-center rounded-xl bg-accent ${!assistance || !hiccups || saving ? "opacity-50" : ""}`}>
                <Text className="text-base font-semibold text-canvas">{saving ? "Saving…" : "Save"}</Text>
              </Pressable>
            </ScrollView>
          </SafeAreaView>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Choices<T extends string>({ title, options, value, select, disabled }: {
  title: string;
  options: Record<T, string>;
  value?: T;
  select: (value: T) => void;
  disabled: boolean;
}) {
  return (
    <View className="mt-5">
      <Text className="mb-2 font-semibold text-ink">{title}</Text>
      <View className="flex-row gap-2">
        {(Object.keys(options) as T[]).map(key => (
          <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: key === value }}
            accessibilityLabel={`${title}, ${options[key]}`} disabled={disabled} onPress={() => select(key)}
            className={`min-h-12 flex-1 items-center justify-center rounded-xl ${key === value ? "bg-tint" : "bg-canvas"}`}>
            <Text className={key === value ? "text-highlight" : "text-subtle"}>{options[key]}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
