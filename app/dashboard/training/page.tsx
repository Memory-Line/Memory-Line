import Link from "next/link";
import { careGate } from "@/lib/careGate";
import { londonDate } from "@/lib/care";
import { trainingMatrix } from "@/lib/careTraining";
import TrainingForms from "./TrainingForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Training | Activity Central" };

const COLOURS = { green: "#b9ddb0", amber: "#f6c65b", red: "#ee8f8a", none: "#eeeeee" };
const WORDS = { green: "In date", amber: "Due soon", red: "Overdue", none: "Not done" };

export default async function TrainingPage() {
  const { care, instead } = await careGate();
  if (!care) return instead;
  const manager = care.role === "manager";
  const { people: all, courses, due } = await trainingMatrix(care.home.id);
  // Staff see their own row only.
  const people = manager ? all : all.filter((p) => p.userId === care.userId);

  return (
    <div>
      <h1 className="font-serif text-2xl sm:text-3xl">Training</h1>
      <Link href="/dashboard/care/training" className="inline-block mt-3 rounded-lg border-2 border-[#111] bg-[#E5DEEF] px-4 py-3 font-semibold">Training videos and sign-off</Link>
      {manager && due > 0 && <div className="mt-3 rounded-xl bg-[#F1DEDE] px-4 py-3 font-semibold">{due} training {due === 1 ? "record is" : "records are"} overdue or due soon</div>}
      <div className="mt-3 rounded-xl bg-card border border-line p-3 overflow-x-auto">
        <h2 className="font-serif text-lg mb-2">{manager ? "Training matrix" : "Your training"}</h2>
        {courses.length === 0 || people.length === 0 ? (
          <p className="text-sm text-clay">{manager ? "Add a course, and approve your staff, to see the matrix." : "Nothing recorded yet."}</p>
        ) : (
          <table className="w-full text-sm border-separate" style={{ borderSpacing: 4 }}>
            <thead>
              <tr><th className="text-left font-semibold">Staff</th>{courses.map((c) => <th key={c.id} className="font-semibold">{c.title}</th>)}</tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  {p.cells.map((c) => (
                    <td key={c.courseId} className="rounded-lg text-center px-2 py-2" style={{ background: COLOURS[c.status] }}>
                      <div className="font-semibold">{WORDS[c.status]}</div>
                      {c.expires && <div className="text-xs">until {londonDate(c.expires)}</div>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {manager && <TrainingForms courses={courses} people={all.map((p) => ({ id: p.id, name: p.name }))} />}
    </div>
  );
}
