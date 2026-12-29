import { LoaderCircle, Star } from "lucide-react";
import { useMutation, useIsMutating } from "@tanstack/react-query";
import { useSession } from "@/modules/auth/SessionProvider";

export default function StarButton({ id, starred, title }: { id: number; starred: boolean; title: string }) {
  const { requestApi, queries } = useSession();
  const mutationKey = ["star", id];
  const busy = useIsMutating({ mutationKey }) > 0;
  const mutation = useMutation({
    mutationKey,
    networkMode: "always",
    mutationFn: () => requestApi("problems/" + id + "/star", starred ? "DELETE" : "PUT"),
    onSuccess: () => queries.invalidateQueries({
      predicate: query => {
        const path = String(query.queryKey[0]);
        return path.startsWith("topics") || path === "problems/" + id;
      },
    }),
  });
  if (mutation.isError) {
    return (
      <span role="alert" className="shrink-0 text-center text-xs text-rose-300">
        Star failed
        <button className="block w-full py-1 font-medium underline" onClick={() => mutation.mutate()}>Retry</button>
      </span>
    );
  }

  return (
    <button disabled={busy} aria-busy={busy} aria-pressed={starred} aria-label={"Star " + title}
      title={starred ? "Remove star" : "Star problem"}
      className="icon-button aria-pressed:text-amber-400 disabled:opacity-60"
      onClick={() => mutation.mutate()}>
      {busy ? <LoaderCircle size={17} className="motion-safe:animate-spin" /> :
        <Star size={17} fill={starred ? "currentColor" : "none"} />}
    </button>
  );
}
