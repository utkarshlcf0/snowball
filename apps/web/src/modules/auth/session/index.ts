import type { GoogleSignInResponse, RefreshResponse, UserProfile } from "@snowball/shared";

export type Session = Omit<GoogleSignInResponse, "refreshToken">;

function post(path: string, body = {}) {
  return fetch("/api/v1/auth/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Loop-Client": "web" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
}

export async function signIn(idToken: string): Promise<Session> {
  const response = await post("google", { idToken });
  if (!response.ok) throw new Error("Sign-in failed");
  return response.json();
}

export async function restoreSession(): Promise<Session | null> {
  // Two tabs opened together must not rotate the same one-use cookie concurrently.
  const refresh = () => post("refresh");
  const response = navigator.locks ? await navigator.locks.request("loop-refresh", refresh) : await refresh();
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Session refresh failed");
  const { accessToken }: Pick<RefreshResponse, "accessToken"> = await response.json();
  const profile = await fetch("/api/v1/me", {
    headers: { Authorization: "Bearer " + accessToken },
    signal: AbortSignal.timeout(15000),
  });
  if (profile.status === 401) return null;
  if (!profile.ok) throw new Error("Profile unavailable");
  const user: UserProfile = await profile.json();
  return { user, accessToken };
}

export async function signOut() {
  const response = await post("logout");
  if (!response.ok) throw new Error("Sign-out failed");
}
