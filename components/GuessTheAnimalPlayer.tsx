"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Printer, RotateCcw } from "lucide-react";
import { openPdf } from "@/lib/pdfPage";

// The website's pastels (the Guess the Word petals), one for each of the nine names.
const PASTELS = ["#c9e6dd", "#dfd5ec", "#f1d2be", "#e8b98f", "#d8e7cb", "#f2d6da", "#cfe3f2", "#f2e2b8", "#dde9f2"];

// Where the nine round pictures sit on the A4 sheet, in PDF points (the sheets are all laid out the same).
const PAGE_W = 595.28;
const RADIUS = 72;
const centre = (i: number) => ({ x: 125 + (i % 3) * 172.5, y: 212 + Math.floor(i / 3) * 208 });
const RENDER_SCALE = 2.5;

const shuffled = (n: number) => {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Guess the Animal on screen: drag each name onto its picture (or tap the name, then the picture).
export default function GuessTheAnimalPlayer({
  templateId,
  pdfUrl,
  names,
  tracking,
  initiallyCompleted,
  hasLargePrint,
  isPremium,
}: {
  templateId: string;
  pdfUrl?: string;
  names: string[];
  tracking: boolean;
  initiallyCompleted: boolean;
  hasLargePrint: boolean;
  isPremium: boolean;
}) {
  const [images, setImages] = useState<string[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [order, setOrder] = useState<number[]>(() => names.map((_, i) => i));
  const [found, setFound] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [wrong, setWrong] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ name: number; x: number; y: number } | null>(null);
  const [message, setMessage] = useState("");
  const [completed, setCompleted] = useState(initiallyCompleted);
  const start = useRef<{ name: number; x: number; y: number; moved: boolean } | null>(null);

  useEffect(() => setOrder(shuffled(names.length)), [names]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const doc = await openPdf(pdfUrl ?? `/api/download/${templateId}?file=standard`);
        const page = await doc.getPage(1);
        const viewport = page.getViewport({ scale: RENDER_SCALE });
        const sheet = document.createElement("canvas");
        sheet.width = viewport.width;
        sheet.height = viewport.height;
        await page.render({ canvasContext: sheet.getContext("2d")!, viewport }).promise;
        const unit = sheet.width / PAGE_W;
        const crops = names.map((_, i) => {
          const c = centre(i);
          const size = RADIUS * 2 * unit;
          const crop = document.createElement("canvas");
          crop.width = size;
          crop.height = size;
          crop.getContext("2d")!.drawImage(sheet, (c.x - RADIUS) * unit, (c.y - RADIUS) * unit, size, size, 0, 0, size, size);
          return crop.toDataURL("image/jpeg", 0.9);
        });
        if (!cancelled) setImages(crops);
      } catch {
        if (!cancelled) setLoadError(true);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [templateId, pdfUrl, names]);

  const markCompleted = useCallback(async () => {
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
  }, [tracking, completed, templateId]);

  function place(name: number, picture: number) {
    if (found.includes(picture)) return;
    setSelected(null);
    // Two pictures never share an animal on one sheet, so the name alone decides.
    if (names[name] === names[picture]) {
      const next = [...found, picture];
      setFound(next);
      const done = next.length === names.length;
      setMessage(done ? "Well done! You found every animal." : "Yes, that is right!");
      if (done) markCompleted();
    } else {
      setWrong(picture);
      setMessage("Not that one. Have another go.");
      setTimeout(() => setWrong(null), 1400);
    }
  }

  function pictureAt(x: number, y: number) {
    const el = document.elementFromPoint(x, y)?.closest("[data-picture]");
    return el ? Number(el.getAttribute("data-picture")) : null;
  }

  function startAgain() {
    setOrder(shuffled(names.length));
    setFound([]);
    setSelected(null);
    setWrong(null);
    setMessage("");
  }

  return (
    <div className="w-full max-w-[620px] lg:max-w-[900px] play-two-col" style={{ ["--panel" as string]: "230px" }}>
      <p className="text-sm text-inkSoft mb-3 text-center">Drag each name onto its animal. You can also tap a name, then tap the picture.</p>

      {loadError && (
        <p className="mb-4 rounded-lg px-3 py-2 text-sm font-semibold" style={{ background: "#fcefe7", color: "#3f3237" }}>
          The pictures couldn&apos;t be loaded. Please try again in a moment.
        </p>
      )}

      {!loadError && images === null && <p className="text-sm text-inkSoft text-center">Getting the pictures ready…</p>}

      {images && (
        <>
          <div className="sticky top-0 z-10 flex flex-wrap lg:flex-col lg:flex-nowrap justify-center gap-2 rounded-xl bg-card border border-line p-3 mb-2 min-h-[62px]">
            {order
              .filter((i) => !found.includes(i))
              .map((i) => (
                <button
                  key={i}
                  type="button"
                  className="rounded-full px-4 py-2 font-bold select-none cursor-grab"
                  style={{ background: PASTELS[i], color: "#3f3237", touchAction: "none", outline: selected === i ? "4px solid #4a7fb5" : undefined, opacity: drag?.name === i ? 0.35 : 1 }}
                  aria-pressed={selected === i}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    start.current = { name: i, x: e.clientX, y: e.clientY, moved: false };
                  }}
                  onPointerMove={(e) => {
                    const s = start.current;
                    if (!s || s.name !== i) return;
                    if (!s.moved && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 8) return;
                    s.moved = true;
                    setDrag({ name: i, x: e.clientX, y: e.clientY });
                  }}
                  onPointerUp={(e) => {
                    const s = start.current;
                    start.current = null;
                    setDrag(null);
                    if (!s) return;
                    if (s.moved) {
                      const picture = pictureAt(e.clientX, e.clientY);
                      if (picture !== null) place(i, picture);
                    } else setSelected(selected === i ? null : i);
                  }}
                  onPointerCancel={() => {
                    start.current = null;
                    setDrag(null);
                  }}
                  onClick={(e) => {
                    if (e.detail === 0) setSelected(selected === i ? null : i); // keyboard
                  }}
                >
                  {names[i]}
                </button>
              ))}
          </div>

          <p className="text-center font-bold min-h-[28px] mb-2" aria-live="polite">{message}</p>

          <div className="grid grid-cols-3 gap-3 rounded-xl bg-card border border-line p-3 play-board">
            {images.map((src, i) => {
              const done = found.includes(i);
              return (
                <button key={i} type="button" data-picture={i} onClick={() => selected !== null && place(selected, i)} aria-label={done ? names[i] : `Mystery animal ${i + 1}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" draggable={false} className="w-full aspect-square rounded-full" style={{ border: done ? "6px solid #2f7a63" : "4px solid #d9cfc1" }} />
                  <span
                    className="mt-2 flex items-center justify-center min-h-[36px] font-bold rounded-full text-sm sm:text-base"
                    style={done ? { background: PASTELS[i], color: "#2e2b24" } : { borderBottom: "3px dotted #d9cfc1", borderRadius: 0, color: "#b3261e" }}
                  >
                    {done ? names[i] : wrong === i ? "Try again" : ""}
                  </span>
                </button>
              );
            })}
          </div>

          {drag && (
            <span className="fixed z-50 pointer-events-none rounded-full px-4 py-2 font-bold shadow-lg -translate-x-1/2 -translate-y-1/2" style={{ left: drag.x, top: drag.y, background: PASTELS[drag.name], color: "#3f3237" }}>
              {names[drag.name]}
            </span>
          )}

          {tracking && completed && (
            <p className="mt-3 flex items-center justify-center gap-1.5 text-sm font-semibold" style={{ color: "#2f7a63" }}>
              <Check size={14} /> Marked as completed
            </p>
          )}

          <div className="flex justify-center mt-4">
            <button onClick={startAgain} className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold bg-cardTint">
              <RotateCcw size={14} /> Start again
            </button>
          </div>
        </>
      )}

      <div className="mt-6 pt-4 border-t border-line play-wide">
        <p className="text-xs font-semibold text-inkSoft mb-2">Prefer paper?</p>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/download/${templateId}?file=standard`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold" style={{ background: "#E4EEE2", color: "#6D8C6A" }}>
            <Printer size={14} /> Print
          </a>
          {hasLargePrint && isPremium && (
            <a href={`/api/download/${templateId}?file=large-print`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold" style={{ background: "#FCEFE7", color: "#B5714A" }}>
              <Printer size={14} /> Print Large (A3)
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
