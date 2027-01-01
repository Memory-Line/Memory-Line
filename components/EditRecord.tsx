"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type EditableRecord = { id: string; activityName: string; occurredAt: string; resident: string; room: string; note: string };

const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm";
const local = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

// "Edit" on a recorded activity. Staff can correct their own entries; the manager can also correct who it was for.
export default function EditRecord({ record, manager, onClose }: { record: EditableRecord; manager: boolean; onClose?: () => void }) {
  const router = useRouter();
  const [form, setForm] = useState<EditableRecord | null>(onClose ? record : null);
  const close = () => (onClose ? onClose() : setForm(null));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!form) return <button type="button" className="underline text-xs" onClick={() => { setError(""); setForm(record); }}>Edit or add to this entry</button>;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setBusy(true); setError("");
    const { id, activityName, occurredAt, resident, room, note } = form;
    const r = await fetch(`/api/care/records/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ activityName, occurredAt, resident, room, note }) }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError((await r?.json().catch(() => null))?.error ?? "That didn't save. Please try again.");
    close();
    router.refresh();
  }

  return (
    <form onSubmit={save} className="mt-2 space-y-2 rounded-xl border-2 border-[#111] bg-white p-3 max-w-[560px]">
      <label className="block text-sm">Activity<input className={input} required maxLength={150} value={form.activityName} onChange={(e) => setForm({ ...form, activityName: e.target.value })} /></label>
      <label className="block text-sm">Date and time<input className={input} type="datetime-local" required value={local(form.occurredAt)} onChange={(e) => e.target.value && setForm({ ...form, occurredAt: new Date(e.target.value).toISOString() })} /></label>
      {manager && (
        <>
          <label className="block text-sm">Resident<input className={input} required maxLength={80} value={form.resident} onChange={(e) => setForm({ ...form, resident: e.target.value })} /></label>
          <label className="block text-sm">Room<input className={input} required maxLength={20} value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} /></label>
        </>
      )}
      <label className="block text-sm">Notes<textarea className={input} rows={3} maxLength={300} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
      <div className="text-xs font-semibold">Activities only. Please don&apos;t write health or care details.</div>
      <div className="flex gap-3 items-center">
        <button disabled={busy} className="rounded-lg bg-[#2F7A63] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Save changes</button>
        <button type="button" className="underline text-sm" onClick={close}>Cancel</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </form>
  );
}
