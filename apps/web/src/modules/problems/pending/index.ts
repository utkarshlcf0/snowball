import type { LogAttemptRequest } from "@snowball/shared";

export type Pending = {
  problemId: number;
  title: string;
  body: LogAttemptRequest;
  rejected?: boolean;
};

export function prefix(userId: string) {
  return "loop:attempt:" + userId + ":";
}

export function readPending(userId: string): Pending[] {
  const entries: Pending[] = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix(userId))) continue;
    const value = localStorage.getItem(key);
    if (!value) continue;
    const item: Pending = JSON.parse(value);
    if (key !== prefix(userId) + item.body.id || !Number.isSafeInteger(item.problemId)) {
      throw new Error("Invalid saved attempt");
    }
    entries.push(item);
  }
  return entries;
}

export function persist(userId: string, item: Pending) {
  localStorage.setItem(prefix(userId) + item.body.id, JSON.stringify(item));
}

export function remove(userId: string, item: Pending) {
  localStorage.removeItem(prefix(userId) + item.body.id);
}
