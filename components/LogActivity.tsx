"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export const ACTIVITY_FINISHED = "activity-finished";

export type Resident = { id: string; name: string; room: string };
export type Done = { templateId: string; name: string; at: string; seconds?: number | null };

const input = "w-full rounded-lg border border-line bg-white px-3 py-3 text-base";
export const logButton = "rounded-lg border-2 border-[#111] px-4 py-3 text-base font-semibold";

// datetime-local wants local time without a zone.
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

// One form for every kind of log: the resident (or, for a group, several) and a note typed by the staff member.
export function LogForm({ activityName, seconds, when, editable, group, residents, residentId, onClose, onSaved }: {
  activityName: string; seconds?: number | null; when?: string; editable?: boolean; group?: boolean;
  residents: Resident[]; residentId?: string; onClose: () => void; onSaved?: () => void;
}) {
  const [name, setName] = useState(activityName);
  const [at, setAt] = useState<Date | null>(null);
  const [picked, setPicked] = useState<string[]>(residentId && !group ? [residentId] : []);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // Set in the browser so the time is the tablet's own.
  useEffect(() => setAt(when ? new Date(when) : new Date()), [when]);
  if (!at) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!at) return;
    setBusy(true); setMsg(null);
    const r = await fetch("/api/care/records", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ activityName: name, occurredAt: at.toISOString(), residentIds: picked, note, durationSeconds: seconds ?? null }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: j.error || "Could not save. Please try again." });
    setPicked(residentId && !group ? [residentId] : []); setNote("");
    setMsg({ ok: true, text: j.saved > 1 ? `Saved to ${j.saved} residents.` : "Saved." });
    onSaved?.();
  }

  return (
    <form onSubmit={save} className="my-4 rounded-xl bg-white border-2 border-[#111] p-4 max-w-[560px] text-left space-y-3">
      <div className="font-serif text-xl">{group ? "Log group activity" : "Log this activity"}</div>
      {editable ? (
        <>
          <label className="block text-sm">Activity<input className={input} required maxLength={150} placeholder="For example: garden walk" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="block text-sm">Date and time<input className={input} type="datetime-local" required value={local(at)} onChange={(e) => e.target.value && setAt(new Date(e.target.value))} /></label>
        </>
      ) : (
        <div><div className="text-sm font-semibold">{name}</div><div className="text-sm text-clay">{at.toLocaleString("en-GB")}</div></div>
      )}
      {residents.length === 0 ? (
        <div className="text-sm">There are no residents yet. Ask your admin to add them on the <Link className="underline" href="/dashboard/residents">Residents</Link> page.</div>
      ) : group ? (
        <fieldset className="text-sm">
          <legend>Who took part?</legend>
          <div className="max-h-64 overflow-y-auto rounded-lg border border-line p-2">
            {residents.map((r) => (
              <label key={r.id} className="flex items-center gap-2 py-1.5">
                <input type="checkbox" className="h-5 w-5" checked={picked.includes(r.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, r.id] : picked.filter((x) => x !== r.id))} />
                {r.name}, room {r.room}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <label className="block text-sm">Resident
          <select className={input} required value={picked[0] ?? ""} onChange={(e) => setPicked(e.target.value ? [e.target.value] : [])}>
            <option value="">Choose a resident</option>
            {residents.map((r) => <option key={r.id} value={r.id}>{r.name}, room {r.room}</option>)}
          </select>
        </label>
      )}
      <label className="block text-sm">Notes<textarea className={input} rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <div className="rounded-lg bg-[#f2e2b8] px-3 py-2 text-sm font-semibold">Activities only. Please don&apos;t write health or care details.</div>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={busy || picked.length === 0} className="rounded-lg bg-[#2F7A63] px-5 py-3 font-semibold text-white disabled:opacity-40">{busy ? "Saving…" : picked.length > 1 ? `Save to ${picked.length} residents` : "Save"}</button>
        <button type="button" onClick={onClose} className="underline text-sm">Close</button>
        {msg && <span role="status" className={`text-sm ${msg.ok ? "text-green-800" : "text-red-700"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}

// The three buttons on the Residents pages.
export function LogButtons({ residents, done, residentId, onSaved }: { residents: Resident[]; done: Done[]; residentId?: string; onSaved?: () => void }) {
  const [open, setOpen] = useState<"" | "one" | "group" | "import">("");
  const [picked, setPicked] = useState<{ item: Done; group: boolean } | null>(null);
  const [search, setSearch] = useState("");
  const show = (k: typeof open) => { setPicked(null); setOpen(open === k ? "" : k); };
  const shown = done.filter((d) => d.name.toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="my-3">
      <div className="flex flex-wrap gap-2">
        {([["one", "Log an activity"], ["group", "Log group activity"], ["import", "Import activity"]] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={open === k} onClick={() => show(k)} className={`${logButton} ${open === k ? "bg-[#2F7A63] text-white" : "bg-white"}`}>{label}</button>
        ))}
      </div>
      {(open === "one" || open === "group") && (
        <LogForm key={open} activityName="" editable group={open === "group"} residents={residents} residentId={residentId} onClose={() => setOpen("")} onSaved={onSaved} />
      )}
      {open === "import" && !picked && (
        <div className="my-4 rounded-xl bg-white border-2 border-[#111] p-4 max-w-[560px]">
          <div className="font-serif text-xl mb-2">Import activity</div>
          <input className={input} aria-label="Find an activity" placeholder="Find an activity" value={search} onChange={(e) => setSearch(e.target.value)} />
          {shown.map((d) => (
            <div key={d.templateId} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2 mt-2 text-sm">
              <div><div className="font-semibold">{d.name}</div><div className="text-clay">Completed {new Date(d.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</div></div>
              <div className="flex gap-2">
                <button type="button" className="rounded-lg border-2 border-[#111] bg-[#D6EBE3] px-3 py-2 font-semibold" onClick={() => setPicked({ item: d, group: false })}>Log it</button>
                <button type="button" className="rounded-lg border border-line px-3 py-2 font-semibold" onClick={() => setPicked({ item: d, group: true })}>Log for a group</button>
              </div>
            </div>
          ))}
          {shown.length === 0 && <div className="text-sm text-clay mt-3">Nothing completed in the last 30 days.</div>}
        </div>
      )}
      {open === "import" && picked && (
        <LogForm key={picked.item.templateId + picked.group} activityName={picked.item.name} seconds={picked.item.seconds} when={picked.item.at} group={picked.group} residents={residents} residentId={residentId} onClose={() => setPicked(null)} onSaved={onSaved} />
      )}
    </div>
  );
}

// Under a game, for care home members only: the two log buttons appear when the game says it is finished;
// for activities that can't tell (colouring, for example), "We've finished" brings them up.
export default function LogActivity({ activityName, templateId, residents }: { activityName: string; templateId: string; residents: Resident[] }) {
  const [finished, setFinished] = useState(false);
  const [open, setOpen] = useState<"" | "one" | "group">("");
  // Timed from opening the activity to finishing it. A page left open for hours isn't counted.
  const started = useRef(Date.now());
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    if (!finished) return;
    const s = Math.round((Date.now() - started.current) / 1000);
    const taken = s > 0 && s <= 14400 ? s : null;
    setSeconds(taken);
    fetch("/api/care/done", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ templateId, seconds: taken }) }).catch(() => {});
  }, [finished, templateId]);
  useEffect(() => {
    const done = () => setFinished(true);
    window.addEventListener(ACTIVITY_FINISHED, done);
    return () => window.removeEventListener(ACTIVITY_FINISHED, done);
  }, []);
  if (!finished) {
    return (
      <div className="my-4 flex justify-center">
        <button type="button" onClick={() => setFinished(true)} className="text-sm underline text-clay">We&apos;ve finished this activity</button>
      </div>
    );
  }
  return (
    <div className="my-4 flex flex-col items-center">
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => setOpen("one")} className={`${logButton} ${open === "one" ? "bg-[#2F7A63] text-white" : "bg-white"}`}>Log this activity</button>
        <button type="button" onClick={() => setOpen("group")} className={`${logButton} ${open === "group" ? "bg-[#2F7A63] text-white" : "bg-white"}`}>Log group activity</button>
      </div>
      {open && <LogForm key={open} activityName={activityName} seconds={seconds} group={open === "group"} residents={residents} onClose={() => setOpen("")} />}
    </div>
  );
}
