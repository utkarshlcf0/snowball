import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

export default function Dialog({ title, close, children, locked = false, panel = false }: {
  title: string;
  locked?: boolean;
  panel?: boolean;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  useEffect(() => {
    const dialog = ref.current!;
    // Avoid compounding full-strength backdrops when opening a dialog from another.
    dialog.toggleAttribute("data-stacked", !!document.querySelector("dialog:modal"));
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} aria-label={title} onCancel={event => { event.preventDefault(); if (!locked) close(); }}
      onPointerDown={event => { pressedOutside.current = event.target === event.currentTarget; }}
      onClick={event => { if (!locked && pressedOutside.current && event.target === event.currentTarget) close(); }}
      className={panel
        ? "inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-[min(32rem,100vw)] max-w-none overscroll-contain border-l border-line bg-surface text-ink shadow-2xl backdrop:bg-black/60"
        : "m-auto max-h-[85dvh] w-[min(34rem,92vw)] overscroll-contain rounded-2xl border border-line bg-surface text-ink shadow-2xl backdrop:bg-black/70"}>
      <div className={panel ? "flex min-h-full flex-col px-5 sm:px-7" : "p-5 sm:p-6"}>
        <header className={"flex items-start justify-between gap-4 " + (panel ? "sticky top-0 z-10 bg-surface pt-5 pb-2 sm:pt-7" : "")}>
          <h2 className="max-h-[30dvh] overflow-y-auto text-xl font-semibold wrap-anywhere">{title}</h2>
          <button className="icon-button -mt-1" disabled={locked} aria-label="Close" onClick={close}><X size={18} /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
