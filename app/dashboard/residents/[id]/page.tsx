import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PARTICIPATION, applyRetention, londonDate, londonTime, open, residentList } from "@/lib/care";
import { careGate } from "@/lib/careGate";
import { recentlyDone } from "@/lib/careDone";
import { RemoveResident } from "../AddResident";
import ResidentLog from "../ResidentLog";

export const dynamic = "force-dynamic";
export const metadata = { title: "Resident log | Activity Central" };

export default async function ResidentPage({ params }: { params: { id: string } }) {
  const { care, instead } = await careGate();
  if (!care) return instead;
  await applyRetention(care.home);
  const [residents, done, rows] = await Promise.all([
    residentList(care.home.id),
    recentlyDone(care.home.id, care.home.ownerId),
    prisma.activityRecord.findMany({ where: { careHomeId: care.home.id, archivedAt: null }, orderBy: { occurredAt: "desc" }, take: 2000 }),
  ]);
  const person = residents.find((r) => r.id === params.id);
  if (!person) notFound();
  // Entries from before residents were listed are matched on name and room.
  const mine = rows.filter((r) => r.residentId === person.id || (!r.residentId && open(r.resident) === person.name && open(r.room) === person.room));

  return (
    <div>
      <Link href="/dashboard/residents" className="text-sm underline">&larr; All residents</Link>
      <div className="mt-2 rounded-xl border-2 border-[#111] bg-[#D6EBE3] p-4">
        <h1 className="font-serif text-2xl sm:text-3xl">{person.name}</h1>
        <div>Room {person.room}</div>
      </div>
      <ResidentLog residents={residents} done={done} residentId={person.id} />
      <div className="rounded-xl bg-card border border-line p-4">
        <h2 className="font-serif text-xl mb-1">Activity log</h2>
        {mine.map((r) => (
          <div key={r.id} className="border-t border-line py-3 text-sm">
            <div className="font-semibold">{londonDate(r.occurredAt)} {londonTime(r.occurredAt)} &middot; {r.activityName}</div>
            {open(r.note) && <div>{open(r.note)}</div>}
            <div className="text-clay">
              Logged by {open(r.staffName)}
              {r.participation && ` · ${PARTICIPATION[r.participation as keyof typeof PARTICIPATION] ?? r.participation}`}
            </div>
          </div>
        ))}
        {mine.length === 0 && <p className="text-sm text-clay">Nothing logged yet.</p>}
      </div>
      {care.role === "manager" && (
        <div className="flex flex-wrap gap-4 mt-3">
          <Link href="/dashboard/care?tab=log" className="text-sm underline">Edit or download entries</Link>
          <RemoveResident id={person.id} />
        </div>
      )}
    </div>
  );
}
