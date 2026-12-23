"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Printer, RotateCcw, Undo2 } from "lucide-react";
import type { PictureRect } from "@/lib/spotDifference";
import { useEasyView } from "@/components/EasyView";
import { openPdf } from "@/lib/pdfPage";

const RENDER_SCALE = 2.2;
const TARGET = 7;
const MARK = "#b5714a";

type Mark = { x: number; y: number };

// One picture: a cropped canvas that the person taps to drop a circle
// wherever they spot a difference. Nothing checks whether the tap is
// "right" — there's no answer key for this pack, so the aim is for people
// to circle what they notice and talk about it, the same spirit as Trivia.
function Picture({
  canvasRef,
  aspect,
  label,
  marks,
  loading,
  full,
  onTap,
  onRemove,
}: {
  canvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  aspect: number;
  label: string;
  marks: Mark[];
  loading: boolean;
  full: boolean;
  onTap: (x: number, y: number) => void;
  onRemove: (index: number) => void;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const ev = useEasyView();

  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    onTap(x, y);
  }

  return (
    <div
      ref={wrapRef}
      onClick={handleClick}
      className={`relative rounded-xl bg-white border border-line overflow-hidden ${full ? "cursor-default" : "cursor-crosshair"}`}
      style={{ width: "100%", aspectRatio: `${aspect}`, border: ev ? "4px solid #1a1a1a" : undefined }}
      aria-label={label}
    >
      <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block", pointerEvents: "none" }} />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-inkSoft">Loading picture…</div>
      )}
      {marks.map((m, i) => (
        <button
          key={i}
          onClick={(e) => {
            e.stopPropagation();
            onRemove(i);
          }}
          aria-label="Remove this circle"
          className="absolute rounded-full"
          style={{
            left: `${m.x * 100}%`,
            top: `${m.y * 100}%`,
            width: ev ? 68 : 56,
            height: ev ? 68 : 56,
            transform: "translate(-50%, -50%)",
            border: ev ? "6px solid #1a1a1a" : `4px solid ${MARK}`,
            boxShadow: ev ? "0 0 0 3px #FFD23F" : "0 0 0 2px rgba(181,113,74,0.25)",
            background: ev ? "rgba(255,210,63,0.45)" : "rgba(255,255,255,0.05)",
          }}
        />
      ))}
    </div>
  );
}

