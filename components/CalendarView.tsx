"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import Image from "next/image";
import { OCCASIONS, OCCASION_LINKS_VISIBLE, isOccasionLive, occasionHref, occasionLabelFor, occasionSlug } from "@/lib/occasions";
import { occasionsForYear } from "@/lib/ukCalendar";
import MonthPrint from "@/components/MonthPrint";
import { parseNoteLines, serialiseNoteLines, noteIsEmpty, type NoteLine } from "@/lib/noteLines";
import RotaControl from "@/components/RotaControl";
import { DayNoteButton, DayNotePad, useDayNotes } from "@/components/DayNotes";
import { rotaLabelFor, type RotaConfig } from "@/lib/rota";


type CustomEvent = {
  id: string;
  year: number;
  month: number; // 0-11
  day: number;
  title: string;
  time: string | null;
};

// A single shape used for rendering, whichever source an event came from.
type DisplayEvent = {
  key: string;
  day: number;
  label: string;
  time?: string | null;
  link: string | null;
  custom: boolean;
  rota?: boolean; // from the weekly rota layer: shown, but not editable here
  id?: string;
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// One colour per weekday column, matching the reference design
const WEEKDAY_COLORS = [
  "#F1D2BE", // Monday - terracotta
  "#DFD5EC", // Tuesday - lavender
  "#CFE3F2", // Wednesday - blue
  "#F2E2B8", // Thursday - gold
  "#C9E6DD", // Friday - teal
  "#D8E7CB", // Saturday - mint green
  "#F2D6DA", // Sunday - pink
];

// Same palette, with a readable text colour for each. Indexed by weekday
// (0 = Monday … 6 = Sunday) so every event tab on a given day always matches
// that day's own column colour, instead of cycling through the palette by
// the event's position in the list.
const TAB_COLORS = [
  { bg: "#F1D2BE", text: "#6B3F24" },
  { bg: "#DFD5EC", text: "#4A3B63" },
  { bg: "#CFE3F2", text: "#1F4E66" },
  { bg: "#F2E2B8", text: "#6B5723" },
  { bg: "#C9E6DD", text: "#295044" },
  { bg: "#D8E7CB", text: "#3B5A2A" },
  { bg: "#F2D6DA", text: "#7A3A44" },
];

// Font colours for the notes box.
const NOTE_COLOURS = [
  { name: "Black", value: "#3F3237" },
  { name: "Red", value: "#C0392B" },
  { name: "Orange", value: "#C9722B" },
  { name: "Green", value: "#2F7A4B" },
  { name: "Blue", value: "#2F5FA8" },
  { name: "Purple", value: "#6B4A9B" },
];

function getMonthGrid(year: number, monthIndex: number) {
  const first = new Date(year, monthIndex, 1);
  const startWeekday = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (number | null)[] = Array(startWeekday).fill(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

const inputStyle: CSSProperties = {
  width: "100%",
  padding: "9px 11px",
  borderRadius: 8,
  border: "1px solid #EAE4D6",
  fontSize: 13.5,
  color: "#3F3237",
  fontFamily: "inherit",
  marginBottom: 14,
  background: "#FBF9F4",
};

const labelStyle: CSSProperties = {
  fontSize: 12,
  fontWeight: 700,
  color: "#3F3237",
  marginBottom: 5,
  display: "block",
};

// Both calendars start at the current month and roll on through the years.
// "activity": Holidays & Celebrations, with the built-in occasions worked
// out for whichever year is showing (lib/ukCalendar.ts), each linking to
// its themed activities.
// "professional": a blank calendar for the home's own events. Its events
// are kept separate from the activity calendar's.
export type CalendarVariant = "activity" | "professional";

export default function CalendarView({
  variant = "activity",
  dementiaFriendly = false,
  showOccasionLinks = false,
  startBlank = false,
  dayNotes = false,
}: {
  // The day notepad is switched on for this account.
  dayNotes?: boolean;
  // The account has removed the built-in holidays and celebrations.
  startBlank?: boolean;
  variant?: CalendarVariant;
  // The account's Dementia friendly choice (shared with the rest of the site).
  dementiaFriendly?: boolean;
  // The admin sees the dates' links to their occasion activities even while they are hidden from everyone else.
  showOccasionLinks?: boolean;
  // Printed at the top of "Print dates": the care home's name, never a personal account's.
  homeName?: string | null;
}) {
  const { status } = useSession();
  const signedIn = status === "authenticated";
  const professional = variant === "professional";

  const [blank, setBlank] = useState(startBlank);
  async function changeBlank(v: boolean) {
    setBlank(v);
    const res = await fetch("/api/calendar-notes/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blank: v }),
    }).catch(() => null);
    if (!res?.ok) {
      setBlank(!v);
      window.alert("That didn't save. Please try again.");
    }
  }

  // Dementia friendly view of the calendar: black on white, bold outlines, larger text. Screen only.
  const [dementia, setDementia] = useState(dementiaFriendly);
  function changeDementia(v: boolean) {
    setDementia(v);
    if (signedIn)
      fetch("/api/preferences/dementia-friendly", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ on: v }),
      }).catch(() => {});
  }

  const [year, setYear] = useState(() => new Date().getFullYear());
  const [monthIndex, setMonthIndex] = useState(() => new Date().getMonth());
  const [openDay, setOpenDay] = useState<number | null>(null);
  const [customEvents, setCustomEvents] = useState<CustomEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [modal, setModal] = useState<null | { mode: "add" } | { mode: "edit"; event: CustomEvent }>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDay, setFormDay] = useState("");
  const [formTime, setFormTime] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // The notes box under the calendar: the text is saved on the account for each month (and each
  // calendar), so the shared link and QR code always show it. The colour and the print on/off
  // choice are kept on this computer. Notes typed before this was saved on the account (kept in this
  // browser) are moved across the first time that month is opened.
  const [notesText, setNotesText] = useState("");
  const [notesColour, setNotesColour] = useState(NOTE_COLOURS[0].value);
  const [notesInclude, setNotesInclude] = useState(true);
  const notesKey = `cal-notes:${variant}:${year}-${monthIndex}`;
  const notesLoaded = useRef(false);
  const notesTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveNotes = useCallback(
    (text: string, colour: string) => {
      if (!signedIn) return;
      fetch("/api/calendar-notes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ calendar: variant, year, month: monthIndex, text, colour }),
      }).catch(() => {});
    },
    [signedIn, variant, year, monthIndex]
  );
  useEffect(() => {
    notesLoaded.current = false;
    let colour = NOTE_COLOURS[0].value;
    let local = "";
    try {
      local = localStorage.getItem(notesKey) ?? "";
      colour = localStorage.getItem("cal-notes-colour") ?? colour;
      setNotesInclude(localStorage.getItem("cal-notes-include") !== "no");
    } catch {}
    setNotesText(local);
    setNotesColour(colour);
    if (!signedIn) {
      notesLoaded.current = true;
      return;
    }
    let cancelled = false;
    fetch(`/api/calendar-notes?calendar=${variant}&year=${year}&month=${monthIndex}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return;
        if (typeof d?.include === "boolean") setNotesInclude(d.include);
        if (d?.note) {
          setNotesText(d.note.text);
          setNotesColour(d.note.colour);
        } else if (local.trim()) {
          saveNotes(local, colour);
        }
        notesLoaded.current = true;
      })
      .catch(() => {
        notesLoaded.current = true;
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notesKey, signedIn]);

  function queueSave(text: string, colour: string) {
    if (!notesLoaded.current) return;
    if (notesTimer.current) clearTimeout(notesTimer.current);
    notesTimer.current = setTimeout(() => saveNotes(text, colour), 600);
  }
  function changeNotes(value: string) {
    setNotesText(value);
    try {
      localStorage.setItem(notesKey, value);
    } catch {}
    queueSave(value, notesColour);
  }
  // Each line of the notes can have its own colour. A colour click changes the line the cursor is
  // on (or every line when "Whole note" is ticked) and becomes the colour for new lines.
  const [wholeNote, setWholeNote] = useState(false);
  const [focusLine, setFocusLine] = useState(0);
  const lineRefs = useRef<(HTMLTextAreaElement | null)[]>([]);
  // Each notes line is a one-row box that grows when the line wraps (so a long line is fully visible on a phone).
  function fitLine(el: HTMLTextAreaElement | null) {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }
  useEffect(() => {
    // Turning the phone sideways (or resizing the window) changes where lines wrap.
    const refit = () => lineRefs.current.forEach(fitLine);
    window.addEventListener("resize", refit);
    return () => window.removeEventListener("resize", refit);
  }, []);
  const pendingFocus = useRef<{ i: number; pos: number } | null>(null);
  const noteLines = parseNoteLines(notesText, notesColour);
  function setLines(lines: NoteLine[]) {
    changeNotes(serialiseNoteLines(lines));
  }
  useEffect(() => {
    const f = pendingFocus.current;
    if (!f) return;
    pendingFocus.current = null;
    const el = lineRefs.current[f.i];
    if (el) {
      el.focus();
      const pos = Math.min(f.pos, el.value.length);
      el.setSelectionRange(pos, pos);
    }
  }, [notesText]);
  function changeNotesColour(value: string) {
    setNotesColour(value);
    try {
      localStorage.setItem("cal-notes-colour", value);
    } catch {}
    const lines = parseNoteLines(notesText, notesColour);
    const next = lines.map((l, i) => (wholeNote || i === focusLine ? { ...l, colour: value } : l));
    changeNotes(serialiseNoteLines(next));
  }
  function changeNotesInclude(value: boolean) {
    setNotesInclude(value);
    try {
      localStorage.setItem("cal-notes-include", value ? "yes" : "no");
    } catch {}
    if (signedIn)
      fetch("/api/calendar-notes/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ include: value }),
      }).catch(() => {});
  }
  // Puts a bullet on every line (or takes them all off if they all have one).
  function toggleBullets() {
    const lines = parseNoteLines(notesText, notesColour);
    const filled = lines.filter((l) => l.text.trim() !== "");
    if (filled.length === 0) {
      setLines([{ text: "• ", colour: lines[0]?.colour ?? notesColour }]);
      return;
    }
    const allBulleted = filled.every((l) => l.text.startsWith("• "));
    setLines(
      lines.map((l) =>
        l.text.trim() === "" ? l : { ...l, text: allBulleted ? l.text.slice(2) : l.text.startsWith("• ") ? l.text : `• ${l.text}` }
      )
    );
  }
  function changeLine(i: number, value: string) {
    const lines = parseNoteLines(notesText, notesColour);
    lines[i] = { ...lines[i], text: value };
    const out = serialiseNoteLines(lines);
    if (out.length > 2500) return;
    changeNotes(out);
  }
  // Enter starts a new line (a new bullet after a bulleted line; Enter on an empty bullet ends the list);
  // Backspace on an empty line removes it; the arrows move between lines.
  function handleLineKey(e: React.KeyboardEvent<HTMLTextAreaElement>, i: number) {
    const lines = parseNoteLines(notesText, notesColour);
    const cur = lines[i];
    const el = e.currentTarget;
    if (e.key === "Enter") {
      e.preventDefault();
      if (lines.length >= 40) return;
      const pos = el.selectionStart ?? cur.text.length;
      const before = cur.text.slice(0, pos);
      const after = cur.text.slice(el.selectionEnd ?? pos);
      const bulleted = cur.text.startsWith("• ");
      if (bulleted && before === "• " && after === "") {
        lines[i] = { ...cur, text: "" };
        pendingFocus.current = { i, pos: 0 };
        setLines(lines);
        return;
      }
      const nextText = bulleted ? `• ${after}` : after;
      lines.splice(i, 1, { ...cur, text: before }, { text: nextText, colour: cur.colour });
      pendingFocus.current = { i: i + 1, pos: bulleted ? 2 : 0 };
      setLines(lines);
    } else if (e.key === "Backspace" && cur.text === "" && lines.length > 1) {
      e.preventDefault();
      lines.splice(i, 1);
      pendingFocus.current = { i: Math.max(0, i - 1), pos: 99999 };
      setLines(lines);
    } else if (e.key === "ArrowUp" && i > 0 && (el.scrollHeight <= 34 || el.selectionStart === 0)) {
      // A line that wraps onto a second row keeps the arrow for moving within it; the jump to the line above happens from its start.
      e.preventDefault();
      lineRefs.current[i - 1]?.focus();
    } else if (e.key === "ArrowDown" && i < lines.length - 1 && (el.scrollHeight <= 34 || el.selectionEnd === el.value.length)) {
      e.preventDefault();
      lineRefs.current[i + 1]?.focus();
    }
  }

  const month = { name: MONTH_NAMES[monthIndex] };
  const cells = getMonthGrid(year, monthIndex);
  const notePad = useDayNotes(dayNotes && signedIn, variant, year, monthIndex);
  const [noteDay, setNoteDay] = useState<number | null>(null);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  useEffect(() => {
    if (!signedIn) {
      setCustomEvents([]);
      return;
    }
    let cancelled = false;
    setLoadingEvents(true);
    fetch(`/api/calendar-events?year=${year}&calendar=${variant}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setCustomEvents(data.events ?? []);
      })
      .catch(() => {
        if (!cancelled) setCustomEvents([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingEvents(false);
      });
    return () => {
      cancelled = true;
    };
  }, [signedIn, year, variant]);

  // The weekly rota (a repeating 4-week pattern shown as a layer on the calendar).
  const [rota, setRota] = useState<RotaConfig | null>(null);
  useEffect(() => {
    if (!signedIn) {
      setRota(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/calendar-rota?calendar=${variant}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setRota(data.rota ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [signedIn, variant]);

  const eventsByDay: Record<number, DisplayEvent[]> = {};
  const builtIn = professional || blank ? [] : occasionsForYear(year).filter((e) => e.month === monthIndex);
  for (const e of builtIn) {
    (eventsByDay[e.day] ??= []).push({
      key: `built-in-${year}-${monthIndex}-${e.day}-${e.label}`,
      day: e.day,
      label: e.label,
      // Only dates that have activities link through to a page; the rest
      // (bank holidays and so on) are just dates on the calendar.
      link: (showOccasionLinks || isOccasionLive(occasionLabelFor(e.occasion ?? e.label))) && OCCASIONS.some((o) => o.slug === occasionSlug(occasionLabelFor(e.occasion ?? e.label))) ? occasionHref(occasionLabelFor(e.occasion ?? e.label)) : null,
      custom: false,
    });
  }
  if (rota) {
    for (let d = 1; d <= daysInMonth; d++) {
      const label = rotaLabelFor(rota, new Date(year, monthIndex, d));
      if (label) {
        (eventsByDay[d] ??= []).push({ key: `rota-${year}-${monthIndex}-${d}`, day: d, label, link: null, custom: false, rota: true });
      }
    }
  }
  for (const e of customEvents) {
    if (e.month !== monthIndex) continue;
    (eventsByDay[e.day] ??= []).push({
      key: e.id,
      day: e.day,
      label: e.title,
      time: e.time,
      link: null,
      custom: true,
      id: e.id,
    });
  }

  // The days that have something on, in order. Used by the phone list (below the grid, phones only).
  const agendaDays = Object.keys(eventsByDay).map(Number).sort((a, b) => a - b);

  function openAddModal(day?: number) {
    setModal({ mode: "add" });
    setFormTitle("");
    setFormDay(day ? String(day) : "");
    setFormTime("");
    setFormError(null);
  }

  function openEditModal(event: CustomEvent) {
    setModal({ mode: "edit", event });
    setFormTitle(event.title);
    setFormDay(String(event.day));
    setFormTime(event.time ?? "");
    setFormError(null);
  }

  function closeModal() {
    setModal(null);
    setFormError(null);
  }

  async function submitForm() {
    const title = formTitle.trim();
    const day = Number(formDay);

    if (!title) {
      setFormError("Give the event a title.");
      return;
    }
    if (!Number.isInteger(day) || day < 1 || day > daysInMonth) {
      setFormError(`Day must be between 1 and ${daysInMonth} for ${month.name}.`);
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      if (modal?.mode === "edit") {
        const res = await fetch(`/api/calendar-events/${modal.event.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, day, time: formTime.trim() || null }),
        });
        if (!res.ok) throw new Error();
        const { event } = await res.json();
        setCustomEvents((prev) => prev.map((e) => (e.id === event.id ? event : e)));
      } else {
        const res = await fetch("/api/calendar-events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ calendar: variant, year, month: monthIndex, day, title, time: formTime.trim() || null }),
        });
        if (!res.ok) throw new Error();
        const { event } = await res.json();
        setCustomEvents((prev) => [...prev, event]);
      }
      closeModal();
    } catch {
      setFormError("Something went wrong saving that event. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteEvent(id: string) {
    setSaving(true);
    try {
      const res = await fetch(`/api/calendar-events/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setCustomEvents((prev) => prev.filter((e) => e.id !== id));
    } catch {
      // Leave the event in place if the delete failed — the "Delete" link stays available to retry.
    } finally {
      setSaving(false);
      setConfirmDeleteId(null);
    }
  }

  // Printing builds a separate sheet (components/MonthPrint.tsx) that fits every
  // day's events and the notes box on the one page, rather than printing the
  // on-screen calendar, which cut off days with several or long events.
  const [printJob, setPrintJob] = useState<null | { size: "A4" | "A3" }>(null);
  const [printNotice, setPrintNotice] = useState<string | null>(null);
  function handlePrint(size: "A4" | "A3") {
    if (printJob) return;
    setPrintNotice(null);
    setPrintJob({ size });
  }

  return (
    <div id="calendar-print-area" className={dementia ? "cal-dementia" : undefined} data-print-size="A4" style={{ background: "#F5F0E4", minHeight: "auto", padding: "40px 20px" }}>
      <style>{`
        @media print {
          .cal-no-print { display: none !important; }
          #calendar-print-area { background: #fff !important; min-height: auto !important; padding: 10mm !important; }
          body { background: #fff !important; }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          /* The whole calendar (header + weekday row + day grid + footer) has to fit on a
             single printed page, however many events a month has. So in print,
             .cal-content-wrap becomes a fixed-height flex column sized to the page's usable
             area (page size minus the @page margin set in handlePrint below); the header,
             weekday row and footer keep their natural size (flex-shrink: 0) and .cal-grid
             takes whatever height is left (flex: 1). Inside the grid, every row is an equal
             1fr share of that remaining height (grid-auto-rows: 1fr), so day boxes are
             always as big as the page allows — bigger for a light month, a little smaller
             for a packed 6-row one — but the calendar itself can never spill onto a second
             page. Every event tab is always in the markup (see cal-event-tab-overflow below)
             and wraps to fill its box rather than being cut off with "…"; overflow: hidden
             on the day box is only a backstop for the rare day whose content is still taller
             than its row, so one unusually busy day can't push the whole page over. */
          .cal-content-wrap { display: flex !important; flex-direction: column !important; height: 187mm !important; max-height: 187mm !important; }
          .cal-header-row, .cal-weekday-row, .cal-footer { flex: 0 0 auto !important; }
          .cal-grid { flex: 1 1 auto !important; min-height: 0 !important; display: grid !important; grid-auto-rows: 1fr !important; page-break-inside: avoid; overflow: hidden !important; }
          .cal-day-cell { height: 100% !important; min-height: 0 !important; }
          .cal-day-cell-inner { height: 100% !important; overflow: hidden !important; }
          .cal-event-tab-overflow { display: flex !important; }
          .cal-agenda { display: none !important; }
          .cal-notes { flex: 0 0 auto !important; margin-top: 3mm !important; border: 1px solid #EAE4D6 !important; border-radius: 3mm !important; background: #fff !important; padding: 2mm 3mm !important; }
          .cal-notes[data-include="false"] { display: none !important; }
          .cal-notes-print { display: block !important; }
          [data-print-size="A3"] .cal-notes-print { font-size: 14pt !important; }
        }
        @media print {
          [data-print-size="A3"] .cal-eyebrow { font-size: 16px !important; }
          [data-print-size="A3"] .cal-title { font-size: 46px !important; }
          [data-print-size="A3"] .cal-subtitle { font-size: 15px !important; }
          [data-print-size="A3"] .cal-year { font-size: 22px !important; padding: 9px 22px !important; }
          [data-print-size="A3"] .cal-weekday { font-size: 16px !important; padding: 9px 0 !important; }
          [data-print-size="A3"] .cal-day-cell-inner { padding: 13px !important; }
          [data-print-size="A3"] .cal-day-plain { font-size: 20px !important; margin-bottom: 4px !important; }
          [data-print-size="A3"] .cal-event-tab { font-size: 14px !important; padding: 7px 9px !important; }
          [data-print-size="A3"] .cal-content-wrap { max-width: 1450px !important; height: 274mm !important; max-height: 274mm !important; }
        }
        /* Dementia friendly: black on white, thick outlines, larger text, yellow highlights. Screen only, so printing is unchanged. */
        @media screen {
          #calendar-print-area.cal-dementia { background: #fff !important; }
          .cal-dementia .cal-year, .cal-dementia .cal-notes { border: 3px solid #1a1a1a !important; }
          .cal-dementia .cal-title, .cal-dementia .cal-year, .cal-dementia .cal-eyebrow, .cal-dementia .cal-subtitle { color: #1a1a1a !important; }
          .cal-dementia .cal-subtitle { font-size: 16px !important; }
          .cal-dementia .cal-weekday { background: #1a1a1a !important; color: #fff !important; font-size: 17px !important; }
          .cal-dementia .cal-day-cell { border: 2px solid #1a1a1a !important; }
          .cal-dementia .cal-day-cell-inner { background: #fff !important; }
          .cal-dementia .cal-day-plain { font-size: 22px !important; color: #1a1a1a !important; }
          .cal-dementia .cal-event-tab { background: #FFD23F !important; color: #1a1a1a !important; border: 2px solid #1a1a1a !important; font-size: 14px !important; font-weight: 700 !important; }
          .cal-dementia .cal-toolbar button, .cal-dementia .cal-toolbar a { border: 2px solid #1a1a1a !important; background: #fff !important; color: #1a1a1a !important; font-weight: 700 !important; }
        }
        @media screen and (max-width: 640px) {
          .cal-dementia .cal-day-plain { font-size: 15px !important; }
          .cal-dementia .cal-event-tab { font-size: 11px !important; }
        }
        /* The phone list of days is hidden everywhere except on a phone's screen. */
        .cal-agenda { display: none; }
        .cal-dementia .cal-agenda-tab { background: #FFD23F !important; color: #1a1a1a !important; border: 2px solid #1a1a1a !important; font-size: 17px !important; }
        .cal-dementia .cal-agenda-day { color: #1a1a1a !important; }
        /* The printed copy of the notes is only shown when printing. */
        .cal-notes-print { display: none; }
        /* Short weekday names are only for phones (never printed). */
        .cal-wd-short { display: none; }
        .cal-help-phone { display: none; }
        /* Phones: stack the header, shorten weekday names and tighten the grid.
           Screen only, so printing is unchanged. */
        @media screen and (max-width: 640px) {
          #calendar-print-area { padding: 16px 8px !important; }
          .cal-header-row { grid-template-columns: 1fr auto !important; row-gap: 6px; }
          .cal-header-row > .cal-header-centre { grid-column: 1 / -1; grid-row: 2; }
          .cal-brand-name { display: none; }
          .cal-title { font-size: 32px !important; }
          .cal-year { font-size: 15px !important; padding: 6px 14px !important; }
          .cal-toolbar { flex-wrap: wrap; gap: 8px !important; }
          .cal-toolbar button { padding: 9px 12px !important; font-size: 13px; }
          /* On a phone the seven-column grid is too narrow for words: show a list of the days with something on instead. */
          .cal-weekday-row, .cal-grid { display: none !important; }
          .cal-agenda { display: block; }
          .cal-weekday { font-size: 11px !important; padding: 6px 0 !important; border-radius: 6px !important; }
          .cal-wd-long { display: none; }
          .cal-wd-short { display: inline; }
          .cal-help-desktop { display: none; }
          .cal-help-phone { display: inline; }
          .cal-day-cell { min-height: 68px !important; }
          .cal-day-cell-inner { padding: 4px !important; }
          .cal-day-plain { font-size: 12px !important; }
          .cal-event-tab { font-size: 9.5px !important; padding: 2px 3px !important; line-height: 1.15 !important; overflow-wrap: anywhere; hyphens: auto; }
        }
      `}</style>
      {printJob && (
        <MonthPrint
          size={printJob.size}
          year={year}
          monthIndex={monthIndex}
          professional={professional}
          blank={blank}
          eventsByDay={Object.fromEntries(
            Object.entries(eventsByDay).map(([d, list]) => [d, list.map((e) => ({ label: e.label, time: e.time }))])
          )}
          notes={{ include: notesInclude, text: notesText, colour: notesColour }}
          onDone={() => setPrintJob(null)}
          onNotice={setPrintNotice}
        />
      )}
            <div className="cal-content-wrap" style={{ maxWidth: 980, margin: "0 auto" }}>

        {/* Header row: icon left, title centre, year pill right — grid keeps the centre column
            mathematically centred even when the left (logo + name) and right (year pill) content
            widths differ. */}
        <div className="cal-header-row" style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", marginBottom: 4 }}>
          <Link href="/dashboard" style={{ display: "flex", alignItems: "center", justifySelf: "start" }}>
            <Image src="/activity-central-icon.png" alt="Activity Central - back to Dashboard" width={60} height={60} />
            <span className="cal-brand-name" style={{ fontFamily: "Georgia, serif", fontSize: 20, color: "#3F3237", marginLeft: 10 }}>Activity Central</span>
          </Link>
          <div className="cal-header-centre" style={{ textAlign: "center" }}>
            <p className="cal-eyebrow" style={{ color: "#B5714A", fontWeight: 700, fontSize: 12, letterSpacing: 1.5, margin: 0 }}>
              {professional ? "PROFESSIONAL CALENDAR" : blank ? "OUR CALENDAR" : <>HOLIDAYS &amp; CELEBRATIONS</>}
            </p>
            <h1 className="cal-title" style={{ fontFamily: "Georgia, serif", fontSize: 42, fontWeight: 400, color: "#3F3237", margin: "2px 0" }}>
              {month.name}
            </h1>
            <p className="cal-subtitle" style={{ color: "#8A7A6B", fontSize: 13, margin: 0 }}>
              {professional || blank ? "Your home's own plan, however you want to use it" : "A year of meaningful moments together"}
            </p>
          </div>
          <div
            className="cal-year"
            style={{
              justifySelf: "end",
              border: "1px solid #EAE4D6",
              borderRadius: 20,
              padding: "8px 20px",
              background: "#fff",
              fontWeight: 700,
              fontSize: 18,
              color: "#3F3237",
            }}
          >
            {year}
          </div>
        </div>

        {/* Month navigation */}
        <div className="cal-no-print cal-toolbar" style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 20, margin: "20px 0" }}>
          <button
            onClick={() => {
              // Carry on into the previous year.
              if (monthIndex === 0) setYear((y) => y - 1);
              setMonthIndex((m) => (m === 0 ? 11 : m - 1));
              setOpenDay(null);
            }}
            style={{ padding: "10px 18px", borderRadius: 10, border: "1px solid #EAE4D6", background: "#fff", cursor: "pointer", fontWeight: 600, color: "#3F3237" }}
          >
            ← Previous
          </button>
          {signedIn && (
            <Link
              href="/dashboard"
              style={{ padding: "10px 18px", borderRadius: 10, border: "1px solid #5B7A5E", background: "#5B7A5E", fontWeight: 600, color: "#fff", textDecoration: "none" }}
            >
              Dashboard
            </Link>
          )}
          <button
            onClick={() => {
              if (monthIndex === 11) setYear((y) => y + 1);
              setMonthIndex((m) => (m === 11 ? 0 : m + 1));
              setOpenDay(null);
            }}
            style={{ padding: "10px 18px", borderRadius: 10, border: "1px solid #EAE4D6", background: "#fff", cursor: "pointer", fontWeight: 600, color: "#3F3237" }}
          >
            Next →
          </button>
        </div>

        {/* Print controls */}
        <div className="cal-no-print cal-toolbar" style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 12, margin: "0 0 8px" }}>
          <button
            onClick={() => signedIn && openAddModal()}
            disabled={!signedIn}
            title={signedIn ? "Add an event" : "Sign in to add events"}
            style={{
              padding: "10px 18px",
              borderRadius: 10,
              border: "none",
              background: "#B5714A",
              color: "#fff",
              cursor: signedIn ? "pointer" : "not-allowed",
              fontWeight: 600,
              opacity: signedIn ? 1 : 0.55,
            }}
          >
            + Add event
          </button>
          <button
            onClick={() => handlePrint("A4")}
            style={{ padding: "10px 18px", borderRadius: 10, border: "none", background: "#CFE3F2", color: "#1F4E66", cursor: "pointer", fontWeight: 600 }}
          >
            Print (A4)
          </button>
          <button
            onClick={() => handlePrint("A3")}
            style={{ padding: "10px 18px", borderRadius: 10, border: "none", background: "#C9E6DD", color: "#295044", cursor: "pointer", fontWeight: 600 }}
          >
            Print Large (A3)
          </button>
          <button
            type="button"
            onClick={() => changeDementia(!dementia)}
            aria-pressed={dementia}
            style={{ padding: "10px 18px", borderRadius: 10, border: "2px solid #1a1a1a", background: dementia ? "#FFD23F" : "#fff", color: "#1a1a1a", cursor: "pointer", fontWeight: 700 }}
          >
            Dementia friendly: {dementia ? "On" : "Off"}
          </button>
        </div>
        {!signedIn && status !== "loading" && (
          <p className="cal-no-print" style={{ textAlign: "center", fontSize: 11.5, color: "#8A7A6B", margin: "0 0 16px" }}>
            <Link href="/login" style={{ color: "#B5714A", fontWeight: 600 }}>Sign in</Link> to add your own events to this calendar.
          </p>
        )}
        {signedIn && (
          <p className="cal-no-print" style={{ textAlign: "center", fontSize: 11.5, color: "#8A7A6B", margin: "0 0 16px" }}>
            <span className="cal-help-desktop">
              <b>To edit or delete an event you've added, click it.</b> Clicking a day's number shows all of that
              day's events.{" "}
            </span>
            <span className="cal-help-phone">
              <b>To edit or delete an event you've added, tap Edit or Delete beside it.</b>{" "}
            </span>
            The built-in dates can't be changed.
          </p>
        )}
        <p className="cal-no-print" style={{ textAlign: "center", fontSize: 12, color: "#8A7A6B", margin: "0 0 24px" }}>
          Large Print (A3) makes the calendar text and layout bigger, but you also need to set your printer to A3 paper size in its print settings for it to come out correctly.
        </p>
        {printNotice && (
          <p className="cal-no-print" style={{ textAlign: "center", fontSize: 12.5, color: "#7A3A44", background: "#F2D6DA", borderRadius: 8, padding: "8px 12px", margin: "0 0 16px" }}>
            {printNotice}
          </p>
        )}
        {/* The weekly rota tick box sits just above the calendar (not printed). */}
        <RotaControl variant={variant} signedIn={signedIn} rota={rota} onChange={setRota} year={year} monthIndex={monthIndex} />
        {!professional && signedIn && (
          <p className="cal-no-print" style={{ textAlign: "center", fontSize: 13, color: "#3F3237", margin: "0 0 10px" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <input type="checkbox" checked={blank} onChange={(e) => changeBlank(e.target.checked)} />
              Remove all holidays and celebrations, so I can make the calendar my own
            </label>
          </p>
        )}
        {!professional && !blank && (OCCASION_LINKS_VISIBLE || showOccasionLinks) && (
          <p className="cal-no-print" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 8, textAlign: "center", fontSize: 12.5, color: "#6B5F57", margin: "0 0 10px" }}>
            <span style={{ display: "inline-block", fontWeight: 700, fontSize: 10, padding: "2.5px 8px", borderRadius: 6, background: "#F1D2BE", color: "#6B3F24", boxShadow: "inset 0 0 0 2px #6B3F24" }}>Outlined</span>
            <span>dates have activities ready. Click one to see them.</span>
          </p>
        )}
        {/* Weekday header pills */}
        <div className="cal-weekday-row" style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4, marginBottom: 4 }}>
          {WEEKDAYS.map((w, i) => (
            <div
              key={w}
              className="cal-weekday"
              style={{
                textAlign: "center",
                fontWeight: 700,
                fontSize: 13,
                color: "#3F3237",
                padding: "10px 0",
                background: WEEKDAY_COLORS[i],
                borderRadius: 10,
              }}
            >
              <span className="cal-wd-long">{w}</span>
              <span className="cal-wd-short">{w.slice(0, 3)}</span>
            </div>
          ))}
        </div>

        {/* Day grid: every event — built-in occasion or staff-added — renders as a
            uniform colour tab (label text only, no icons), the same style used in the
            day popover. All the tabs on a given day share that day's own weekday
            colour (TAB_COLORS indexed by column, i % 7) rather than cycling through
            the palette by position, so every Monday tab is the same terracotta as
            the Monday header, etc. Day boxes have a minimum height rather than a
            fixed one, and event tabs wrap onto a second line instead of being cut
            off with "…" — so a long title like "Boxing Day bank holiday
            (substitute)" always reads in full. Because it's a CSS grid, a taller
            day only grows the other days in its own week (the row), never the
            whole calendar. The columns use minmax(0, 1fr) rather than plain 1fr: a
            plain 1fr track's minimum width is set by its widest content, which was
            silently stealing width from the other six columns; minmax(0, ...)
            removes that so every column stays exactly equal width.
            There's no "add" button inside each box (it lives in the toolbar above,
            next to Print) — up to 4 events fit at close to their original size
            instead of needing to shrink hard. A day with more than 4 shows only 3
            plus "+N more", rather than 4 plus "+N more", so the overflow pill is
            never squeezed for room.
            The day number itself is clickable whenever the day has any events —
            not just on overflow — so staff always have a way to reach Edit/Delete
            on their own events, even on a day with just one or two. */}
        <div className="cal-grid" style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4 }}>
          {cells.map((day, i) => {
            const dayEvents = day ? eventsByDay[day] ?? [] : [];
            const maxVisible = dayEvents.length > 4 ? 3 : 4;
            const hiddenCount = Math.max(0, dayEvents.length - maxVisible);
            const isOpen = day !== null && openDay === day;
            const colIndex = i % 7;
            const { bg, text } = TAB_COLORS[colIndex];

            return (
              <div
                key={i}
                className="cal-day-cell"
                style={{
                  minHeight: 108,
                  borderRadius: 10,
                  background: "#fff",
                  border: "1px solid #EAE4D6",
                  position: "relative",
                }}
              >
                {day && (
                  <>
                    {dayNotes && signedIn && <DayNoteButton notes={notePad.forDay(day)} label={`${month.name} ${day}`} onClick={() => { setOpenDay(null); setNoteDay(day); }} />}
                    {/* Content can grow this wrapper (and the day box around it) taller when
                        a title wraps onto a second line — overflow stays visible so nothing
                        is clipped. The popover below is a sibling so it's never affected. */}
                    <div className="cal-day-cell-inner" style={{ minHeight: "100%", padding: 8, display: "flex", flexDirection: "column", gap: 2, overflow: "visible" }}>
                    {dayEvents.length > 0 ? (
                      // A <button> with no visible chrome (no border/background) reads and
                      // prints exactly like the plain day number below — it's only
                      // interactive on screen, so it doesn't need cal-no-print.
                      <button
                        className="cal-day-plain"
                        onClick={() => setOpenDay(isOpen ? null : day)}
                        style={{ fontSize: 14, fontWeight: 700, color: "#3F3237", lineHeight: 1.1, flexShrink: 0, background: "none", border: "none", padding: 0, textAlign: "left", cursor: "pointer", fontFamily: "inherit" }}
                      >
                        {day}
                      </button>
                    ) : (
                      <div className="cal-day-plain" style={{ fontSize: 14, fontWeight: 700, color: "#3F3237", lineHeight: 1.1, flexShrink: 0 }}>{day}</div>
                    )}

                    {dayEvents.map((ev, idx) => {
                      // On screen, only the first maxVisible tabs show — the rest are
                      // reached through "+N more". A printed page can't be clicked, so every
                      // tab is always in the markup and the overflow ones are revealed by the
                      // print stylesheet instead, so nothing is silently left off the page.
                      const isOverflow = idx >= maxVisible;
                      // Titles are never cut short with "…" — they wrap onto a second
                      // line instead, so the tab (and the day box around it, which has
                      // a minimum rather than fixed height) grows just enough to fit.
                      const tabStyle = {
                        fontWeight: 700,
                        fontSize: 10,
                        color: text,
                        padding: "2.5px 6px",
                        borderRadius: 6,
                        lineHeight: 1.15,
                        display: isOverflow ? "none" : "flex",
                        alignItems: "flex-start",
                        gap: 4,
                        whiteSpace: "normal" as const,
                        overflowWrap: "break-word" as const,
                        background: bg,
                        // A date that has activities ready is outlined in its own colour.
                        boxShadow: ev.link ? `inset 0 0 0 2px ${text}, 0 1px 1px rgba(63,50,55,0.08)` : "0 1px 1px rgba(63,50,55,0.08)",
                        textDecoration: "none",
                        flexShrink: 0,
                      };
                      const className = isOverflow ? "cal-event-tab cal-event-tab-overflow" : "cal-event-tab";
                      const inner = (
                        <span style={{ overflowWrap: "break-word", whiteSpace: "normal" }}>
                          {ev.label}
                          {ev.time ? ` · ${ev.time}` : ""}
                        </span>
                      );
                      return ev.link ? (
                        <Link key={ev.key} href={ev.link} className={className} style={tabStyle}>
                          {inner}
                        </Link>
                      ) : ev.custom ? (
                        // Your own events open the day's list (with Edit and Delete) when clicked.
                        <div
                          key={ev.key}
                          className={className}
                          style={{ ...tabStyle, cursor: "pointer" }}
                          role="button"
                          tabIndex={0}
                          title="Click to edit or delete"
                          onClick={() => setOpenDay(isOpen ? null : day)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setOpenDay(isOpen ? null : day);
                            }
                          }}
                        >
                          {inner}
                        </div>
                      ) : (
                        <div key={ev.key} className={className} style={tabStyle}>
                          {inner}
                        </div>
                      );
                    })}

                    {hiddenCount > 0 && (
                      <button
                        className="cal-no-print"
                        onClick={() => setOpenDay(isOpen ? null : day)}
                        style={{
                          fontSize: 9,
                          fontWeight: 700,
                          borderRadius: 7,
                          padding: "2px 7px",
                          cursor: "pointer",
                          border: "1px solid #F0D9C8",
                          color: "#B5714A",
                          background: "#FCEFE7",
                          alignSelf: "flex-start",
                          marginTop: 1,
                          flexShrink: 0,
                        }}
                      >
                        +{hiddenCount} more
                      </button>
                    )}
                    </div>

                    {isOpen && (
                      <div
                        className="cal-no-print"
                        style={{
                          position: "absolute",
                          top: "calc(100% + 4px)",
                          left: 0,
                          width: 250,
                          background: "#fff",
                          border: "1px solid #EAE4D6",
                          borderRadius: 14,
                          padding: "14px 16px",
                          boxShadow: "0 8px 20px rgba(63,50,55,0.15)",
                          zIndex: 20,
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                          <p style={{ fontSize: 12, fontWeight: 700, color: "#8A7A6B", margin: 0 }}>
                            {month.name} {day} — all events
                          </p>
                          <button
                            onClick={() => setOpenDay(null)}
                            style={{ border: "none", background: "none", color: "#8A7A6B", fontSize: 14, cursor: "pointer", lineHeight: 1 }}
                          >
                            ×
                          </button>
                        </div>
                        {dayEvents.map((ev) => {
                          // flex: 1 + minWidth: 0 lets a long title wrap and shrink to
                          // fit, instead of a flex row's default sizing pushing it (or
                          // the Edit/Delete links beside it) past the popover's edge.
                          const rowStyle: CSSProperties = {
                            background: bg,
                            color: text,
                            borderRadius: 8,
                            padding: "6px 9px",
                            fontSize: 11.5,
                            fontWeight: 700,
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            marginBottom: 6,
                            textDecoration: "none",
                            boxShadow: ev.link ? `inset 0 0 0 2px ${text}` : undefined,
                          };
                          const rowContent = (
                            <>
                              <span style={{ flex: 1, minWidth: 0 }}>
                                {ev.label}
                                {ev.time ? ` · ${ev.time}` : ""}
                              </span>
                              {ev.custom && ev.id ? (
                                confirmDeleteId === ev.id ? (
                                  <span style={{ marginLeft: "auto", display: "flex", gap: 8, fontSize: 9.5, fontWeight: 700 }}>
                                    <span
                                      onClick={() => !saving && deleteEvent(ev.id!)}
                                      style={{ cursor: "pointer", textDecoration: "underline" }}
                                    >
                                      Confirm delete
                                    </span>
                                    <span
                                      onClick={() => setConfirmDeleteId(null)}
                                      style={{ cursor: "pointer", opacity: 0.75 }}
                                    >
                                      Cancel
                                    </span>
                                  </span>
                                ) : (
                                  <span style={{ marginLeft: "auto", display: "flex", gap: 8, fontSize: 9.5, fontWeight: 700, opacity: 0.85 }}>
                                    <span
                                      onClick={() => openEditModal(customEvents.find((c) => c.id === ev.id)!)}
                                      style={{ cursor: "pointer", textDecoration: "underline" }}
                                    >
                                      Edit
                                    </span>
                                    <span
                                      onClick={() => setConfirmDeleteId(ev.id!)}
                                      style={{ cursor: "pointer", textDecoration: "underline" }}
                                    >
                                      Delete
                                    </span>
                                  </span>
                                )
                              ) : ev.link ? (
                                // Built-in occasions can't be edited or deleted, but they
                                // are clickable through to the themed-category browser —
                                // "Browse" (rather than "Locked") reflects that it still
                                // does something on click.
                                <span style={{ marginLeft: "auto", fontSize: 9, fontWeight: 700, opacity: 0.75, textTransform: "uppercase", letterSpacing: 0.4 }}>
                                  Browse →
                                </span>
                              ) : (
                                <span style={{ marginLeft: "auto", fontSize: 9, fontWeight: 700, opacity: 0.6, textTransform: "uppercase", letterSpacing: 0.4 }}>
                                  {ev.rota ? "Rota" : ""}
                                </span>
                              )}
                            </>
                          );
                          return ev.link ? (
                            <Link key={ev.key} href={ev.link} style={{ ...rowStyle, cursor: "pointer" }}>
                              {rowContent}
                            </Link>
                          ) : (
                            <div key={ev.key} style={rowStyle}>
                              {rowContent}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>

        {/* Phones only (see the style block above): a list of the days that have something on, with the
            full names in colour bars. Your own events have Edit and Delete beside them, as in the day
            popover; dates with activities ready link through. Never printed. */}
        <div className="cal-agenda cal-no-print">
          {agendaDays.length === 0 && (
            <p style={{ textAlign: "center", fontSize: 14, color: "#8A7A6B", margin: "10px 0" }}>Nothing listed this month.</p>
          )}
          {agendaDays.map((day) => {
            const weekday = (new Date(year, monthIndex, day).getDay() + 6) % 7;
            const { bg, text } = TAB_COLORS[weekday];
            return (
              <div key={day} style={{ display: "flex", gap: 10, padding: "9px 0", borderTop: "1px solid #EAE4D6" }}>
                <div className="cal-agenda-day" style={{ width: 50, flex: "0 0 50px", textAlign: "center", color: text }}>
                  <div style={{ fontSize: 11, fontWeight: 700 }}>{WEEKDAYS[weekday].slice(0, 3).toUpperCase()}</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: "#3F3237" }}>{day}</div>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  {eventsByDay[day].map((ev) => {
                    const barStyle: CSSProperties = {
                      background: bg,
                      color: text,
                      fontWeight: 700,
                      fontSize: 14,
                      lineHeight: 1.25,
                      padding: "8px 10px",
                      borderRadius: 8,
                      marginBottom: 4,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      textDecoration: "none",
                      overflowWrap: "anywhere",
                      boxShadow: ev.link ? `inset 0 0 0 2px ${text}` : undefined,
                    };
                    const label = (
                      <span style={{ flex: 1, minWidth: 0 }}>
                        {ev.label}
                        {ev.time ? ` · ${ev.time}` : ""}
                      </span>
                    );
                    if (ev.link) {
                      return (
                        <Link key={ev.key} href={ev.link} className="cal-agenda-tab" style={barStyle}>
                          {label}
                          <span style={{ fontSize: 11, fontWeight: 700, opacity: 0.75, whiteSpace: "nowrap" }}>Browse →</span>
                        </Link>
                      );
                    }
                    if (ev.custom && ev.id) {
                      const actionStyle: CSSProperties = { border: "none", background: "none", color: "inherit", font: "inherit", fontSize: 13, textDecoration: "underline", cursor: "pointer", padding: "4px 6px" };
                      return (
                        <div key={ev.key} className="cal-agenda-tab" style={barStyle}>
                          {label}
                          {confirmDeleteId === ev.id ? (
                            <span style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                              <button type="button" style={actionStyle} onClick={() => !saving && deleteEvent(ev.id!)}>Confirm delete</button>
                              <button type="button" style={{ ...actionStyle, opacity: 0.75 }} onClick={() => setConfirmDeleteId(null)}>Cancel</button>
                            </span>
                          ) : (
                            <span style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                              <button type="button" style={actionStyle} onClick={() => openEditModal(customEvents.find((c) => c.id === ev.id)!)}>Edit</button>
                              <button type="button" style={actionStyle} onClick={() => setConfirmDeleteId(ev.id!)}>Delete</button>
                            </span>
                          )}
                        </div>
                      );
                    }
                    return (
                      <div key={ev.key} className="cal-agenda-tab" style={barStyle}>
                        {label}
                        {ev.rota && <span style={{ fontSize: 11, fontWeight: 700, opacity: 0.6 }}>ROTA</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Notes box: prints as part of the same page as the calendar. */}
        <div
          className="cal-notes"
          data-include={notesInclude ? "true" : "false"}
          style={{ marginTop: 14, border: "1px solid #EAE4D6", borderRadius: 12, background: "#fff", padding: "12px 14px" }}
        >
          <div className="cal-no-print">
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginBottom: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#B5714A", letterSpacing: 1 }}>NOTES</span>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }} role="group" aria-label="Font colour">
                {NOTE_COLOURS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => changeNotesColour(c.value)}
                    title={c.name}
                    aria-label={`${c.name} text`}
                    aria-pressed={noteLines[Math.min(focusLine, noteLines.length - 1)]?.colour === c.value}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: "50%",
                      background: c.value,
                      border: "2px solid #fff",
                      outline: noteLines[Math.min(focusLine, noteLines.length - 1)]?.colour === c.value ? `2px solid ${c.value}` : "1px solid #EAE4D6",
                      cursor: "pointer",
                      padding: 0,
                    }}
                  />
                ))}
              </div>
              <label style={{ fontSize: 12, color: "#8A7A6B", cursor: "pointer" }}>
                <input type="checkbox" checked={wholeNote} onChange={(e) => setWholeNote(e.target.checked)} /> Whole note
              </label>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={toggleBullets}
                style={{ padding: "4px 10px", borderRadius: 8, border: "1px solid #EAE4D6", background: "#FBF9F4", color: "#3F3237", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
              >
                • Bullet points
              </button>
              <label style={{ marginLeft: "auto", fontSize: 12, color: "#8A7A6B", cursor: "pointer" }}>
                <input type="checkbox" checked={notesInclude} onChange={(e) => changeNotesInclude(e.target.checked)} /> Print this box
              </label>
            </div>
            <div style={{ border: "1px solid #EAE4D6", borderRadius: 8, background: "#FBF9F4", padding: "6px 8px" }}>
              {noteLines.map((l, i) => (
                <textarea
                  key={i}
                  rows={1}
                  ref={(el) => {
                    lineRefs.current[i] = el;
                    fitLine(el);
                  }}
                  value={l.text}
                  maxLength={200}
                  onChange={(e) => changeLine(i, e.target.value.replace(/\r?\n/g, " "))}
                  onKeyDown={(e) => handleLineKey(e, i)}
                  onFocus={() => setFocusLine(i)}
                  placeholder={i === 0 && noteLines.length === 1 ? `Type notes for ${month.name} ${year}. They print under the calendar. Leave it empty to print blank lines to write on.` : ""}
                  style={{ display: "block", width: "100%", padding: "4px 3px", border: "none", borderBottom: "1px dotted #E3DCCB", background: i === focusLine ? "#F3ECDD" : "transparent", fontSize: 14, fontFamily: "inherit", color: l.colour, fontWeight: 600, outline: "none", boxSizing: "border-box", resize: "none", overflow: "hidden", lineHeight: 1.3 }}
                />
              ))}
            </div>
            <p style={{ fontSize: 11, color: "#8A7A6B", margin: "4px 0 0" }}>
              Saved to your account for each month, and shown at the bottom of your shared calendar link and QR code. Each line can be its own colour: click on a line, then pick a colour. Press Enter for a new line, or use Bullet points for a list.
            </p>
          </div>

          <div
            className="cal-notes-print"
            style={{
              fontSize: "10pt",
              lineHeight: 1.35,
              overflowWrap: "anywhere",
              minHeight: "16mm",
              ...(!noteIsEmpty(notesText)
                ? {}
                : { backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 5.2mm, #D9D2C0 5.2mm, #D9D2C0 5.5mm)" }),
            }}
          >
            <p style={{ margin: "0 0 1mm", fontSize: "7.5pt", fontWeight: 700, letterSpacing: "1px", color: "#B5714A" }}>NOTES</p>
            {(noteIsEmpty(notesText) ? [] : noteLines).map((l, i) =>
              l.text.startsWith("• ") ? (
                <div key={i} style={{ display: "flex", gap: "1.5mm", color: l.colour }}>
                  <span>•</span>
                  <span style={{ flex: 1, minWidth: 0 }}>{l.text.slice(2)}</span>
                </div>
              ) : (
                <div key={i} style={{ color: l.colour, minHeight: l.text === "" ? "1.3em" : undefined }}>{l.text}</div>
              )
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="cal-footer" style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#8A7A6B", marginTop: 12 }}>
          <span>UK bank holidays and observances, worked out for {year}</span>
          <span>UK | {String(monthIndex + 1).padStart(2, "0")} / 12</span>
        </div>
      </div>

      {noteDay !== null && (
        <DayNotePad
          title={`Notes for ${noteDay} ${month.name} ${year}`}
          notes={notePad.forDay(noteDay)}
          onAdd={(text) => notePad.add(noteDay, text)}
          onTick={notePad.tick}
          onRemove={notePad.remove}
          onClose={() => setNoteDay(null)}
        />
      )}

      {modal && (
        <div
          className="cal-no-print"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(63,50,55,0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 50,
            padding: 20,
          }}
          onClick={closeModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 360,
              maxWidth: "100%",
              background: "#fff",
              borderRadius: 16,
              border: "1px solid #EAE4D6",
              boxShadow: "0 12px 30px rgba(63,50,55,0.18)",
              padding: "22px 22px 20px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 2 }}>
              <h2 style={{ fontFamily: "Georgia, serif", fontSize: 19, color: "#3F3237", margin: 0 }}>
                {modal.mode === "edit" ? "Edit event" : "Add an event"}
              </h2>
              <button onClick={closeModal} style={{ border: "none", background: "none", color: "#8A7A6B", fontSize: 16, cursor: "pointer" }}>×</button>
            </div>
            <p style={{ fontSize: 12, color: "#8A7A6B", margin: "0 0 18px" }}>{month.name} {year} · visible to all staff</p>

            <label style={labelStyle}>Event title</label>
            <input
              style={inputStyle}
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g. Sing-Along Afternoon"
            />

            <div style={{ display: "flex", gap: 10 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Day</label>
                <input
                  style={inputStyle}
                  value={formDay}
                  onChange={(e) => setFormDay(e.target.value.replace(/[^0-9]/g, ""))}
                  placeholder={`1–${daysInMonth}`}
                  inputMode="numeric"
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Time (optional)</label>
                <input
                  style={inputStyle}
                  value={formTime}
                  onChange={(e) => setFormTime(e.target.value)}
                  placeholder="e.g. 2:00 PM"
                />
              </div>
            </div>

            {formError && (
              <p style={{ color: "#B5714A", fontSize: 12, fontWeight: 600, margin: "-6px 0 12px" }}>{formError}</p>
            )}

            <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
              <button
                onClick={closeModal}
                style={{ flex: 1, padding: "10px 0", borderRadius: 10, border: "1px solid #EAE4D6", background: "#fff", color: "#8A7A6B", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}
              >
                Cancel
              </button>
              <button
                onClick={submitForm}
                disabled={saving}
                style={{ flex: 1, padding: "10px 0", borderRadius: 10, border: "1px solid #B5714A", background: "#B5714A", color: "#fff", fontWeight: 700, fontSize: 13.5, cursor: saving ? "default" : "pointer", opacity: saving ? 0.7 : 1 }}
              >
                {saving ? "Saving…" : modal.mode === "edit" ? "Save changes" : "Save event"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
