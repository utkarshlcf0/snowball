import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { LogAttemptResponse } from "@snowball/shared";
import { ApiError, useSession } from "@/modules/auth/SessionProvider";
import { persist, prefix, readPending, remove, type Pending } from "../../pending";
import Form, { type Problem, type Ratings } from "./Form";

const Open = createContext<((problem: Problem) => void) | null>(null);

export function useLogAttempt() {
  const open = useContext(Open);
  if (!open) throw new Error("Missing log provider");
  return open;
}

export function LogProvider({ children }: { children: ReactNode }) {
  const { user, queries, requestApi } = useSession();
  const [problem, setProblem] = useState<Problem>();
  const [pending, setPending] = useState<Pending[]>([]);
  const [storageError, setStorageError] = useState(false);
  const [busy, setBusy] = useState(false);
  const sending = useRef(new Set<string>());

  function sync() {
    try {
      const entries = readPending(user.id);
      setPending(entries);
      setStorageError(false);
      return entries;
    } catch {
      setStorageError(true);
      return null;
    }
  }

  async function send(item: Pending) {
    const id = item.body.id;
    if (sending.current.has(id)) return;
    sending.current.add(id);
    setBusy(true);
    try {
      const result: LogAttemptResponse = await requestApi("problems/" + item.problemId + "/attempts", "POST", item.body);
      if (result.id !== id) return;
      remove(user.id, item);
      void queries.invalidateQueries();
      setProblem(current => current?.id === item.problemId ? undefined : current);
    } catch (error) {
      // Ambiguous failures keep the original UUID for a safe retry.
      if (error instanceof ApiError && [400, 404, 409, 413].includes(error.status)) {
        try {
          persist(user.id, { ...item, rejected: true });
        } catch {
          setStorageError(true);
        }
      }
    } finally {
      sending.current.delete(id);
      setBusy(sending.current.size > 0);
      sync();
    }
  }

  useEffect(() => {
    function retryPending() {
      for (const item of sync() ?? []) {
        if (!item.rejected) void send(item);
      }
    }
    retryPending();
    function changed(event: StorageEvent) {
      if (event.key && !event.key.startsWith(prefix(user.id))) return;
      sync();
      if (event.newValue === null) void queries.invalidateQueries();
    }
    window.addEventListener("storage", changed);
    window.addEventListener("online", retryPending);
    return () => {
      window.removeEventListener("storage", changed);
      window.removeEventListener("online", retryPending);
    };
  }, [user.id]);

  async function save(target: Problem, ratings: Ratings) {
    const entries = sync();
    if (!entries || entries.some(item => item.problemId === target.id)) return;
    const item = {
      problemId: target.id,
      title: target.title,
      body: { ...ratings, id: crypto.randomUUID() },
    };
    try {
      persist(user.id, item);
    } catch {
      setStorageError(true);
      return;
    }
    sync();
    await send(item);
  }

  const unresolved = pending.find(item => item.problemId === problem?.id);
  return (
    <Open.Provider value={setProblem}>
      {children}
      {pending.length > 0 && !problem && (
        <button disabled={busy} className="fixed right-5 bottom-5 z-20 rounded-xl border border-accent bg-surface px-4 py-3 text-sm shadow-lg"
          onClick={() => setProblem({ id: pending[0].problemId, title: pending[0].title, attemptCount: 0 })}>
          {busy ? "Saving…" : "Review pending attempts (" + pending.length + ")"}
        </button>
      )}
      {problem && (
        <Form problem={problem} pending={unresolved} busy={busy} storageError={storageError}
          close={() => setProblem(undefined)} save={ratings => save(problem, ratings)}
          retry={() => unresolved && send(unresolved)}
          discard={() => {
            if (!unresolved?.rejected) return;
            try {
              remove(user.id, unresolved);
              sync();
              setProblem(undefined);
            } catch {
              setStorageError(true);
            }
          }} />
      )}
    </Open.Provider>
  );
}
