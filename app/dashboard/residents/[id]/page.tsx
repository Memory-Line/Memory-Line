import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { applyRetention, londonDate, londonTime, open, residentList } from "@/lib/care";
import { careGate } from "@/lib/careGate";
import { recentlyDone } from "@/lib/careDone";
import { inDates } from "@/lib/training";
import { RemoveResident } from "../AddResident";
import ResidentLog from "../ResidentLog";
import RecordTable from "@/components/RecordTable";

export const dynamic = "force-dynamic";
export const metadata = { title: "Resident log | Activity Central" };

export default async function ResidentPage({ params, searchParams }: { params: { id: string }; searchParams?: { from?: string; to?: string; log?: string } }) {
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
  const from = searchParams?.from ?? "", to = searchParams?.to ?? "";
  const all = rows.filter((r) => r.residentId === person.id || (!r.residentId && open(r.resident) === person.name && open(r.room) === person.room));
  const showLog = !!(searchParams?.log || from || to);
  const mine = all.filter((e) => inDates(londonDate(e.occurredAt), from, to));

  return (
    <div>
      <Link href="/dashboard/residents" className="text-sm underline">&larr; All residents</Link>
      <div className="mt-2 rounded-xl border-2 border-[#111] bg-[#D6EBE3] p-4">
        <h1 className="font-serif text-2xl sm:text-3xl">{person.name}</h1>
        <div>Room {person.room}</div>
      </div>
      <ResidentLog residents={residents} done={done} residentId={person.id} />
      <Link href={showLog ? `/dashboard/residents/${person.id}` : `/dashboard/residents/${person.id}?log=1`} aria-expanded={showLog} className={`inline-block rounded-lg border-2 border-[#111] px-8 py-3 mb-3 text-base font-semibold ${showLog ? "bg-[#2F7A63] text-white" : "bg-white"}`}>Log</Link>
      {showLog && (
      <div className="rounded-xl bg-card border border-line p-4">
        <h2 className="font-serif text-xl mb-1">Activity log</h2>
        <form key={`${from}${to}`} method="get" className="flex flex-wrap items-end gap-2 mb-2 text-sm">
          <input type="hidden" name="log" value="1" />
          <label>From<input type="date" name="from" defaultValue={from} className="block rounded-lg border border-line bg-white px-3 py-2" /></label>
          <label>To<input type="date" name="to" defaultValue={to} className="block rounded-lg border border-line bg-white px-3 py-2" /></label>
          <button className="rounded-lg border-2 border-[#111] bg-[#D6EBE3] px-4 py-2 font-semibold">Show</button>
          {(from || to) && <Link href={`/dashboard/residents/${person.id}?log=1`} className="underline py-2">Show all dates</Link>}
        </form>
        {mine.length > 0 ? (
          <RecordTable one manager={care.role === "manager"} rows={mine.map((r) => ({
            id: r.id, activityName: r.activityName, occurredAt: r.occurredAt.toISOString(), when: `${londonDate(r.occurredAt)} ${londonTime(r.occurredAt)}`,
            resident: open(r.resident), room: open(r.room), participation: r.participation, note: open(r.note), staff: open(r.staffName),
            archived: false, mine: r.staffUserId === care.userId,
          }))} />
        ) : (
          <p className="text-sm text-clay">{from || to ? "Nothing logged between those dates." : "Nothing logged yet."}</p>
        )}
      </div>
      )}
      {care.role === "manager" && (
        <div className="flex flex-wrap gap-4 mt-3">
          <Link href="/dashboard/care?tab=log" className="text-sm underline">Edit or download entries</Link>
          <RemoveResident id={person.id} />
        </div>
      )}
    </div>
  );
}
