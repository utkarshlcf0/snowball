import { useEffect, useState, type ReactNode } from "react";
import { restoreSession, signIn, type Session } from "../../session";
import { SessionProvider } from "../../SessionProvider";
import GoogleButton from "./GoogleButton";

export default function SignInScreen({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<"restoring" | "failed" | "ready" | "busy">("restoring");
  const [error, setError] = useState("");

  useEffect(() => {
    if (status !== "restoring") return;
    let active = true;
    restoreSession().then(restored => {
      if (!active) return;
      setSession(restored);
      setStatus("ready");
    }, () => {
      if (active) setStatus("failed");
    });
    return () => { active = false; };
  }, [status]);

  async function login(token: string) {
    setError("");
    setStatus("busy");
    try {
      setSession(await signIn(token));
    } catch {
      setError("Couldn’t sign in to Loop. Please try again.");
    } finally {
      setStatus("ready");
    }
  }

  if (session) {
    return <SessionProvider session={session} end={() => setSession(null)}>{children}</SessionProvider>;
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 py-16 text-center">
      <h1><img src="/wordmark.svg" alt="Loop" className="w-48 sm:w-56" /></h1>
      <p className="mt-3 text-lg tracking-wide text-muted">Solve. Revisit. Master.</p>
      <div className="mt-12 flex min-h-10 w-full max-w-80 flex-col items-center justify-center text-subtle">
        {status === "restoring" || status === "busy" ? (
          <p role="status" className="flex items-center gap-3">
            <span className="size-5 rounded-full border-2 border-track border-t-accent motion-safe:animate-spin" />
            {status === "restoring" ? "Restoring session…" : "Signing in…"}
          </p>
        ) : status === "failed" ? (
          <>
            <p role="alert">Couldn’t restore your session.</p>
            <button onClick={() => setStatus("restoring")} className="mt-4 rounded-full bg-accent px-8 py-2 font-medium text-canvas hover:bg-highlight">Retry</button>
          </>
        ) : (
          <GoogleButton onCredential={login} />
        )}
        {error && <p role="alert" className="mt-5 text-rose-300">{error}</p>}
      </div>
    </main>
  );
}
