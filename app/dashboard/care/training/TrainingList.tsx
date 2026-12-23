"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { LockedVideo } from "@/app/staff-training/[slug]/StaffTrainingPlayer";

type Item = { id: string; title: string; youtubeId: string | null; signed: string | null };

function Training({ item }: { item: Item }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const finished = useCallback(() => setDone(true), []);
  async function sign() {
    const r = await fetch(`/api/care/training/${item.id}/sign`, { method: "POST" });
    if (!r.ok) return setError((await r.json().catch(() => ({}))).error || "Could not save. Please try again.");
    router.refresh();
  }
  return (
    <div className="rounded-xl bg-card border border-line p-3 mb-3">
      <button className="w-full text-left font-semibold" onClick={() => setOpen(!open)}>
        {item.title} {item.signed && <span className="text-green-800 text-sm font-normal">✓ signed {item.signed}</span>}
      </button>
      {open && !item.signed && (
        <div className="mt-3">
          {item.youtubeId ? (
            <LockedVideo video={{ title: item.title, youtubeId: item.youtubeId }} unlocked onDone={finished} />
          ) : (
            <a className="inline-block rounded-lg bg-[#f1d2be] px-4 py-2 font-semibold" href={`/api/care/training/${item.id}/file`} onClick={finished}>Open the file</a>
          )}
          <div className="mt-3">
            <button onClick={sign} disabled={!done} className="rounded-lg bg-[#2F7A63] px-5 py-3 font-semibold text-white disabled:opacity-40">I have completed this. Sign off</button>
            {!done && <div className="text-sm text-clay mt-1">{item.youtubeId ? "Unlocks when the video has played to the end." : "Unlocks when you open the file."}</div>}
            {error && <div className="text-sm text-red-700 mt-1">{error}</div>}
          </div>
        </div>
      )}
    </div>
  );
}

export default function TrainingList({ items }: { items: Item[] }) {
  if (!items.length) return <div className="rounded-xl bg-card border border-line p-4">No training has been added yet.</div>;
  return <>{items.map((i) => <Training key={i.id} item={i} />)}</>;
}
