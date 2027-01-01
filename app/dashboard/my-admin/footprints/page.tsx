import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { careContext, careReady, londonDate, londonTime, open } from "@/lib/care";
import { requireEnterprise } from "@/lib/enterprise";
import { inDates } from "@/lib/training";

export const dynamic = "force-dynamic";
export const metadata = { title: "Footprints | Activity Central" };

const when = (d: Date) => `${londonDate(d)} ${londonTime(d)}`;
const took = (s: number | null) => (s == null ? "" : s < 60 ? `${s} sec` : `${Math.floor(s / 60)} min ${s % 60} sec`);

// The manager's trail of who recorded each activity, when, and every change made afterwards.
export default async function FootprintsPage({ searchParams }: { searchParams?: { staff?: string; from?: string; to?: string } }) {
  await requireEnterprise();
  const care = await careContext();
  if (care?.role !== "manager" || !careReady()) redirect("/dashboard");
  const [records, changes] = await Promise.all([
    prisma.activityRecord.findMany({ where: { careHomeId: care.home.id }, orderBy: { createdAt: "desc" }, take: 2000 }),
    prisma.careAudit.findMany({ where: { careHomeId: care.home.id, what: { startsWith: "activity record" }, action: { not: "added" } }, orderBy: { at: "desc" }, take: 2000 }),
  ]);
  const staff = searchParams?.staff ?? "", from = searchParams?.from ?? "", to = searchParams?.to ?? "";
  const names = Array.from(new Set(records.map((r) => open(r.staffName)))).sort();
  const rows = records.filter((r) => (!staff || open(r.staffName) === staff) && inDates(londonDate(r.createdAt), from, to));
  const deleted = changes.filter((c) => c.action === "deleted" && inDates(londonDate(c.at), from, to));
  const input = "block rounded-lg border border-line bg-white px-3 py-2";

  return (
    <div>
      <Link href="/dashboard/my-admin" className="text-sm underline">&larr; Admin</Link>
      <h1 className="font-serif text-2xl sm:text-3xl mt-2">Footprints</h1>
      <p className="text-sm text-inkSoft mb-3">Who recorded each activity, when, and every change made to it. Only the manager can see this.</p>
      <form key={`${staff}${from}${to}`} method="get" className="flex flex-wrap items-end gap-2 mb-3 text-sm">
        <label>Staff member<select name="staff" defaultValue={staff} className={input}><option value="">Everyone</option>{names.map((n) => <option key={n}>{n}</option>)}</select></label>
        <label>Recorded from<input type="date" name="from" defaultValue={from} className={input} /></label>
        <label>To<input type="date" name="to" defaultValue={to} className={input} /></label>
        <button className="rounded-lg border-2 border-[#111] bg-[#D6EBE3] px-4 py-2 font-semibold">Show</button>
        {(staff || from || to) && <Link href="/dashboard/my-admin/footprints" className="underline py-2">Show everything</Link>}
      </form>
      <div className="space-y-2">
        {rows.slice(0, 500).map((r) => {
          const edits = changes.filter((c) => c.recordId === r.id);
          return (
            <div key={r.id} className="rounded-xl border-2 border-[#111] bg-white p-3 text-sm">
              <div className="font-semibold">{r.activityName}</div>
              <div>{open(r.resident)}, room {open(r.room)} &middot; took place {when(r.occurredAt)}</div>
              <div className="mt-1"><b>Recorded by</b> {open(r.staffName)} on {when(r.createdAt)}</div>
              {r.durationSeconds != null && <div><b>Time to complete</b> {took(r.durationSeconds)}</div>}
              {edits.map((c) => (
                <div key={c.id} className="text-clay">
                  {c.action === "edited" ? "Edited" : c.action === "archived" ? "Archived" : "Restored"} by {open(c.actorName)} on {when(c.at)}
                  {c.what.includes(": ") && ` (${c.what.split(": ")[1]})`}
                </div>
              ))}
            </div>
          );
        })}
        {rows.length === 0 && <p className="text-sm text-inkSoft">Nothing to show.</p>}
      </div>
      {deleted.length > 0 && (
        <div className="mt-4 text-sm">
          <h2 className="font-serif text-xl mb-1">Deleted entries</h2>
          {deleted.map((c) => <div key={c.id} className="border-t border-line py-1">{when(c.at)}: {open(c.actorName)} deleted an activity record</div>)}
        </div>
      )}
    </div>
  );
}