// Spot the Difference on screen: the sheet's own Standard PDF is loaded in
// the browser (pdf.js) and Picture A / Picture B are cropped out of it into
// two canvases, side by side. Tap anywhere on either picture to circle
// something — tap a circle again to remove it. The sheet's own instructions
// say "find seven", so that's shown as a friendly target, but nothing here
// marks a circle right or wrong.
export default function SpotDifferencePlayer({
  templateId,
  pdfUrl,
  pictureA,
  pictureB,
  tracking,
  initiallyCompleted,
  hasLargePrint,
  isPremium,
}: {
  templateId: string;
  pdfUrl?: string;
  pictureA: PictureRect;
  pictureB: PictureRect;
  tracking: boolean;
  initiallyCompleted: boolean;
  hasLargePrint: boolean;
  isPremium: boolean;
}) {
  const ev = useEasyView();
  const storageKey = `spotdifference:${templateId}`;
  const [marksA, setMarksA] = useState<Mark[]>([]);
  const [marksB, setMarksB] = useState<Mark[]>([]);
  const [completed, setCompleted] = useState(initiallyCompleted);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  const canvasARef = useRef<HTMLCanvasElement | null>(null);
  const canvasBRef = useRef<HTMLCanvasElement | null>(null);
  const [aspectA, setAspectA] = useState(1.4);
  const [aspectB, setAspectB] = useState(1.4);
  // The answers are page 2 of the sheet's own PDF (the picture with the differences circled and numbered, and a
  // list). A sheet without a second page has no answers, so the tab is not shown for it.
  const [tab, setTab] = useState<"play" | "answers">("play");
  const [hasAnswers, setHasAnswers] = useState(false);
  const answersRef = useRef<HTMLCanvasElement | null>(null);
  const [aspectAnswers, setAspectAnswers] = useState(1.41);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
      if (saved && Array.isArray(saved.marksA) && Array.isArray(saved.marksB)) {
        setMarksA(saved.marksA);
        setMarksB(saved.marksB);
      }
    } catch {
      // nothing saved, or storage unavailable
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  function save(a: Mark[], b: Mark[]) {
    setMarksA(a);
    setMarksB(b);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ marksA: a, marksB: b }));
    } catch {
      // storage unavailable: progress just isn't kept
    }
  }

  async function markCompleted() {
    window.dispatchEvent(new Event("activity-finished"));
    if (!tracking || completed) return;
    try {
      const res = await fetch("/api/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId, completed: true }),
      });
      if (res.ok) setCompleted(true);
    } catch {
      // not marked; they can still use the Completed button on the list
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const doc = await openPdf(pdfUrl ?? `/api/download/${templateId}?file=standard`);
        const page = await doc.getPage(1);
        const viewport = page.getViewport({ scale: RENDER_SCALE });
        const pageCanvas = document.createElement("canvas");
        pageCanvas.width = Math.ceil(viewport.width);
        pageCanvas.height = Math.ceil(viewport.height);
        const ctx = pageCanvas.getContext("2d");
        if (!ctx) throw new Error("no canvas context");
        await page.render({ canvasContext: ctx, viewport }).promise;
        if (cancelled) return;

        const cropInto = (target: HTMLCanvasElement | null, rect: PictureRect) => {
          if (!target) return null;
          const sx = rect.x * pageCanvas.width;
          const sy = rect.y * pageCanvas.height;
          const sw = rect.w * pageCanvas.width;
          const sh = rect.h * pageCanvas.height;
          target.width = Math.ceil(sw);
          target.height = Math.ceil(sh);
          const tctx = target.getContext("2d");
          if (!tctx) return null;
          tctx.drawImage(pageCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
          return { width: sw, height: sh };
        };

        const a = cropInto(canvasARef.current, pictureA);
        const b = cropInto(canvasBRef.current, pictureB);
        if (a) setAspectA(a.width / a.height);
        if (b) setAspectB(b.width / b.height);
        if (!cancelled) setStatus("ready");

        // The answers page, if the sheet has one. A problem here never stops the game itself.
        if (doc.numPages >= 2) {
          try {
            const ap = await doc.getPage(2);
            const avp = ap.getViewport({ scale: RENDER_SCALE });
            const target = answersRef.current;
            const actx = target?.getContext("2d");
            if (target && actx && !cancelled) {
              target.width = Math.ceil(avp.width);
              target.height = Math.ceil(avp.height);
              await ap.render({ canvasContext: actx, viewport: avp }).promise;
              if (!cancelled) {
                setAspectAnswers(avp.width / avp.height);
                setHasAnswers(true);
              }
            }
          } catch {
            // no answers shown
          }
        }
      } catch {
        if (!cancelled) setStatus("error");
      }
    }

    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId, pdfUrl]);

  const total = marksA.length + marksB.length;

  function tapA(x: number, y: number) {
    if (total >= TARGET) return;
    const next = [...marksA, { x, y }];
    save(next, marksB);
    if (next.length + marksB.length === TARGET) markCompleted();
  }
  function tapB(x: number, y: number) {
    if (total >= TARGET) return;
    const next = [...marksB, { x, y }];
    save(marksA, next);
    if (marksA.length + next.length === TARGET) markCompleted();
  }
  function removeA(i: number) {
    save(marksA.filter((_, idx) => idx !== i), marksB);
  }
  function removeB(i: number) {
    save(marksA, marksB.filter((_, idx) => idx !== i));
  }
  function undoLast() {
    if (marksB.length >= marksA.length && marksB.length > 0) save(marksA, marksB.slice(0, -1));
    else if (marksA.length > 0) save(marksA.slice(0, -1), marksB);
  }
  function startAgain() {
    save([], []);
  }

  const tabButton = (key: "play" | "answers", label: string) => {
    const on = tab === key;
    return (
      <button
        type="button"
        role="tab"
        aria-selected={on}
        onClick={() => setTab(key)}
        className={ev ? "rounded-xl px-5 py-3 text-lg font-bold border-[3px] border-black" : "rounded-lg px-4 py-2 text-sm font-semibold"}
        style={
          ev
            ? { background: on ? "#FFD23F" : "#fff", color: "#1a1a1a" }
            : { background: on ? "#6D8C6A" : "#E4EEE2", color: on ? "#fff" : "#6D8C6A" }
        }
      >
        {label}
      </button>
    );
  };

  return (
    <div className="w-full max-w-[980px]">
      {hasAnswers && (
        <div role="tablist" className="flex flex-wrap gap-2 mb-3">
          {tabButton("play", "Find the differences")}
          {tabButton("answers", "Show answers")}
        </div>
      )}

      {/* The answers page: drawn once when the sheet loads, shown only on its own tab. */}
      <div style={{ display: tab === "answers" && hasAnswers ? "block" : "none" }} className="mb-4">
        <div className="rounded-xl bg-white border border-line overflow-hidden" style={{ width: "100%", aspectRatio: `${aspectAnswers}`, border: ev ? "4px solid #1a1a1a" : undefined }}>
          <canvas ref={answersRef} aria-label="The answers: the differences circled and numbered" style={{ width: "100%", height: "100%", display: "block" }} />
        </div>
        <p className={ev ? "mt-3 font-bold" : "mt-2 text-sm text-inkSoft"} style={ev ? { fontSize: 18 } : undefined}>
          The circled spots are the seven differences. Press &ldquo;Find the differences&rdquo; to go back to the pictures.
        </p>
      </div>

      <div style={{ display: tab === "answers" && hasAnswers ? "none" : "block" }}>
      {status === "error" ? (
        <p className="text-sm text-inkSoft rounded-xl p-4 bg-card border border-line mb-4">
          The pictures couldn't be loaded for playing on screen right now, but you can still print the sheet below.
        </p>
      ) : (
        <div className="grid gap-3 sm:gap-4 mb-4" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
          <div style={{ minWidth: 0 }}>
            <Picture
              canvasRef={canvasARef}
              aspect={aspectA}
              label="Picture A"
              marks={marksA}
              loading={status === "loading"}
              full={total >= TARGET}
              onTap={tapA}
              onRemove={removeA}
            />
          </div>
          <div style={{ minWidth: 0 }}>
            <Picture
              canvasRef={canvasBRef}
              aspect={aspectB}
              label="Picture B"
              marks={marksB}
              loading={status === "loading"}
              full={total >= TARGET}
              onTap={tapB}
              onRemove={removeB}
            />
          </div>
        </div>
      )}

      {/* One wide strip under the pictures, so the instructions, the count and Undo are in view while playing. */}
      <div
        className="grid gap-3 items-center rounded-2xl p-3 sm:p-4 sm:grid-cols-[1.3fr_1fr_auto]"
        style={ev ? { background: "#FFF4C2", border: "3px solid #1a1a1a", color: "#1a1a1a" } : { background: "#fff", border: "1px solid #e5dfd3" }}
      >
        <p className={ev ? "font-bold" : "text-sm text-inkSoft"} style={ev ? { fontSize: 18, lineHeight: 1.3 } : { lineHeight: 1.4 }}>
          {ev
            ? `FIND THE DIFFERENCES. Tap anywhere you see something different, on either picture. Tap a circle again to take it away. Up to ${TARGET}.`
            : `Look at both pictures and tap anything that looks different, on either one. There's no wrong answer. Tap a circle again to take it away. You can circle up to ${TARGET}.`}
        </p>
        <div className="text-center">
          <p className="font-semibold" style={ev ? { fontSize: 28, fontWeight: 800 } : { fontSize: 22 }} aria-live="polite">
            {total} of {TARGET} circled
          </p>
          <div className="flex justify-center gap-1.5 mt-1" aria-hidden="true">
            {Array.from({ length: TARGET }, (_, i) => (
              <span
                key={i}
                style={
                  ev
                    ? { width: 15, height: 15, borderRadius: "50%", border: "2px solid #1a1a1a", background: i < total ? "#1a1a1a" : "#fff" }
                    : { width: 11, height: 11, borderRadius: "50%", background: i < total ? "#b5714a" : "#e5dfd3" }
                }
              />
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <button
            onClick={undoLast}
            disabled={total === 0}
            className={ev ? "flex items-center gap-2 rounded-xl px-5 py-3 text-lg font-bold bg-white border-[3px] border-black disabled:opacity-40" : "flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold bg-cardTint disabled:opacity-40"}
          >
            <Undo2 size={14} /> Undo
          </button>
          <button onClick={startAgain} className={ev ? "flex items-center gap-2 rounded-xl px-5 py-3 text-lg font-bold border-[3px] border-black" : "flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold bg-cardTint"} style={ev ? { background: "#FFD23F", color: "#1a1a1a" } : undefined}>
            <RotateCcw size={14} /> Start again
          </button>
        </div>
      </div>

      {total >= TARGET && (
        <p className="mt-4 rounded-lg px-3 py-2 text-sm font-semibold inline-block" style={ev ? { background: "#FFF4C2", color: "#1a1a1a", fontSize: 20, fontWeight: 700 } : { background: "#e4eee2", color: "#2f7a63" }}>
          Well done — {TARGET} circled! Take a moment to look over the two pictures together.
        </p>
      )}
      {tracking && completed && (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold" style={{ color: "#2f7a63" }}>
          <Check size={14} /> Marked as completed
        </p>
      )}
      </div>

      <div className="mt-4 pt-3 border-t border-line">
        <p className="text-xs font-semibold text-inkSoft mb-2">Prefer paper?</p>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/download/${templateId}?file=standard`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold"
            style={{ background: "#E4EEE2", color: "#6D8C6A" }}
          >
            <Printer size={14} /> Print
          </a>
          {hasLargePrint && isPremium && (
            <a
              href={`/api/download/${templateId}?file=large-print`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold"
              style={{ background: "#FCEFE7", color: "#B5714A" }}
            >
              <Printer size={14} /> Print Large (A3)
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
