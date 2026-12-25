import * as SecureStore from "expo-secure-store";
import type {
  GoogleSignInRequest,
  GoogleSignInResponse,
  LogoutRequest,
  RefreshRequest,
  RefreshResponse,
  UserProfile,
} from "@snowball/shared";

export type Session = { user: UserProfile; accessToken: string };

const tokenKey = "snowball.refreshToken";

export class RequestError extends Error {
  readonly status: number;
  constructor(status: number) {
    super("Session request failed");
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit): Promise<T | null> {
  // Android's loopback port is forwarded to the laptop through wireless ADB.
  const baseUrl = __DEV__ ? "http://127.0.0.1:3000" : process.env.EXPO_PUBLIC_API_URL;
  if (!baseUrl || (!__DEV__ && !baseUrl.startsWith("https://"))) {
    throw new Error("Missing HTTPS API configuration");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${baseUrl}/api/v1/${path}`, {
      ...options,
      signal: controller.signal,
    });
    if (path === "auth/logout") {
      if (response.status !== 204) throw new Error("Logout failed");
      return null;
    }
    if (response.status === 401) return null;
    if (!response.ok) throw new RequestError(response.status);
    const data: T = await response.json();
    if (!data) throw new Error("Empty session response");
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function createSession(idToken: string): Promise<Session> {
  const data = await request<GoogleSignInResponse>("auth/google", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken } satisfies GoogleSignInRequest),
  });
  if (!data?.user?.id || !data.accessToken || !data.refreshToken) throw new Error("Incomplete session");

  await SecureStore.setItemAsync(tokenKey, data.refreshToken);
  return { user: data.user, accessToken: data.accessToken };
}

// Two overlapping startup effects must never consume the same single-use token.
let restoring: Promise<Session | null> | undefined;

export function restoreSession() {
  restoring ??= loadSession().finally(() => {
    restoring = undefined;
  });
  return restoring;
}

async function loadSession(): Promise<Session | null> {
  const refreshToken = await SecureStore.getItemAsync(tokenKey);
  if (!refreshToken) return null;

  const tokens = await request<RefreshResponse>("auth/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken } satisfies RefreshRequest),
  });
  if (tokens === null) {
    await SecureStore.deleteItemAsync(tokenKey);
    return null;
  }
  if (!tokens.refreshToken || !tokens.accessToken) throw new Error("Incomplete session");

  // The old token is already invalid, even if the profile request fails.
  await SecureStore.setItemAsync(tokenKey, tokens.refreshToken);
  const user = await request<UserProfile>("me", {
    headers: { Authorization: `Bearer ${tokens.accessToken}` },
  });
  if (!user?.id) throw new Error("Missing profile");
  return { user, accessToken: tokens.accessToken };
}

export async function endSession() {
  await restoring;
  const refreshToken = await SecureStore.getItemAsync(tokenKey);
  if (!refreshToken) return;

  await request<void>("auth/logout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken } satisfies LogoutRequest),
  });
  await SecureStore.deleteItemAsync(tokenKey);
}

export const getAuthenticated = authenticatedRequest;

export async function authenticatedRequest<T>(
  path: string,
  session: Session,
  onSessionChange: (session: Session | null) => void,
  options?: { method: "PUT" | "DELETE" | "POST"; body?: string },
): Promise<T | null> {
  function send(token: string) {
    return request<T>(path, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options?.body ? { "Content-Type": "application/json" } : {}),
      },
    });
  }

  const data = await send(session.accessToken);
  if (data !== null) return data;

  const renewed = await restoreSession();
  if (renewed && renewed.user.id !== session.user.id) throw new Error("Account changed");
  onSessionChange(renewed);
  if (!renewed) return null;
  const retry = await send(renewed.accessToken);
  if (retry === null) throw new Error("Request rejected after session renewal");
  return retry;
}
