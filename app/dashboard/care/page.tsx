import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { applyRetention, canSetUpCareHome, careContext, careReady, londonDate, londonTime, open, residentList } from "@/lib/care";
import { recentlyDone } from "@/lib/careDone";
import { CareManager, CareSetup } from "./CareManager";
import ClassicCare from "./ClassicCare";
import { isEnterprise } from "@/lib/enterprise";

export const metadata = { title: "Care home | Activity Central" };
export const dynamic = "force-dynamic";

export default async function CarePage({ searchParams }: { searchParams?: { tab?: string } }) {
  if (!(await isEnterprise())) return <ClassicCare />;
  const care = await careContext();
  if (!care && !(await canSetUpCareHome())) redirect("/dashboard");
  if (!careReady()) return <div className="rounded-xl bg-card border border-line p-4">The activity log is not set up yet: the encryption key (CARE_DATA_KEY) is missing.</div>;
  if (!care) return <CareSetup />;

  await applyRetention(care.home);
  const where = { careHomeId: care.home.id };
  // Everyone approved in the home can read the log. Staff, settings and history are the manager's alone,
  // and archived records are too: none of that is even sent to a staff member's screen.
  const manager = care.role === "manager";
  const [members, records, log, residents] = await Promise.all([
    manager ? prisma.careMember.findMany({ where: { ...where, status: { not: "removed" } }, orderBy: { joinedAt: "asc" } }) : [],
    prisma.activityRecord.findMany({ where: { ...where, ...(manager ? {} : { archivedAt: null }) }, orderBy: { occurredAt: "desc" }, take: 2000 }),
    manager ? prisma.careAudit.findMany({ where, orderBy: { at: "desc" }, take: 100 }) : [],
    residentList(care.home.id),
  ]);
  const emails = await prisma.user.findMany({ where: { id: { in: members.map((m) => m.userId) } }, select: { id: true, email: true } });
  const when = (d: Date) => `${londonDate(d)} ${londonTime(d)}`;

  return (
    <CareManager
      key={searchParams?.tab ?? ""}
      manager={manager}
      initialTab={searchParams?.tab === "log" || (manager && searchParams?.tab === "staff") ? searchParams!.tab! : ""}
      done={await recentlyDone(care.home.id, care.home.ownerId)}
      signedInAs={care.name}
      residents={residents}
      home={{ name: care.home.name, joinCode: "", retentionMonths: care.home.retentionMonths, retentionAction: care.home.retentionAction }}
      members={members.map((m) => ({ id: m.id, name: open(m.name), email: emails.find((e) => e.id === m.userId)?.email ?? "", status: m.status }))}
      records={records.map((r) => ({
        id: r.id, activityName: r.activityName, occurredAt: r.occurredAt.toISOString(), when: when(r.occurredAt), resident: open(r.resident), room: open(r.room),
        participation: r.participation, note: open(r.note), staff: open(r.staffName), archived: !!r.archivedAt, mine: r.staffUserId === care.userId,
      }))}
      audit={log.map((a) => ({ id: a.id, who: open(a.actorName), action: a.action, what: a.what, when: when(a.at) }))}
    />
  );
}
