import { Activity, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Search as SearchIcon } from "lucide-react";
import ProblemPanel from "../../components/ProblemPanel";
import Search from "./Search";
import TopicList from "./TopicList";

export default function ProblemsScreen() {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<number>();
  const term = text.trim();
  const browsing = !term;
  const listPosition = useRef(0);
  const scroll = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const area = scroll.current!;
    area.scrollTop = browsing ? listPosition.current : 0;
    function remember() {
      if (browsing) listPosition.current = area.scrollTop;
    }
    area.addEventListener("scroll", remember);
    return () => area.removeEventListener("scroll", remember);
  }, [browsing]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey ||
          event.target === input.current || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      input.current?.focus({ preventScroll: true });
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  return (
    <div ref={scroll} className="min-h-0 min-w-0 flex-1 overflow-y-auto lg:[scrollbar-gutter:stable]">
      <main className="mx-auto max-w-[1320px] space-y-5 px-4 py-6 tabular-nums sm:px-7 lg:py-9 xl:px-10">
        <header className="sticky top-0 z-10 -mt-4 flex flex-wrap items-center justify-between gap-3 bg-canvas pt-4 pb-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Problems</h1>
          <label className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-4 py-2.5 text-muted focus-within:border-accent sm:w-80">
            <SearchIcon size={17} />
            <input ref={input} type="search" placeholder="Search all problems" aria-label="Search problems" aria-keyshortcuts="/"
              value={text} onChange={event => setText(event.target.value)}
              className="min-w-0 flex-1 text-sm text-ink placeholder:text-muted focus-visible:outline-hidden" />
            {!text && <kbd className="hidden rounded border border-track px-1.5 text-xs sm:inline">/</kbd>}
          </label>
        </header>
        <Activity mode={term ? "hidden" : "visible"}><TopicList select={setProblem} /></Activity>
        {term && <Search text={term} select={setProblem} />}
        {problem !== undefined && <ProblemPanel id={problem} close={() => setProblem(undefined)} />}
      </main>
    </div>
  );
}
