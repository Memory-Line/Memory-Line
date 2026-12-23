"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm";
const button = "rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-40";
const card = "rounded-xl bg-card border border-line p-3";
const TOOK_PART: Record<string, string> = { joined: "Joined in", watched: "Watched", declined: "Declined" };

async function call(url: string, method: string, body?: unknown) {
  const r = await fetch(url, {
    method,
    ...(body instanceof FormData ? { body } : body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) window.alert(j.error || "That didn't work. Please try again.");
  return r.ok;
}

export function CareSetup() {
  const router = useRouter();
  const [f, setF] = useState({ name: "", managerName: "" });
  return (
    <form className="max-w-md space-y-3" onSubmit={async (e) => { e.preventDefault(); if (await call("/api/care/setup", "POST", f)) router.refresh(); }}>
      <h1 className="font-serif text-3xl">Set up your care home</h1>
      <p className="text-clay text-sm">This account becomes the manager. Only do this on the manager&apos;s own login.</p>
      <label className="block text-sm">Care home name<input className={input} required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label className="block text-sm">Your name<input className={input} required value={f.managerName} onChange={(e) => setF({ ...f, managerName: e.target.value })} /></label>
      <button className={`${button} bg-[#c9e6dd]`}>Create care home</button>
    </form>
  );
}

type Rec = { id: string; activityName: string; occurredAt: string; when: string; resident: string; room: string; participation: string; note: string; staff: string; archived: boolean };
type Props = {
  home: { name: string; joinCode: string; retentionMonths: number; retentionAction: string };
  members: { id: string; name: string; email: string; status: string }[];
  records: Rec[];
  trainings: { id: string; title: string; youtubeId: string | null }[];
  signoffs: { id: string; staff: string; training: string; when: string }[];
  audit: { id: string; who: string; action: string; what: string; when: string }[];
};

// datetime-local wants local time without a zone.
const local = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

export function CareManager({ home, members, records, trainings, signoffs, audit }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState("log");
  const [invite, setInvite] = useState("");
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const [edit, setEdit] = useState<Rec | null>(null);
  const [months, setMonths] = useState(home.retentionMonths);
  const [action, setAction] = useState(home.retentionAction);
  const [t, setT] = useState<{ title: string; link: string; file: File | null }>({ title: "", link: "", file: null });
  useEffect(() => setInvite(`${window.location.origin}/care/join#code=${home.joinCode}`), [home.joinCode]);

  const run = async (url: string, method: string, body?: unknown, ask?: string) => {
    if (ask && !window.confirm(ask)) return false;
    const ok = await call(url, method, body);
    if (ok) router.refresh();
    return ok;
  };
  const shown = records.filter((r) => r.archived === archived && `${r.resident} ${r.room} ${r.activityName} ${r.staff}`.toLowerCase().includes(search.toLowerCase()));
  const waiting = members.filter((m) => m.status === "pending").length;
  const downloads = (type: string) => (
    <div className="flex gap-2">
      <a className={`${button} bg-[#c9e6dd]`} href={`/api/care/export?type=${type}&format=csv`}>Download CSV</a>
      <a className={`${button} bg-[#f1d2be]`} href={`/api/care/export?type=${type}&format=pdf`}>Download PDF</a>
    </div>
  );

  return (
    <div className="space-y-3">
      <h1 className="font-serif text-3xl">{home.name}</h1>
      <div className="flex flex-wrap gap-2">
        {[["log", "Activity log"], ["staff", waiting ? `Staff (${waiting} waiting)` : "Staff"], ["training", "Training"], ["settings", "Settings and history"]].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full border px-4 py-2 text-sm font-semibold ${tab === k ? "bg-[#c9e6dd] border-[#7bb08f]" : "bg-card border-line"}`}>{label}</button>
        ))}
      </div>

      {tab === "log" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input className={`${input} max-w-xs`} placeholder="Search resident, room, activity or staff" value={search} onChange={(e) => setSearch(e.target.value)} />
            <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} />Show archived</label>
            {downloads("activity")}
          </div>
          {edit && (
            <form className={`${card} space-y-2`} onSubmit={async (e) => {
              e.preventDefault();
              const { id, activityName, occurredAt, resident, room, participation, note } = edit;
              if (await run(`/api/care/records/${id}`, "PATCH", { activityName, occurredAt, resident, room, participation, note })) setEdit(null);
            }}>
              <div className="font-semibold text-sm">Edit record</div>
              <input className={input} required value={edit.activityName} onChange={(e) => setEdit({ ...edit, activityName: e.target.value })} />
              <input className={input} type="datetime-local" required value={local(edit.occurredAt)} onChange={(e) => e.target.value && setEdit({ ...edit, occurredAt: new Date(e.target.value).toISOString() })} />
              <input className={input} required value={edit.resident} onChange={(e) => setEdit({ ...edit, resident: e.target.value })} />
              <input className={input} required value={edit.room} onChange={(e) => setEdit({ ...edit, room: e.target.value })} />
              <select className={input} value={edit.participation} onChange={(e) => setEdit({ ...edit, participation: e.target.value })}>
                {Object.entries(TOOK_PART).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <div className="text-xs font-semibold">Activities only. Please don&apos;t write health or care details.</div>
              <textarea className={input} rows={2} maxLength={300} value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} />
              <div className="flex gap-2"><button className={`${button} bg-[#c9e6dd]`}>Save changes</button><button type="button" className="text-sm underline" onClick={() => setEdit(null)}>Cancel</button></div>
            </form>
          )}
          {shown.map((r) => (
            <div key={r.id} className={`${card} text-sm`}>
              <div className="font-semibold">{r.resident}, room {r.room}: {TOOK_PART[r.participation]}</div>
              <div>{r.activityName}</div>
              <div className="text-clay">{r.when}, logged by {r.staff}</div>
              {r.note && <div className="mt-1">{r.note}</div>}
              <div className="flex gap-3 mt-2 text-xs underline">
                <button onClick={() => setEdit(r)}>Edit</button>
                <button onClick={() => run(`/api/care/records/${r.id}`, "PATCH", { archived: !r.archived })}>{r.archived ? "Restore" : "Archive"}</button>
                <button className="text-red-700" onClick={() => run(`/api/care/records/${r.id}`, "DELETE", undefined, "Delete this record for good? This cannot be undone.")}>Delete</button>
              </div>
            </div>
          ))}
          {shown.length === 0 && <div className={`${card} text-sm text-clay`}>Nothing to show.</div>}
        </>
      )}

      {tab === "staff" && (
        <>
          <div className={`${card} text-sm`}>
            <div className="font-semibold">Invite staff</div>
            <div className="mt-1">Join code: <span className="font-semibold tracking-widest select-all">{home.joinCode}</span></div>
            <div className="break-all select-all text-clay">{invite}</div>
            <div className="flex gap-2 mt-2">
              <button className={`${button} bg-[#c9e6dd]`} onClick={() => navigator.clipboard.writeText(invite)}>Copy invite link</button>
              <button className={`${button} border border-line`} onClick={() => run("/api/care/members", "POST", { action: "new-code" }, "Make a new code? The old code and link will stop working.")}>New code</button>
            </div>
          </div>
          {members.map((m) => (
            <div key={m.id} className={`${card} text-sm flex flex-wrap items-center justify-between gap-2`}>
              <div><div className="font-semibold">{m.name}</div><div className="text-clay">{m.email}</div></div>
              <div className="flex gap-2">
                {m.status === "pending" && <button className={`${button} bg-[#c9e6dd]`} onClick={() => run("/api/care/members", "POST", { action: "approve", id: m.id })}>Approve</button>}
                <button className={`${button} border border-line text-red-700`} onClick={() => run("/api/care/members", "POST", { action: "remove", id: m.id }, `Remove ${m.name}? They lose access straight away.`)}>Remove</button>
              </div>
            </div>
          ))}
          {members.length === 0 && <div className={`${card} text-sm text-clay`}>No staff yet.</div>}
        </>
      )}

      {tab === "training" && (
        <>
          <form className={`${card} space-y-2 text-sm`} onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = new FormData();
            data.set("title", t.title); data.set("link", t.link);
            if (t.file) data.set("file", t.file);
            if (await run("/api/care/training", "POST", data)) { setT({ title: "", link: "", file: null }); form.reset(); }
          }}>
            <div className="font-semibold">Add training</div>
            <input className={input} required placeholder="Title" value={t.title} onChange={(e) => setT({ ...t, title: e.target.value })} />
            <input className={input} placeholder="YouTube link (for a video)" value={t.link} onChange={(e) => setT({ ...t, link: e.target.value })} />
            <div className="text-clay">or a file (PDF, Word, PowerPoint or picture, up to 4 MB)</div>
            <input type="file" accept=".pdf,.docx,.pptx,.png,.jpg" onChange={(e) => setT({ ...t, file: e.target.files?.[0] ?? null })} />
            <div><button className={`${button} bg-[#c9e6dd]`}>Add</button></div>
          </form>
          <Link href="/dashboard/care/training" className="inline-block text-sm underline">See it as staff do</Link>
          {trainings.map((x) => (
            <div key={x.id} className={`${card} text-sm flex items-center justify-between gap-2`}>
              <div>{x.title} <span className="text-clay">({x.youtubeId ? "video" : "file"}, {signoffs.filter((s) => s.training === x.title).length} signed)</span></div>
              <button className="text-xs underline text-red-700" onClick={() => run(`/api/care/training/${x.id}`, "DELETE", undefined, "Take this training off the staff list? Sign-offs already made are kept.")}>Remove</button>
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-2"><div className="font-semibold text-sm">Training record</div>{downloads("training")}</div>
          {signoffs.map((s) => <div key={s.id} className={`${card} text-sm`}><span className="font-semibold">{s.staff}</span>: {s.training} <span className="text-clay">({s.when})</span></div>)}
          {signoffs.length === 0 && <div className={`${card} text-sm text-clay`}>Nobody has signed anything off yet.</div>}
        </>
      )}

      {tab === "settings" && (
        <>
          <div className={`${card} text-sm space-y-2`}>
            <div className="font-semibold">How long to keep activity records</div>
            <select className={input} value={months} onChange={(e) => setMonths(Number(e.target.value))}>
              {[0, 6, 12, 24, 36, 72, 96].map((m) => <option key={m} value={m}>{m ? `${m} months` : "Keep until I remove them"}</option>)}
            </select>
            {months > 0 && (
              <select className={input} value={action} onChange={(e) => setAction(e.target.value)}>
                <option value="archive">Then archive them</option>
                <option value="delete">Then delete them for good</option>
              </select>
            )}
            <button className={`${button} bg-[#c9e6dd]`} onClick={() => run("/api/care/settings", "PUT", { retentionMonths: months, retentionAction: action },
              months && action === "delete" ? `Records older than ${months} months will be deleted for good, starting now. Continue?` : undefined)}>Save</button>
          </div>
          <div className={`${card} text-sm`}>
            <div className="font-semibold mb-1">History (latest 100)</div>
            {audit.map((a) => <div key={a.id} className="border-t border-line py-1">{a.when}: <span className="font-semibold">{a.who}</span> {a.action} {a.what}</div>)}
          </div>
        </>
      )}
    </div>
  );
}
