"use client";

import { useEffect, useRef, useState } from "react";

type Video = { title: string; youtubeId: string };
/* eslint-disable @typescript-eslint/no-explicit-any */
type YTPlayer = any;

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

function loadYouTube(): Promise<any> {
  return new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT); };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(s);
    }
  });
}

// One video that cannot be skipped: the YouTube controls are hidden, a see-through layer stops clicks reaching
// the video, any jump forward is undone, and it pauses if the person leaves the page.
function LockedVideo({ video, unlocked, onDone, demo }: { video: Video; unlocked: boolean; onDone: () => void; demo?: boolean }) {
  const holder = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer>(null);
  const furthest = useRef(0);
  const done = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [pct, setPct] = useState(0);
  const [finished, setFinished] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    let gone = false;
    loadYouTube().then((YT) => {
      if (gone || !holder.current) return;
      const el = document.createElement("div");
      holder.current.appendChild(el);
      player.current = new YT.Player(el, {
        videoId: video.youtubeId,
        width: "100%",
        height: "100%",
        playerVars: { controls: demo ? 1 : 0, disablekb: demo ? 0 : 1, fs: demo ? 1 : 0, rel: 0, modestbranding: 1, playsinline: 1, iv_load_policy: 3 },
        events: {
          onStateChange: (e: { data: number }) => {
            setPlaying(e.data === YT.PlayerState.PLAYING);
            if (e.data === YT.PlayerState.ENDED && !done.current) {
              done.current = true; setFinished(true); setPct(100); onDone();
            }
          },
        },
      });
      timer = setInterval(() => {
        const p = player.current;
        if (!p?.getCurrentTime || done.current || demo) return;
        const t = p.getCurrentTime(), d = p.getDuration();
        if (t > furthest.current + 2) { p.seekTo(furthest.current, true); setNote("Skipping ahead isn't allowed."); return; }
        if (t > furthest.current) furthest.current = t;
        if (d > 0) setPct(Math.min(99, Math.floor((100 * furthest.current) / d)));
      }, 500);
    });
    const pause = () => {
      if (player.current?.getPlayerState?.() === 1 && !done.current) { player.current.pauseVideo(); setNote("Paused because you left the page."); }
    };
    const vis = () => { if (document.hidden) pause(); };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("blur", pause);
    return () => { gone = true; clearInterval(timer); document.removeEventListener("visibilitychange", vis); window.removeEventListener("blur", pause); player.current?.destroy?.(); };
  }, [video.youtubeId, onDone, demo]);

  const toggle = () => {
    const p = player.current;
    if (!p || !unlocked || finished) return;
    setNote("");
    playing ? p.pauseVideo() : p.playVideo();
  };

  return (
    <div className={`rounded-xl bg-white border border-[#dcd6c8] p-3 mb-4 ${unlocked ? "" : "opacity-50"}`}>
      <div className="font-semibold mb-2">{video.title}{finished && " ✓"}</div>
      <div className="relative w-full overflow-hidden rounded-lg bg-black" style={{ aspectRatio: "16 / 9" }}>
        <div ref={holder} className="absolute inset-0 [&_iframe]:w-full [&_iframe]:h-full" />
        {!demo && <div className="absolute inset-0" onClick={toggle} aria-hidden />}
      </div>
      <div className="h-3 bg-[#e6e1d4] rounded-lg overflow-hidden mt-3"><div className="h-full bg-[#7bb08f] transition-all" style={{ width: `${pct}%` }} /></div>
      <div className="flex items-center justify-between mt-2 gap-3">
        <div className="text-sm text-[#5a564b]">
          {!unlocked ? "Watch the first video to unlock this one." : finished ? "Finished." : note || `Watched ${pct}%`}
        </div>
        {demo ? (
          <button onClick={() => { if (!done.current) { done.current = true; setFinished(true); setPct(100); onDone(); } }} disabled={finished} className="rounded-lg bg-[#f1d2be] px-4 py-2 font-semibold disabled:opacity-40">
            {finished ? "Done" : "Skip (demo only)"}
          </button>
        ) : (
          <button onClick={toggle} disabled={!unlocked || finished} className="rounded-lg bg-[#c9e6dd] px-4 py-2 font-semibold disabled:opacity-40">
            {finished ? "Done" : playing ? "Pause" : "Play"}
          </button>
        )}
      </div>
    </div>
  );
}

export default function StaffTrainingPlayer({ slug, sectionId, videos, demo }: { slug: string; sectionId: string; videos: Video[]; demo?: boolean }) {
  const [doneCount, setDoneCount] = useState(0);
  const [checked, setChecked] = useState(false);
  const [initials, setInitials] = useState("");
  const [saving, setSaving] = useState(false);
  const [signedAt, setSignedAt] = useState<string | null>(null);
  const [error, setError] = useState("");
  const allDone = doneCount >= videos.length;
  const can = allDone && checked && /^[A-Z]{2,4}$/.test(initials) && !saving && !signedAt;
  // Stable per-video callbacks so a re-render never restarts a video.
  const callbacks = useRef<(() => void)[]>([]);
  videos.forEach((_, i) => { callbacks.current[i] ||= () => setDoneCount((c) => Math.max(c, i + 1)); });

  async function sign() {
    setSaving(true); setError("");
    if (demo) { setSignedAt(new Date().toLocaleString("en-GB")); setSaving(false); return; }
    try {
      const r = await fetch("/api/staff-training/sign", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, sectionId, initials }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Could not save. Please try again.");
      setSignedAt(new Date(j.signedAt).toLocaleString("en-GB"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save. Please try again.");
    } finally { setSaving(false); }
  }

  return (
    <div>
      {videos.map((v, i) => (
        <LockedVideo key={v.youtubeId + i} video={v} unlocked={demo || i <= doneCount} onDone={callbacks.current[i]} demo={demo} />
      ))}
      <div className={`rounded-xl bg-white border border-[#dcd6c8] p-4 ${allDone ? "" : "opacity-50 pointer-events-none"}`}>
        <h2 className="font-serif text-xl mb-2">Sign-off</h2>
        <label className="flex gap-3 items-start leading-snug">
          <input type="checkbox" className="mt-1 h-5 w-5" checked={checked} onChange={(e) => setChecked(e.target.checked)} disabled={!!signedAt} />
          <span>I understand and acknowledge that I have watched the videos.</span>
        </label>
        <div className="mt-3 flex items-center gap-3">
          <span>Your initials:</span>
          <input
            value={initials} maxLength={4} placeholder="AB" autoComplete="off" disabled={!!signedAt}
            onChange={(e) => setInitials(e.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase())}
            className="w-28 rounded-lg border-2 border-[#c9c2b0] px-2 py-2 text-center text-xl tracking-[4px] uppercase"
          />
        </div>
        <button onClick={sign} disabled={!can} className="mt-4 rounded-lg bg-[#7bb08f] px-5 py-3 font-semibold text-white disabled:opacity-40">
          {saving ? "Saving…" : "Sign"}
        </button>
        {error && <div className="mt-3 text-red-700 text-sm">{error}</div>}
        {signedAt && <div className="mt-3 rounded-lg bg-[#d8e7cb] p-3 font-semibold">Signed: {initials} on {signedAt}. Thank you.{demo && " (Demo only: nothing was saved.)"}</div>}
      </div>
    </div>
  );
}
