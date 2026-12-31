"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm";
const card = "rounded-xl bg-white border-2 border-[#111] p-4 space-y-3";
const save = "rounded-lg bg-[#2F7A63] px-4 py-2 font-semibold text-white disabled:opacity-40";

export default function TrainingForms({ courses, people }: { courses: { id: string; title: string; renewMonths: number }[]; people: { id: string; name: string }[] }) {
  const router = useRouter();
  const [course, setCourse] = useState({ title: "", renewMonths: 12 });
  const [courseId, setCourseId] = useState("");
  const [date, setDate] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const send = async (url: string, body: unknown) => {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) window.alert((await r.json().catch(() => ({}))).error || "That didn't work. Please try again.");
    else router.refresh();
    return r.ok;
  };
  return (
    <div className="grid gap-3 sm:grid-cols-2 mt-4">
      <form className={card} onSubmit={async (e) => { e.preventDefault(); if (await send("/api/care/courses", course)) setCourse({ title: "", renewMonths: 12 }); }}>
        <h2 className="font-serif text-lg">Add a course</h2>
        <label className="block text-sm">Course name<input className={input} required maxLength={100} value={course.title} onChange={(e) => setCourse({ ...course, title: e.target.value })} /></label>
        <label className="block text-sm">Renewed every
          <select className={input} value={course.renewMonths} onChange={(e) => setCourse({ ...course, renewMonths: Number(e.target.value) })}>
            {[6, 12, 24, 36, 60].map((m) => <option key={m} value={m}>{m < 12 ? `${m} months` : m === 12 ? "year" : `${m / 12} years`}</option>)}
          </select>
        </label>
        <button className={save}>Add course</button>
        {courses.map((c) => (
          <div key={c.id} className="flex justify-between text-sm border-t border-line pt-2">
            <span>{c.title} ({c.renewMonths} months)</span>
            <button type="button" className="underline text-red-700" onClick={() => window.confirm(`Remove ${c.title} from the matrix?`) && send("/api/care/courses", { removeId: c.id })}>Remove</button>
          </div>
        ))}
      </form>
      <form className={card} onSubmit={async (e) => { e.preventDefault(); if (await send("/api/care/attendance", { courseId, date, memberIds: picked })) setPicked([]); }}>
        <h2 className="font-serif text-lg">Record face-to-face training</h2>
        <label className="block text-sm">Course
          <select className={input} required value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">Choose a course</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </label>
        <label className="block text-sm">Date attended<input className={input} type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <fieldset className="text-sm">
          <legend>Who attended?</legend>
          {people.map((p) => (
            <label key={p.id} className="flex items-center gap-2 py-1">
              <input type="checkbox" className="h-5 w-5" checked={picked.includes(p.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((x) => x !== p.id))} />
              {p.name}
            </label>
          ))}
          {people.length === 0 && <div className="text-clay">Add and approve staff first.</div>}
        </fieldset>
        <button className={save} disabled={!picked.length}>Save</button>
      </form>
    </div>
  );
}
