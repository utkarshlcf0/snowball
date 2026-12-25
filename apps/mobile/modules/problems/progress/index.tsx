import { authenticatedRequest, RequestError } from "@/modules/auth/session";
import { useSession } from "@/modules/auth/session/context";
import type { LogAttemptResponse } from "@snowball/shared";
import { createContext, useContext, useEffect, useEffectEvent, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { persist, queueAttempt, readPending, removePending, type PendingAttempt, type Ratings } from "../pending";

type Progress = {
  version: number;
  refresh: () => void;
  ready: boolean;
  pending: PendingAttempt[];
  busy: number[];
  submit: (id: number, title: string, ratings: Ratings) => Promise<void>;
  retry: (entry: PendingAttempt) => Promise<void>;
  discard: (entry: PendingAttempt) => Promise<void>;
};

const ProgressContext = createContext<Progress | null>(null);

export function useProgress() {
  const value = useContext(ProgressContext);
  if (!value) throw new Error("Progress provider missing");
  return value;
}

export default function ProgressProvider({ children }: { children: React.ReactNode }) {
  const { session, onSessionChange } = useSession();
  const userId = session.user.id;
  const [version, setVersion] = useState(0);
  const [pending, setPending] = useState<PendingAttempt[]>([]);
  const [busy, setBusy] = useState<number[]>([]);
  const [startup, setStartup] = useState<"loading" | "ready" | "failed">("loading");
  const locks = useRef(new Set<number>());
  const refresh = () => setVersion(current => current + 1);

  async function discard(entry: PendingAttempt) {
    await removePending(userId, entry);
    setPending(items => items.filter(item => item.body.id !== entry.body.id));
  }

  async function send(entry: PendingAttempt) {
    try {
      const response = await authenticatedRequest<LogAttemptResponse>(
        `problems/${entry.problemId}/attempts`, session, onSessionChange,
        { method: "POST", body: JSON.stringify(entry.body) },
      );
      if (response?.id !== entry.body.id) return;
      refresh();
      await discard(entry);
    } catch (error) {
      // Unknown outcomes remain retryable with the original ID, including failed local cleanup.
      if (error instanceof RequestError && [400, 404, 409, 413, 415].includes(error.status)) {
        const rejected = { ...entry, rejected: true };
        setPending(items => items.map(item => item.body.id === entry.body.id ? rejected : item));
        await persist(userId, rejected).catch(() => setStartup("failed"));
      }
    }
  }

  async function runOnce(problemId: number, work: () => Promise<void>) {
    if (locks.current.has(problemId)) return;
    locks.current.add(problemId);
    setBusy([...locks.current]);
    try {
      await work();
    } finally {
      locks.current.delete(problemId);
      setBusy([...locks.current]);
    }
  }

  function retry(entry: PendingAttempt) {
    return runOnce(entry.problemId, () => send(entry));
  }

  function submit(id: number, title: string, ratings: Ratings) {
    return runOnce(id, async () => {
      const entry = await queueAttempt(userId, id, title, ratings);
      setPending(items => [...items, entry]);
      await send(entry);
    });
  }

  const resume = useEffectEvent((entries: PendingAttempt[]) => {
    setPending(entries);
    setStartup("ready");
    for (const entry of entries) {
      if (!entry.rejected) void retry(entry);
    }
  });

  useEffect(() => {
    if (startup !== "loading") return;
    let active = true;
    readPending(userId).then(
      entries => { if (active) resume(entries); },
      () => { if (active) setStartup("failed"); },
    );
    return () => { active = false; };
  }, [startup, userId]);

  return (
    <ProgressContext.Provider value={{
      version, refresh, pending, busy, ready: startup === "ready", submit, retry, discard,
    }}>
      {startup === "failed" && (
        <Pressable accessibilityRole="button" className="bg-tint px-5 pb-3 pt-12" onPress={() => setStartup("loading")}>
          <Text className="text-highlight">Couldn’t access saved attempts. Tap to retry.</Text>
        </Pressable>
      )}
      {children}
    </ProgressContext.Provider>
  );
}

export function PendingAttempts() {
  const { pending, busy, retry, discard } = useProgress();
  const [failed, setFailed] = useState(false);
  if (!pending.length) return null;
  return (
    <View className="mb-4 rounded-2xl bg-surface p-4">
      <Text className="font-semibold text-ink">Pending attempts</Text>
      {pending.map(entry => (
        <View key={entry.body.id} className="mt-2 flex-row items-center gap-2">
          <View className="flex-1">
            <Text className="text-subtle">{entry.title}</Text>
            {entry.rejected && <Text className="text-rose-300">Rejected. Discard the local entry to log again.</Text>}
          </View>
          <Pressable accessibilityRole="button" className="p-3" disabled={busy.includes(entry.problemId)}
            onPress={() => entry.rejected ? discard(entry).catch(() => setFailed(true)) : retry(entry)}>
            <Text className="text-highlight">
              {busy.includes(entry.problemId) ? "Saving…" : entry.rejected ? "Discard" : "Retry"}
            </Text>
          </Pressable>
        </View>
      ))}
      {failed && <Text className="text-rose-300">Couldn’t remove the local entry.</Text>}
    </View>
  );
}
