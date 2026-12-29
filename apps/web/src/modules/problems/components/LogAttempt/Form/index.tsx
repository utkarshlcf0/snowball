import type { Assistance, Hiccups, LogAttemptRequest, ProblemDetailResponse } from "@snowball/shared";
import { useState } from "react";
import Dialog from "@/modules/common/Dialog";
import type { Pending } from "../../../pending";

export type Problem = Pick<ProblemDetailResponse, "id" | "title" | "attemptCount">;
export type Ratings = Omit<LogAttemptRequest, "id">;

type Props = {
  problem: Problem;
  pending?: Pending;
  storageError: boolean;
  busy: boolean;
  close: () => void;
  save: (ratings: Ratings) => void;
  retry: () => void;
  discard: () => void;
};

function Choices<T extends string>({ label, options, value, select }: {
  label: string; options: Record<T, string>; value?: T; select: (value: T) => void;
}) {
  return (
    <fieldset className="grid grid-cols-[1fr_1fr_1.3fr] gap-2 sm:grid-cols-3">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      {(Object.keys(options) as T[]).map(key => (
        <label key={key} className="flex cursor-pointer items-center justify-center rounded-xl border border-track py-3 text-center text-xs sm:text-sm text-subtle hover:bg-line has-checked:border-accent has-checked:bg-tint has-checked:text-highlight has-focus-visible:outline-2 has-focus-visible:outline-accent">
          <input className="sr-only focus-visible:outline-hidden" type="radio" name={label} value={key} checked={key === value} onChange={() => select(key)} />
          {options[key]}
        </label>
      ))}
    </fieldset>
  );
}

export default function Form({ problem, pending, storageError, busy, close, save, retry, discard }: Props) {
  const [assistance, setAssistance] = useState<Assistance>();
  const [hiccups, setHiccups] = useState<Hiccups>();
  const [notes, setNotes] = useState("");
  const action = problem.attemptCount ? "Log revision" : "Log solve";
  const ready = !busy && assistance && hiccups;
  return (
    <Dialog title={pending && !busy ? "Pending attempt" : action} close={close} locked={busy}>
      <p className="mt-2 wrap-anywhere text-sm text-muted">{problem.title}</p>
      {storageError && <p role="alert" className="mt-4 text-sm text-rose-300">Can’t access browser storage. Check storage permissions and try again.</p>}
      {pending ? (
        <div className="mt-5 space-y-4 text-sm">
          {busy ? <p role="status">Saving…</p> : (
            <>
              <p role="alert">{pending.rejected ? "The server rejected this attempt. Discard it to log a new one." : "Save unconfirmed. Retry safely without creating a duplicate."}</p>
              {pending.body.notes && <p className="whitespace-pre-wrap wrap-anywhere text-muted">{pending.body.notes}</p>}
              {pending.rejected ? <button className="primary" onClick={discard}>Discard rejected attempt</button> :
                <button className="primary" onClick={retry}>Retry save</button>}
            </>
          )}
        </div>
      ) : (
        <form className="mt-6 space-y-5"
          onKeyDown={e => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              e.currentTarget.requestSubmit();
            }
          }}
          onSubmit={e => {
            e.preventDefault();
            if (ready && assistance && hiccups) save({ assistance, hiccups, notes: notes.trim() || undefined });
          }}>
          <fieldset disabled={busy} className="space-y-5">
            <Choices<Assistance> label="Assistance" options={{ NONE: "None", HINT: "Hint", SOLUTION: "Saw solution" }} value={assistance} select={setAssistance} />
            <Choices<Hiccups> label="Hiccups" options={{ NONE: "None", MINOR: "Minor", MAJOR: "Major" }} value={hiccups} select={setHiccups} />
            <label className="block text-sm font-medium">Notes <span className="font-normal text-muted">(optional)</span>
              <textarea className="mt-2 block min-h-24 max-h-[40dvh] resize-y w-full rounded-xl border border-track bg-canvas p-3 font-normal focus:border-accent focus-visible:outline-hidden" value={notes} onChange={e => setNotes(e.target.value)} />
            </label>
          </fieldset>
          <div className="flex items-center justify-end gap-5">
            <button type="button" className="text-sm text-muted hover:text-ink" disabled={busy} onClick={close}>Cancel</button>
            <button className="primary" disabled={!ready}>{busy ? "Saving…" : "Save"}
              <kbd className="hidden text-xs opacity-75 sm:inline">{navigator.platform.includes("Mac") ? "⌘" : "Ctrl"} ↵</kbd>
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
