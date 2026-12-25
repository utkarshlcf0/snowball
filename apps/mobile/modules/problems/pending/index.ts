import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import type { LogAttemptRequest } from "@snowball/shared";

export type Ratings = Omit<LogAttemptRequest, "id">;
export type PendingAttempt = {
  problemId: number;
  title: string;
  body: LogAttemptRequest;
  rejected?: boolean;
};

function prefix(userId: string) {
  return `loop:attempt:${userId}:`;
}

export async function readPending(userId: string): Promise<PendingAttempt[]> {
  const keys = (await AsyncStorage.getAllKeys()).filter(key => key.startsWith(prefix(userId)));
  const entries = await AsyncStorage.multiGet(keys);
  return entries.flatMap(([, value]) => value ? [JSON.parse(value) as PendingAttempt] : []);
}

export async function persist(userId: string, entry: PendingAttempt) {
  await AsyncStorage.setItem(prefix(userId) + entry.body.id, JSON.stringify(entry));
}

export async function queueAttempt(userId: string, problemId: number, title: string, ratings: Ratings) {
  const entry = { problemId, title, body: { ...ratings, id: randomUUID() } };
  await persist(userId, entry);
  return entry;
}

export function removePending(userId: string, entry: PendingAttempt) {
  return AsyncStorage.removeItem(prefix(userId) + entry.body.id);
}
