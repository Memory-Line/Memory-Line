import { prisma } from "@/lib/prisma";
import { STAFF_TRAINING } from "@/lib/staffTraining";
import StaffLink from "./StaffLink";
import RemoveRow from "./RemoveRow";

export const metadata = { title: "Staff sign-off report (admin) | Activity Central" };
export const dynamic = "force-dynamic";

// Behind the admin gate in ../layout.tsx.
export default async function StaffTrainingReport() {
  const rows = await prisma.staffSignoff.findMany({ orderBy: { signedAt: "desc" }, take: 1000 });
  const fmt = (d: Date) => ({
    date: d.toLocaleDateString("en-GB", { timeZone: "Europe/London" }),
    time: d.toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" }),
  });
  const ready = STAFF_TRAINING.sections.every((s) => s.videos.every((v) => v.youtubeId));
  return (
    <div className="max-w-2xl">
      <h1 className="font-serif text-2xl sm:text-3xl">Staff sign-off report</h1>
      <p className="text-clay text-sm mt-0.5">Who has watched the videos and signed ({STAFF_TRAINING.sections.map((s) => s.tab).join(", ")}), newest first.</p>
      <div className="rounded-xl bg-card border border-line p-3 mt-4 text-sm">
        <div className="font-semibold">Link for staff</div>
        <StaffLink path={`/staff-training/${STAFF_TRAINING.slug}`} />
        {!ready && <div className="mt-1 text-clay">Some video links are not set up yet, so the page will say so until they are.</div>}
      </div>
      <div className="flex items-center justify-between mt-4">
        <div className="text-sm">{rows.length} signed</div>
        <div className="flex gap-2">
          <a href="/dashboard/admin/staff-training/demo" target="_blank" rel="noreferrer" className="rounded-lg bg-[#f1d2be] px-3 py-2 text-sm font-semibold">Demo (no restrictions)</a>
          <a href="/api/admin/staff-training" className="rounded-lg bg-[#c9e6dd] px-3 py-2 text-sm font-semibold">Download spreadsheet</a>
        </div>
      </div>
      <div className="rounded-xl bg-card border border-line mt-2 overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-clay border-b border-line"><th className="p-2.5">Initials</th><th className="p-2.5">Training</th><th className="p-2.5">Date</th><th className="p-2.5">Time</th><th className="p-2.5"></th></tr></thead>
          <tbody>
            {rows.map((r) => { const f = fmt(r.signedAt); return (
              <tr key={r.id} className="border-b border-line last:border-0"><td className="p-2.5 font-semibold tracking-wider">{r.initials}</td><td className="p-2.5">{r.course}</td><td className="p-2.5">{f.date}</td><td className="p-2.5">{f.time}</td><td className="p-2.5 text-right"><RemoveRow id={r.id} initials={r.initials} /></td></tr>
            ); })}
            {rows.length === 0 && <tr><td className="p-3 text-clay" colSpan={5}>Nobody has signed yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
