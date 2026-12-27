"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, StickyNote } from "lucide-react";

export type DayNote = { id: string; day: number; text: string; done: boolean };

// This month's notes, and saving changes to them.
export function useDayNotes(enabled: boolean, calendar: string, year: number, month: number) {
  const [notes, setNotes] = useState<DayNote[]>([]);
  const load = useCallback(async () => {
    if (!enabled) return;
    const res = await fetch(`/api/calendar-day-notes?calendar=${calendar}&year=${year}&month=${month}`).catch(() => null);
    const data = res?.ok ? await res.json().catch(() => null) : null;
    setNotes(data?.notes ?? []);
  }, [enabled, calendar, year, month]);
  useEffect(() => { setNotes([]); load(); }, [load]);

  const send = async (method: "POST" | "PATCH" | "DELETE", body: unknown) => {
    const res = await fetch("/api/calendar-day-notes", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    if (!res?.ok) window.alert((await res?.json().catch(() => null))?.error ?? "That didn't save. Please try again.");
    await load();
    return !!res?.ok;
  };

  return {
    forDay: (day: number) => notes.filter((n) => n.day === day),
    add: (day: number, text: string) => send("POST", { calendar, year, month, day, text }),
    tick: (id: string, done: boolean) => send("PATCH", { id, done }),
    remove: (id: string) => send("DELETE", { id }),
  };
}

// The little notepad in the corner of a date. Shows how many notes are still to do, or a tick when all are done.
export function DayNoteButton({ notes, label, onClick }: { notes: DayNote[]; label: string; onClick: () => void }) {
  const open = notes.filter((n) => !n.done).length;
  const allDone = notes.length > 0 && open === 0;
  return (
    <button
      type="button"
      className="cal-no-print"
      onClick={onClick}
      aria-label={`Notes for ${label}${open ? `, ${open} to do` : allDone ? ", all done" : ""}`}
      title="Notes"
      style={{
        position: "absolute", top: 3, right: 3, zIndex: 2, display: "flex", alignItems: "center", gap: 2,
        border: "1px solid " + (notes.length ? "#111" : "#EAE4D6"), borderRadius: 7, padding: "2px 4px", cursor: "pointer",
        background: open ? "#F2E2B8" : allDone ? "#C9E6DD" : "#fff", color: "#3F3237", fontSize: 10, fontWeight: 700, lineHeight: 1,
      }}
    >
      {allDone ? <Check size={12} aria-hidden="true" /> : <StickyNote size={12} aria-hidden="true" />}
      {open > 0 && open}
    </button>
  );
}

export function DayNotePad({ title, notes, onAdd, onTick, onRemove, onClose }: {
  title: string; notes: DayNote[]; onAdd: (text: string) => Promise<boolean>; onTick: (id: string, done: boolean) => void; onRemove: (id: string) => void; onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="cal-no-print" onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(63,50,55,0.35)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 20 }}>
      <div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()} style={{ width: 460, maxWidth: "100%", maxHeight: "90vh", overflowY: "auto", background: "#fff", borderRadius: 16, border: "2px solid #111", padding: 18, color: "#3F3237" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <p style={{ fontFamily: "Georgia, serif", fontSize: 19, margin: 0 }}>{title}</p>
          <button type="button" onClick={onClose} aria-label="Close" style={{ border: "none", background: "none", fontSize: 20, cursor: "pointer" }}>×</button>
        </div>
        {notes.length === 0 && <p style={{ fontSize: 14, color: "#8A7A6B" }}>No notes for this day yet.</p>}
        {notes.map((n) => (
          <div key={n.id} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "8px 0", borderTop: "1px solid #EAE4D6" }}>
            <input type="checkbox" checked={n.done} onChange={(e) => onTick(n.id, e.target.checked)} aria-label={`Done: ${n.text}`} style={{ width: 20, height: 20, marginTop: 1, flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 0, fontSize: 15, overflowWrap: "anywhere", whiteSpace: "pre-wrap", textDecoration: n.done ? "line-through" : "none", color: n.done ? "#8A7A6B" : "#3F3237" }}>{n.text}</span>
            <button type="button" onClick={() => window.confirm("Delete this note?") && onRemove(n.id)} style={{ border: "none", background: "none", color: "#8A7A6B", fontSize: 12, textDecoration: "underline", cursor: "pointer" }}>Delete</button>
          </div>
        ))}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!text.trim() || busy) return;
            setBusy(true);
            if (await onAdd(text)) setText("");
            setBusy(false);
          }}
          style={{ marginTop: 10 }}
        >
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={20000} rows={3} ref={(el) => { if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight + 2}px`; } }} placeholder="Type a note" aria-label="New note" style={{ width: "100%", border: "1px solid #EAE4D6", borderRadius: 10, padding: 10, fontSize: 16, fontFamily: "inherit", resize: "none", overflow: "hidden" }} />
          <button disabled={busy || !text.trim()} style={{ marginTop: 6, border: "none", borderRadius: 10, padding: "9px 18px", background: "#2F7A63", color: "#fff", fontWeight: 700, cursor: "pointer", opacity: busy || !text.trim() ? 0.45 : 1 }}>Add note</button>
        </form>
      </div>
    </div>
  );
}
