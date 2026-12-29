import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { createContext, useContext, useState, type ReactNode } from "react";
import { restoreSession, signOut, type Session } from "../session";

export class ApiError extends Error {
  constructor(status: number) {
    super("Request failed");
    this.status = status;
  }
  readonly status: number;
}

function createClient(initial: Session, end: () => void) {
  const queries = new QueryClient({
    defaultOptions: { queries: { retry: false, networkMode: "always" } },
  });
  let current = initial;
  let refreshing: Promise<Session | null> | undefined;
  let closing = false;

  async function requestApi(path: string, method: "GET" | "POST" | "PUT" | "DELETE", body?: unknown, signal?: AbortSignal) {
    function request(token: string) {
      const timeout = AbortSignal.timeout(15000);
      return fetch("/api/v1/" + path, {
        method,
        body: body ? JSON.stringify(body) : undefined,
        headers: { Authorization: "Bearer " + token, ...(body !== undefined && { "Content-Type": "application/json" }) },
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    }

    const token = current.accessToken;
    let response = await request(token);
    if (response.status === 401 && !closing) {
      // A parallel query may already have rotated this session.
      if (token === current.accessToken) {
        refreshing ??= restoreSession().finally(() => { refreshing = undefined; });
        const restored = await refreshing;
        if (!restored || restored.user.id !== initial.user.id) {
          end();
          throw new Error("Session changed");
        }
        current = restored;
      }
      response = await request(current.accessToken);
      if (response.status === 401) end();
    }
    if (!response.ok) throw new ApiError(response.status);
    return response.json();
  }

  async function logout() {
    closing = true;
    try {
      await queries.cancelQueries();
      await refreshing?.catch(() => null);
      await signOut();
      end();
    } finally {
      closing = false;
    }
  }

  return { queries, requestApi, logout, user: initial.user };
}

const Context = createContext<ReturnType<typeof createClient> | null>(null);

export function useSession() {
  const session = useContext(Context);
  if (!session) throw new Error("Missing session");
  return session;
}

export function useApiQuery<T>(path: string, enabled = true, staleTime = 0) {
  const { requestApi } = useSession();
  return useQuery<T>({
    queryKey: [path],
    queryFn: ({ signal }) => requestApi(path, "GET", undefined, signal),
    enabled,
    staleTime,
    refetchOnWindowFocus: "always",
  });
}

export function SessionProvider({ session, end, children }: {
  session: Session;
  end: () => void;
  children: ReactNode;
}) {
  // Each login owns its cache so a new account cannot see previous results.
  const [client] = useState(() => createClient(session, end));
  return (
    <Context.Provider value={client}>
      <QueryClientProvider client={client.queries}>{children}</QueryClientProvider>
    </Context.Provider>
  );
}
