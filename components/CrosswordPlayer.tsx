"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Eye, Heart, Lightbulb, Printer, RotateCcw } from "lucide-react";
import type { CrosswordClue } from "@/lib/crossword";
import { useEasyView } from "@/components/EasyView";

const MAX_LIVES = 3;

// Colours from the printed sheets.
const INK = "#3f3237";
const ANSWER = "#2f7a63";
const WRONG_INK = "#c0392b";
const WORD_TINT = "#fcefe7";
const SELECTED = "#f1d2be";
const BLOCK = "#3f3237";
// The block squares on the printed sheet, in the order they repeat along each row (shifting one place per row).
const BLOCK_COLOURS = ["#d5e5ec", "#f0dbcb", "#dee8d8", "#e7dceb", "#f0e6c4"];

type Direction = "across" | "down";

// A Crossword to solve on screen: tap a square (tap it again to switch
// between across and down), then type. Wrong letters show in red straight
// away. Progress is kept on this device.
export default function CrosswordPlayer({
  templateId,
  rows,
  cols,
  solution,
  numbers,
  across,
  down,
  tracking,
  initiallyCompleted,
  hasLargePrint,
  isPremium,
}: {
  templateId: string;
  rows: number;
  cols: number;
  solution: string[];
  numbers: [number, number, number][];
  across: CrosswordClue[];
  down: CrosswordClue[];
  tracking: boolean;
  initiallyCompleted: boolean;
  hasLargePrint: boolean;
  isPremium: boolean;
}) {
  const storageKey = `crossword:${templateId}`;
  const empty = () => solution.map((row) => row.replace(/[^.]/g, " "));
  const [letters, setLetters] = useState<string[]>(empty);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [direction, setDirection] = useState<Direction>("across");
  const [revealed, setRevealed] = useState(false);
  const [message, setMessage] = useState("");
  const [completed, setCompleted] = useState(initiallyCompleted);
  const [lives, setLives] = useState(MAX_LIVES);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
      if (Array.isArray(saved) && saved.length === rows) setLetters(saved);
    } catch {
      // nothing saved, or storage unavailable
    }
  }, [storageKey, rows]);

  const isCell = (r: number, c: number) => r >= 0 && r < rows && c >= 0 && c < cols && solution[r][c] !== ".";
  const numberAt = new Map(numbers.map(([r, c, n]) => [`${r},${c}`, n]));
  const clues = { across, down };

  // The clue whose answer covers this square in this direction.
  function clueAt(r: number, c: number, dir: Direction) {
    return clues[dir].find((e) =>
      dir === "across"
        ? e.row === r && c >= e.col && c < e.col + e.answer.length
        : e.col === c && r >= e.row && r < e.row + e.answer.length
    );
  }
  function cellsOf(e: CrosswordClue, dir: Direction): [number, number][] {
    return Array.from({ length: e.answer.length }, (_, k) =>
      dir === "across" ? [e.row, e.col + k] : [e.row + k, e.col]
    );
  }
  const solved = (e: CrosswordClue, dir: Direction) =>
    cellsOf(e, dir).every(([r, c]) => letters[r][c] === solution[r][c]);

  function save(next: string[]) {
    setLetters(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // storage unavailable: progress just isn't kept
    }
    if (next.every((row, r) => row === solution[r])) {
      setMessage("Well done — the crossword is complete!");
      markCompleted();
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

  function select(r: number, c: number) {
    if (!isCell(r, c)) return;
    if (selected && selected[0] === r && selected[1] === c) {
      const other: Direction = direction === "across" ? "down" : "across";
      if (clueAt(r, c, other)) setDirection(other);
    } else {
      setSelected([r, c]);
      if (!clueAt(r, c, direction)) setDirection(direction === "across" ? "down" : "across");
    }
    setMessage("");
    input.current?.focus();
  }

  function selectClue(e: CrosswordClue, dir: Direction) {
    setDirection(dir);
    setSelected([e.row, e.col]);
    setMessage("");
    input.current?.focus();
  }

  function setLetter(r: number, c: number, ch: string, next: string[]) {
    next[r] = next[r].slice(0, c) + ch + next[r].slice(c + 1);
  }

  function type(ch: string) {
    if (!selected) return;
    const [r, c] = selected;
    const upper = ch.toUpperCase();
    const wasWrong = upper !== solution[r][c];

    if (wasWrong) {
      const remaining = lives - 1;
      if (remaining <= 0) {
        // Out of lives: start this crossword fresh rather than let mistakes pile up.
        save(empty());
        setSelected(null);
        setRevealed(false);
        setLives(MAX_LIVES);
        setMessage("No trouble — let's start this crossword fresh.");
        return;
      }
      setLives(remaining);
    }

    const next = [...letters];
    setLetter(r, c, upper, next);
    save(next);
    // Move on to the next square of the word.
    const [dr, dc] = direction === "across" ? [0, 1] : [1, 0];
    if (isCell(r + dr, c + dc)) setSelected([r + dr, c + dc]);
  }

  function erase() {
    if (!selected) return;
    const [r, c] = selected;
    const next = [...letters];
    if (letters[r][c] === " ") {
      // Already empty: step back and clear that one instead.
      const [dr, dc] = direction === "across" ? [0, -1] : [-1, 0];
      if (!isCell(r + dr, c + dc)) return;
      setLetter(r + dr, c + dc, " ", next);
      setSelected([r + dr, c + dc]);
    } else {
      setLetter(r, c, " ", next);
    }
    save(next);
  }

  function revealWord() {
    const e = selected && clueAt(selected[0], selected[1], direction);
    if (!e) return;
    const next = [...letters];
    for (const [r, c] of cellsOf(e, direction)) setLetter(r, c, solution[r][c], next);
    save(next);
  }

  function startAgain() {
    save(empty());
    setSelected(null);
    setRevealed(false);
    setMessage("");
    setLives(MAX_LIVES);
  }

  const current = selected ? clueAt(selected[0], selected[1], direction) : undefined;
  const inCurrent = new Set(current ? cellsOf(current, direction).map(([r, c]) => `${r},${c}`) : []);
  const ev = useEasyView();
  const cell = `min(${ev ? 40 : 34}px, calc((100vw - 72px) / ${cols}))`;

  return (
    <div className="flex flex-wrap justify-start gap-6 sm:gap-8 items-start">
      <div>
        <p
          className={ev ? "mb-3 rounded-2xl px-4 py-3 min-h-[40px] text-center" : "mb-3 rounded-lg px-3 py-2 text-sm min-h-[40px]"}
          style={ev ? { width: 0, minWidth: "100%", background: "#FFF4C2", color: "#1a1a1a", fontSize: 22, fontWeight: 700, lineHeight: 1.25 } : { width: 0, minWidth: "100%", background: WORD_TINT, color: INK }}
        >
          {current ? (
            <>
              {ev && <span className="block text-sm" style={{ color: "#444" }}>{current.num} {direction.toUpperCase()}</span>}
              {!ev && (
                <span className="font-bold">
                  {current.num} {direction}:
                </span>
              )}{" "}
              {current.clue} ({current.lengths})
            </>
          ) : (
            "Tap a square to start."
          )}
        </p>
        <div className="rounded-2xl bg-white p-4 border border-line" style={{ display: "inline-block" }}>
          {/* Hidden box that brings up the keyboard on phones and tablets. */}
          <input
            ref={input}
            aria-label="Type a letter"
            autoCapitalize="characters"
            autoComplete="off"
            className="absolute opacity-0 w-px h-px"
            value=""
            onChange={(e) => {
              const ch = e.target.value.slice(-1);
              if (/[a-z]/i.test(ch)) type(ch);
            }}
            onKeyDown={(e) => {
              if (e.key === "Backspace" || e.key === "Delete") {
                erase();
                e.preventDefault();
              } else if (e.key.startsWith("Arrow") && selected) {
                const [dr, dc] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[
                  e.key as "ArrowUp"
                ] ?? [0, 0];
                let [r, c] = [selected[0] + dr, selected[1] + dc];
                while (r >= 0 && r < rows && c >= 0 && c < cols && !isCell(r, c)) [r, c] = [r + dr, c + dc];
                if (isCell(r, c)) setSelected([r, c]);
                e.preventDefault();
              }
            }}
          />
          <div
            role="grid"
            aria-label="Crossword grid"
            style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, ${cell})`, gap: ev ? 2 : 0, border: ev ? undefined : `2px solid ${BLOCK}` }}
          >
            {solution.flatMap((row, r) =>
              row.split("").map((sol, c) => {
                if (sol === ".")
                  return (
                    <div
                      key={`${r}-${c}`}
                      style={{ width: cell, height: cell, background: ev ? "#1a1a1a" : BLOCK_COLOURS[(r + c) % BLOCK_COLOURS.length], boxShadow: ev ? undefined : "inset 0 0 0 1px #d9d1c4" }}
                    />
                  );
                const typed = letters[r][c] !== " " ? letters[r][c] : "";
                const shown = typed || (revealed ? sol : "");
                const wrong = !!typed && typed !== sol;
                const isSel = selected && selected[0] === r && selected[1] === c;
                const num = numberAt.get(`${r},${c}`);
                return (
                  <button
                    key={`${r}-${c}`}
                    role="gridcell"
                    aria-label={`${num ? `${num}, ` : ""}row ${r + 1}, column ${c + 1}${typed ? `, ${typed}${wrong ? ", wrong" : ""}` : ", empty"}`}
                    onClick={() => select(r, c)}
                    className="relative"
                    style={{
                      width: cell,
                      height: cell,
                      border: ev ? "2px solid #1a1a1a" : "none",
                      boxShadow: ev ? undefined : `inset 0 0 0 1.5px ${BLOCK}`,
                      background: ev ? (isSel ? "#FFD23F" : inCurrent.has(`${r},${c}`) ? "#FFF4C2" : "#fff") : isSel ? "#f4c978" : inCurrent.has(`${r},${c}`) ? "#fdeccb" : "#fff",
                      outline: ev && isSel ? "4px solid #1a1a1a" : undefined,
                      outlineOffset: -4,
                      fontSize: `calc(${cell} * 0.55)`,
                      fontWeight: 700,
                      color: ev ? "#1a1a1a" : wrong ? WRONG_INK : typed ? ANSWER : "#b9ad9c",
                      textDecoration: ev && wrong ? "underline wavy #1a1a1a" : undefined,
                      fontFamily: "Helvetica, Arial, sans-serif",
                    }}
                  >
                    {num && (
                      <span
                        className="absolute flex items-center justify-center leading-none"
                        style={
                          ev
                            ? { left: 2, top: 0, fontSize: `calc(${cell} * 0.26)`, color: INK, fontWeight: 600 }
                            : { left: 2, top: 2, width: `calc(${cell} * 0.42)`, height: `calc(${cell} * 0.42)`, borderRadius: "50%", border: `1px solid ${BLOCK}`, background: "#fff", fontSize: `calc(${cell} * 0.25)`, color: INK, fontWeight: 600 }
                        }
                      >
                        {num}
                      </span>
                    )}
                    {shown}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="max-w-[320px] flex-1 min-w-[230px]">
        {ev ? (
          <>
            <p className="mb-3 font-bold" style={{ fontSize: 18, lineHeight: 1.3, color: "#1a1a1a" }}>
              Tap a square and type. Tap the same square again to switch between across and down. A wrong letter is underlined with a wavy line.
            </p>
            <p className="font-bold mb-3" style={{ fontSize: 20, color: "#1a1a1a" }}>
              Lives left: <span style={{ fontSize: 30 }}>{lives}</span>
            </p>
          </>
        ) : (
          <>
            <p className="text-sm text-inkSoft mb-3">
              Tap a square and type. Tap the same square again to switch between across and down.
              Wrong letters show in red.
            </p>
            <div className="flex items-center gap-1 mb-3" aria-label={`${lives} of ${MAX_LIVES} lives left`}>
              {Array.from({ length: MAX_LIVES }, (_, i) => (
                <Heart key={i} size={20} color={WRONG_INK} fill={i < lives ? WRONG_INK : "none"} strokeWidth={2} />
              ))}
            </div>
          </>
        )}
        <div className="flex flex-wrap gap-2">
          <button onClick={revealWord} disabled={!current} className={ev ? "flex items-center gap-2 rounded-xl px-5 py-3 text-lg font-bold disabled:opacity-50" : "flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold bg-cardTint disabled:opacity-50"} style={ev ? { background: "#FFD23F", color: "#1a1a1a" } : undefined}>
            <Lightbulb size={14} /> Reveal this word
          </button>
          <button onClick={() => setRevealed((v) => !v)} className={ev ? "flex items-center gap-2 rounded-xl px-5 py-3 text-lg font-bold bg-white border-[3px] border-black" : "flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold bg-cardTint"}>
            <Eye size={14} /> {revealed ? "Hide answers" : "Show answers"}
          </button>
          <button onClick={startAgain} className={ev ? "flex items-center gap-2 rounded-xl px-5 py-3 text-lg font-bold bg-white border-[3px] border-black" : "flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold bg-cardTint"}>
            <RotateCcw size={14} /> Start again
          </button>
        </div>

        {message && (
          <p className="mt-4 rounded-lg px-3 py-2 text-sm font-semibold" style={ev ? { background: "#FFF4C2", color: "#1a1a1a", fontSize: 20, fontWeight: 700 } : { background: "#e4eee2", color: ANSWER }}>
            {message}
          </p>
        )}
        {tracking && completed && (
          <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold" style={{ color: ANSWER }}>
            <Check size={14} /> Marked as completed
          </p>
        )}

        <div className="mt-6 pt-4 border-t border-line">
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
      <div className="w-full max-w-[880px] rounded-2xl bg-white border border-line p-5 sm:p-6 grid gap-6 sm:grid-cols-2">
        {(["across", "down"] as Direction[]).map((dir) => (
        <div key={dir}>
          <p className={ev ? "font-bold capitalize mb-1" : "font-bold uppercase tracking-wide mb-2"} style={ev ? { fontSize: 22 } : { color: "#d0662b", fontSize: 18 }}>{dir}</p>
          <ul className="space-y-1">
            {clues[dir].map((e) => {
              const isCurrent = current === e && direction === dir;
              const done = solved(e, dir);
              return (
                <li key={e.num}>
                  <button
                    onClick={() => selectClue(e, dir)}
                    className={ev ? "text-left rounded-md px-2 py-1.5 w-full" : "text-left text-sm rounded-md px-2 py-1 w-full"}
                    style={{
                      background: isCurrent ? (ev ? "#FFD23F" : WORD_TINT) : "transparent",
                      color: ev ? "#1a1a1a" : done ? "#8a7a6b" : INK,
                      textDecoration: done ? "line-through" : "none",
                      fontSize: ev ? 17 : undefined,
                      border: ev && isCurrent ? "3px solid #1a1a1a" : ev ? "2px solid transparent" : undefined,
                    }}
                  >
                    <span className="font-bold">{e.num}.</span> {done && "✓ "}
                    {e.clue} ({e.lengths})
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      </div>
    </div>
  );
}
