"use client";

import { useEffect, useState } from "react";

import { ACTIVITY_FINISHED } from "@/components/LogActivity";

// Shown to care home members only. The "Log this activity" button appears when the game says it is finished;
// for activities that can't tell (colouring, for example), "We've finished" brings it up.
export default function LogActivity({ activityName, always }: { activityName: string; always?: boolean }) {
  const [finished, setFinished] = useState(!!always);
  const [at, setAt] = useState<Date | null>(null);
  const [name, setName] = useState(activityName);
  const [f, setF] = useState({ resident: "", room: "", participation: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const done = () => setFinished(true);
    window.addEventListener(ACTIVITY_FINISHED, done);
    return () => window.removeEventListener(ACTIVITY_FINISHED, done);
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!at) return;
    setBusy(true); setMsg(null);
    const r = await fetch("/api/care/records", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ activityName: name, occurredAt: at.toISOString(), ...f }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: j.error || "Could not save. Please try again." });
    setF({ resident: "", room: "", participation: "", note: "" });
    setMsg({ ok: true, text: "Saved. Add another resident, or close." });
  }

  const input = "w-full rounded-lg border border-line bg-white px-3 py-3 text-base";
  if (!at) {
    return (
      <div className="my-4 flex justify-center">
        {finished ? (
          <button onClick={() => { setAt(new Date()); setMsg(null); }} className="rounded-xl bg-[#2F7A63] px-6 py-4 text-lg font-semibold text-white">Log this activity</button>
        ) : (
          <button onClick={() => setFinished(true)} className="text-sm underline text-clay">We&apos;ve finished this activity</button>
        )}
      </div>
    );
  }
  return (
    <form onSubmit={save} className="my-4 rounded-xl bg-card border border-line p-4 max-w-[560px] mx-auto text-left space-y-3">
      <div className="font-serif text-xl">Log this activity</div>
      {always ? (
        <label className="block text-sm">Activity<input className={input} required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} /></label>
      ) : (
        <div className="text-sm font-semibold">{name}</div>
      )}
      <div className="text-sm text-clay">{at.toLocaleString("en-GB")}</div>
      <label className="block text-sm">Resident&apos;s name<input className={input} required maxLength={80} autoComplete="off" value={f.resident} onChange={(e) => setF({ ...f, resident: e.target.value })} /></label>
      <label className="block text-sm">Room number<input className={input} required maxLength={20} autoComplete="off" value={f.room} onChange={(e) => setF({ ...f, room: e.target.value })} /></label>
      <div className="text-sm">How did they take part?
        <div className="flex flex-wrap gap-2 mt-1">
          {([["joined", "Joined in"], ["watched", "Watched"], ["declined", "Declined"]] as const).map(([k, label]) => (
            <button type="button" key={k} aria-pressed={f.participation === k} onClick={() => setF({ ...f, participation: k })}
              className={`rounded-full border px-4 py-2 font-semibold ${f.participation === k ? "bg-[#c9e6dd] border-[#2F7A63]" : "bg-white border-line"}`}>{label}</button>
          ))}
        </div>
      </div>
      <div className="rounded-lg bg-[#f2e2b8] px-3 py-2 text-sm font-semibold">Activities only. Please don&apos;t write health or care details.</div>
      <label className="block text-sm">Note (optional)<textarea className={input} rows={2} maxLength={300} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={busy || !f.participation} className="rounded-lg bg-[#2F7A63] px-5 py-3 font-semibold text-white disabled:opacity-40">{busy ? "Saving…" : "Save"}</button>
        <button type="button" onClick={() => setAt(null)} className="underline text-sm">Close</button>
        {msg && <span className={`text-sm ${msg.ok ? "text-green-800" : "text-red-700"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}
