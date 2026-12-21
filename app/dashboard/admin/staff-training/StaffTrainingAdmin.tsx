"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import StaffLink from "./StaffLink";
import RemoveRow from "./RemoveRow";

type Training = { id: string; slug: string; tab: string; course: string; videos: { title: string; youtubeId: string }[] };
type Row = { id: string; trainingId: string | null; initials: string; date: string; time: string };
type Draft = { tab: string; course: string; videos: { title: string; link: string }[] };

const toDraft = (t: Training): Draft => ({
  tab: t.tab,
  course: t.course,
  videos: t.videos.map((v) => ({ title: v.title, link: `https://www.youtube.com/watch?v=${v.youtubeId}` })),
});

export default function StaffTrainingAdmin({ trainings, signoffs }: { trainings: Training[]; signoffs: Row[] }) {
  const router = useRouter();
  // Every tab starts closed: nothing inside shows until a tab is tapped, and tapping it again closes it.
  const [activeId, setActiveId] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);

  const t = trainings.find((x) => x.id === activeId);
  const draft: Draft | null = t ? drafts[t.id] ?? toDraft(t) : null;
  const setDraft = (d: Draft) => t && setDrafts({ ...drafts, [t.id]: d });
  const rows = t ? signoffs.filter((r) => r.trainingId === t.id) : [];

  async function save() {
    if (!t || !draft) return;
    setBusy(true); setMsg(null);
    const r = await fetch(`/api/admin/staff-training/trainings/${t.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: j.error || "Could not save. Please try again." });
    const next = { ...drafts }; delete next[t.id]; setDrafts(next);
    setMsg({ ok: true, text: "Saved." });
    router.refresh();
  }

  async function addTab() {
    setBusy(true); setMsg(null);
    const r = await fetch("/api/admin/staff-training/trainings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tab: newName }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: j.error || "Could not add the tab." });
    setNewName(""); setAdding(false); setActiveId(j.id); router.refresh();
  }

  const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm";
  return (
    <div className="mt-4">
      <div role="tablist" className="flex flex-wrap gap-2">
        {trainings.map((x) => (
          <button key={x.id} role="tab" aria-selected={x.id === t?.id} onClick={() => { setActiveId(x.id === activeId && !adding ? "" : x.id); setAdding(false); setMsg(null); }}
            className={`rounded-full px-4 py-2 text-sm font-semibold border ${x.id === t?.id && !adding ? "bg-[#c9e6dd] border-[#7bb08f]" : "bg-card border-line"}`}>{x.tab}</button>
        ))}
        <button onClick={() => { setAdding(!adding); setActiveId(""); setMsg(null); }} className={`rounded-full px-4 py-2 text-sm font-semibold border border-dashed ${adding ? "bg-[#f1d2be] border-[#e8b98f]" : "bg-card border-line"}`}>+ Add tab</button>
      </div>

      {adding && (
        <div className="rounded-xl bg-card border border-line p-3 mt-3">
          <div className="font-semibold text-sm">Name the new tab</div>
          <div className="flex gap-2 mt-2">
            <input className={input} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="For example: First Aid" maxLength={40} />
            <button onClick={addTab} disabled={busy || !newName.trim()} className="rounded-lg bg-[#c9e6dd] px-4 py-2 text-sm font-semibold disabled:opacity-40">Add</button>
          </div>
        </div>
      )}

      {!adding && t && draft && (
        <div className="mt-3 space-y-3">
          <div className="rounded-xl bg-card border border-line p-3">
            <div className="font-semibold text-sm">Videos for this tab</div>
            <label className="block text-xs text-clay mt-2">Tab name</label>
            <input className={input} value={draft.tab} maxLength={40} onChange={(e) => setDraft({ ...draft, tab: e.target.value })} />
            <label className="block text-xs text-clay mt-2">Title (shown to staff and in the report)</label>
            <input className={input} value={draft.course} maxLength={120} onChange={(e) => setDraft({ ...draft, course: e.target.value })} />
            <div className="text-xs text-clay mt-3">Staff watch the videos in this order. Paste each YouTube link; leave the video name blank to use YouTube's.</div>
            {draft.videos.map((v, i) => (
              <div key={i} className="flex flex-col sm:flex-row gap-2 mt-2">
                <input className={input} placeholder="YouTube link" value={v.link} onChange={(e) => setDraft({ ...draft, videos: draft.videos.map((x, j) => (j === i ? { ...x, link: e.target.value } : x)) })} />
                <input className={`${input} sm:w-56`} placeholder="Video name" value={v.title} onChange={(e) => setDraft({ ...draft, videos: draft.videos.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} />
                <div className="flex gap-1">
                  <button title="Move up" disabled={i === 0} onClick={() => { const a = [...draft.videos]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; setDraft({ ...draft, videos: a }); }} className="rounded-lg border border-line px-2 disabled:opacity-30">↑</button>
                  <button title="Take this link out of the list (saved when you press Save)" onClick={() => setDraft({ ...draft, videos: draft.videos.filter((_, j) => j !== i) })} className="rounded-lg border border-line px-2 text-red-700">✕</button>
                </div>
              </div>
            ))}
            <div className="flex items-center gap-2 mt-3">
              <button onClick={() => setDraft({ ...draft, videos: [...draft.videos, { title: "", link: "" }] })} className="rounded-lg bg-[#f1d2be] px-3 py-2 text-sm font-semibold">+ Add video link</button>
              <button onClick={save} disabled={busy} className="rounded-lg bg-[#7bb08f] text-white px-4 py-2 text-sm font-semibold disabled:opacity-40">{busy ? "Saving…" : "Save"}</button>
              {msg && <span className={`text-sm ${msg.ok ? "text-green-800" : "text-red-700"}`}>{msg.text}</span>}
            </div>
          </div>

          <div className="rounded-xl bg-card border border-line p-3 text-sm">
            <div className="font-semibold">Link for staff</div>
            <StaffLink path={`/staff-training/${t.slug}`} />
            {t.videos.length === 0 && <div className="mt-1 text-clay">No videos saved yet, so staff will see "not ready" until you add and save some.</div>}
          </div>

          <div className="flex items-center justify-between">
            <div className="text-sm">{rows.length} signed</div>
            <div className="flex gap-2">
              <a href={`/dashboard/admin/staff-training/demo?t=${t.id}`} target="_blank" rel="noreferrer" className="rounded-lg bg-[#f1d2be] px-3 py-2 text-sm font-semibold">Demo (no restrictions)</a>
              <a href={`/api/admin/staff-training?training=${t.id}`} className="rounded-lg bg-[#c9e6dd] px-3 py-2 text-sm font-semibold">Download spreadsheet</a>
            </div>
          </div>
          <div className="rounded-xl bg-card border border-line overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-clay border-b border-line"><th className="p-2.5">Initials</th><th className="p-2.5">Date</th><th className="p-2.5">Time</th><th className="p-2.5"></th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0">
                    <td className="p-2.5 font-semibold tracking-wider">{r.initials}</td><td className="p-2.5">{r.date}</td><td className="p-2.5">{r.time}</td>
                    <td className="p-2.5 text-right"><RemoveRow id={r.id} initials={r.initials} /></td>
                  </tr>
                ))}
                {rows.length === 0 && <tr><td className="p-3 text-clay" colSpan={4}>Nobody has signed yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
