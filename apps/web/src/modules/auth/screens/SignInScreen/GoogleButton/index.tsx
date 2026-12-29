import { useEffect, useRef, useState } from "react";

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export default function GoogleButton({ onCredential }: { onCredential: (token: string) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const target = container.current;
    if (!clientId || !target || status !== "loading") return;

    function renderButton() {
      if (!target || !window.google?.accounts?.id) {
        setStatus("failed");
        return;
      }
      google.accounts.id.initialize({
        client_id: clientId,
        callback: result => onCredential(result.credential),
      });
      google.accounts.id.renderButton(target, {
        type: "standard",
        size: "large",
        theme: "filled_black",
        shape: "pill",
        text: "continue_with",
        width: Math.min(320, target.clientWidth),
      });
      setStatus("ready");
    }

    if (window.google?.accounts?.id) return renderButton();

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = renderButton;
    script.onerror = () => setStatus("failed");
    const timeout = window.setTimeout(() => setStatus("failed"), 15000);
    document.head.append(script);
    return () => {
      window.clearTimeout(timeout);
      script.onload = script.onerror = null;
      script.remove();
    };
  }, [status, onCredential]);

  if (!clientId) return <p role="alert">Google sign-in isn’t configured for this build.</p>;
  if (status === "failed") {
    return (
      <div role="alert">
        <p>Couldn’t load Google sign-in.</p>
        <button className="mt-3 text-accent hover:underline" onClick={() => setStatus("loading")}>Retry</button>
      </div>
    );
  }
  return (
    <>
      {status === "loading" && <p role="status">Loading Google sign-in…</p>}
      <div ref={container} className="flex w-full justify-center scheme-light" />
    </>
  );
}
