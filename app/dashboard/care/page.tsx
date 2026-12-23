import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import LogActivity from "@/components/LogActivity";
import { applyRetention, canSetUpCareHome, careContext, careReady, londonDate, londonTime, open } from "@/lib/care";
import { CareManager, CareSetup } from "./CareManager";

export const metadata = { title: "Care home | Activity Central" };
export const dynamic = "force-dynamic";

export default async function CarePage() {
  const care = await careContext();
  if (!care && !(await canSetUpCareHome())) redirect("/dashboard");
  if (!careReady()) return <div className="rounded-xl bg-card border border-line p-4">The activity log is not set up yet: the encryption key (CARE_DATA_KEY) is missing.</div>;
  if (!care) return <CareSetup />;

  if (care.role === "staff") {
    return (
      <div>
        <h1 className="font-serif text-3xl">{care.home.name}</h1>
        <p className="text-clay text-sm">Signed in as {care.name}. Sign out when you hand the tablet on.</p>
        <Link href="/dashboard/care/training" className="inline-block mt-4 rounded-lg bg-[#c9e6dd] px-4 py-3 font-semibold">My training</Link>
        <LogActivity activityName="" always />
      </div>
    );
  }

  await applyRetention(care.home);
  const where = { careHomeId: care.home.id };
  const [members, records, trainings, signoffs, log] = await Promise.all([
    prisma.careMember.findMany({ where: { ...where, status: { not: "removed" } }, include: { careHome: false }, orderBy: { joinedAt: "asc" } }),
    prisma.activityRecord.findMany({ where, orderBy: { occurredAt: "desc" }, take: 500 }),
    prisma.careTraining.findMany({ where: { ...where, removedAt: null }, select: { id: true, title: true, youtubeId: true }, orderBy: { createdAt: "asc" } }),
    prisma.careSignoff.findMany({ where, orderBy: { signedAt: "desc" }, take: 500 }),
    prisma.careAudit.findMany({ where, orderBy: { at: "desc" }, take: 100 }),
  ]);
  const emails = await prisma.user.findMany({ where: { id: { in: members.map((m) => m.userId) } }, select: { id: true, email: true } });
  const when = (d: Date) => `${londonDate(d)} ${londonTime(d)}`;

  return (
    <CareManager
      home={{ name: care.home.name, joinCode: care.home.joinCode, retentionMonths: care.home.retentionMonths, retentionAction: care.home.retentionAction }}
      members={members.map((m) => ({ id: m.id, name: open(m.name), email: emails.find((e) => e.id === m.userId)?.email ?? "", status: m.status }))}
      records={records.map((r) => ({
        id: r.id, activityName: r.activityName, occurredAt: r.occurredAt.toISOString(), when: when(r.occurredAt), resident: open(r.resident), room: open(r.room),
        participation: r.participation, note: open(r.note), staff: open(r.staffName), archived: !!r.archivedAt,
      }))}
      trainings={trainings}
      signoffs={signoffs.map((s) => ({ id: s.id, staff: open(s.staffName), training: s.trainingTitle, when: when(s.signedAt) }))}
      audit={log.map((a) => ({ id: a.id, who: open(a.actorName), action: a.action, what: a.what, when: when(a.at) }))}
    />
  );
}
