import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { DashboardResponse } from "@snowball/shared";
import { formatDate } from "@/modules/common/dates";
import { calendarWeeks } from "./calendar";

const shades = ["#27272A", "#66320F", "#AD4D0C", "#FF6B00", "#FF914D"];
const moves = new Map([["ArrowLeft", -7], ["ArrowRight", 7], ["ArrowUp", -1], ["ArrowDown", 1]]);

type Props = Pick<DashboardResponse, "heatmap"> & { today: string; open: (date: string) => void };

export default function Heatmap({ heatmap, today, open }: Props) {
  const scroll = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(today);
  const [tip, setTip] = useState<{ date: string; x: number; y: number }>();
  const weeks = calendarWeeks(today);
  const counts = new Map(heatmap.map(day => [day.date, day]));

  useLayoutEffect(() => {
    const area = scroll.current!;
    area.scrollLeft = area.scrollWidth;
    // Suppress partial month names at the edges of the horizontal scroller.
    const months = new IntersectionObserver(entries => {
      for (const entry of entries) {
        (entry.target as HTMLElement).style.visibility = entry.intersectionRatio < 0.99 ? "hidden" : "visible";
      }
    }, { root: area, threshold: 0.99 });
    area.querySelectorAll("time").forEach(label => months.observe(label));
    function hide() { setTip(undefined); }
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      months.disconnect();
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [today]);

  function show(date: string, target: HTMLElement) {
    const rect = target.getBoundingClientRect();
    const x = Math.max(103, Math.min(innerWidth - 103, rect.left + rect.width / 2));
    setTip({ date, x, y: rect.top < 78 ? rect.bottom + 8 : rect.top - 72 });
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Escape") setTip(undefined);
    const move = moves.get(event.key);
    if (!move) return;
    event.preventDefault();
    const buttons = scroll.current!.querySelectorAll("button");
    const index = Array.from(buttons).indexOf(event.currentTarget);
    buttons[index + move]?.focus();
  }

  function summary(date: string) {
    const count = counts.get(date);
    return (count?.solved ?? 0) + " solved · " + (count?.revisions ?? 0) + " revised";
  }

  return (
    <section className="panel">
      <header className="mb-4 flex items-center justify-between">
        <h2 className="heading">Activity</h2>
        <span className="text-xs text-muted sm:text-sm">Last 365 days</span>
      </header>
      <div className="flex text-xs text-muted">
        <div className="mr-2 grid grid-rows-7 items-center pt-6 pb-1">
          {["Mon", "", "Wed", "", "Fri", "", "Sun"].map((day, i) => <span key={i}>{day}</span>)}
        </div>
        <div ref={scroll} className="flex-1 overflow-x-auto pb-1 [scrollbar-width:none]" aria-label="Daily activity">
          <div className="grid min-w-[848px] grid-cols-53">
            {weeks.map((week, i) => {
              const first = week.find(date => date?.endsWith("-01"));
              return (
                <div key={i} className="min-w-0">
                  <div className="h-6 pl-0.5">
                    {first && i < 52 && <time className="inline-block" dateTime={first}>{formatDate(first, { month: "short" })}</time>}
                  </div>
                  {week.map((date, row) => {
                    if (!date) return <div key={row} className="aspect-square" />;
                    const day = counts.get(date);
                    const total = day ? day.solved + day.revisions : 0;
                    return (
                      <button key={date} aria-label={date + ", " + summary(date)}
                        aria-current={date === today ? "date" : undefined}
                        className="group block aspect-square w-full rounded-[4px] p-[1.5px] focus-visible:-outline-offset-2 focus-visible:outline-ink"
                        tabIndex={date === selected ? 0 : -1} onKeyDown={navigate}
                        onMouseEnter={e => show(date, e.currentTarget)} onMouseLeave={() => setTip(undefined)}
                        onFocus={e => { setSelected(date); show(date, e.currentTarget); }} onBlur={() => setTip(undefined)}
                        onClick={() => { setSelected(date); setTip(undefined); open(date); }}>
                        <span className={"block size-full rounded-[3px] group-focus-visible:border-0 " +
                          (selected === date ? "border-2 border-ink" : "group-hover:border group-hover:border-ink")}
                          style={{ background: shades[Math.min(total, 4)] }} />
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <footer className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <span>{heatmap.length} active {heatmap.length === 1 ? "day" : "days"}</span>
        <span className="flex items-center gap-1.5">Less {shades.map(color =>
          <span key={color} className="size-3 rounded-[3px]" style={{ background: color }} />)} More</span>
      </footer>
      {tip && <div role="tooltip" style={{ left: tip.x, top: tip.y }}
        className="pointer-events-none fixed z-10 w-48 -translate-x-1/2 rounded-xl border border-track bg-[#202020] p-3 text-center text-xs text-subtle shadow-lg">
        <b className="mb-1 block text-ink">{formatDate(tip.date, { dateStyle: "long" })}</b>{summary(tip.date)}
      </div>}
    </section>
  );
}
