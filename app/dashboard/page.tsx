import Link from "next/link";
import { CalendarDays, ClipboardList, GraduationCap, Contact, MessagesSquare, Puzzle, Settings, Users } from "lucide-react";
import Box from "@/components/Box";
import { getSession, getViewer } from "@/lib/viewer";
import { prisma } from "@/lib/prisma";
import { getActiveSeason } from "@/lib/seasonDb";
import { OCCASION_LINKS_VISIBLE, isOccasionLive, occasionHref } from "@/lib/occasions";
import { careContext, londonDate } from "@/lib/care";
import { calendarOwnerId } from "@/lib/calendarOwner";
import { trainingMatrix } from "@/lib/careTraining";

export const dynamic = "force-dynamic";

function Figure({ href, label, value, colour }: { href: string; label: string; value: number; colour: string }) {
  return (
    <Link href={href} className="rounded-xl bg-white border-2 border-[#111] p-3" style={{ borderTop: `8px solid ${colour}` }}>
      <div className="text-xs sm:text-sm">{label}</div>
      <div className="font-serif text-3xl">{value}</div>
    </Link>
  );
}

export default async function DashboardHome({ searchParams }: { searchParams?: { billing?: string } }) {
  const session = await getSession();
  const userId = session!.user.id;
  const [viewer, account, active, care, calendarOwner] = await Promise.all([
    getViewer(),
    prisma.user.findUnique({ where: { id: userId }, select: { accountType: true } }),
    getActiveSeason(),
    careContext(),
    calendarOwnerId(userId),
  ]);
  const look = active?.season ?? null;
  const staff = account?.accountType === "staff";

  // Care homes are greeted by the home's full name ("Westcliff Lodge"), personal accounts by first name.
  const fullName = session!.user.name ?? session!.user.email ?? "there";
  const firstName = account?.accountType === "care-home" ? fullName : fullName.split(" ")[0];

  // The three figures along the top.
  const now = new Date();
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()];
  const [events, due, logged] = await Promise.all([
    prisma.calendarEvent.count({
      where: { userId: calendarOwner, calendar: "activity", OR: [{ year: { gt: y } }, { year: y, month: { gt: m } }, { year: y, month: m, day: { gte: d } }] },
    }),
    care ? trainingMatrix(care.home.id).then((t) => t.due).catch(() => 0) : 0,
    care
      ? prisma.activityRecord
          .findMany({ where: { careHomeId: care.home.id, archivedAt: null, occurredAt: { gte: new Date(Date.now() - 36 * 3600000) } }, select: { occurredAt: true } })
          .then((rows) => rows.filter((r) => londonDate(r.occurredAt) === londonDate(now)).length)
      : 0,
  ]);

  return (
    <div>
      {look ? (
        <div className="festive-banner rounded-2xl px-5 py-4 mt-3 flex items-center gap-4 text-white" style={{ background: look.palette.sage }}>
          <div className="min-w-0">
            <h1 className="font-serif text-2xl sm:text-3xl leading-tight">{look.greeting}, {firstName}</h1>
            <p className="text-sm mt-1 opacity-95">{look.sub}</p>
          </div>
          <div className="ml-auto hidden sm:flex gap-2 shrink-0" aria-hidden="true">
            {look.icons.slice(0, 3).map((icon, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} alt="" src={`/season/${icon}.svg`} style={{ height: 42, width: "auto" }} />
            ))}
          </div>
        </div>
      ) : (
        <>
          <h1 className="font-serif text-2xl sm:text-3xl">Welcome Back, {firstName}</h1>
          <p className="text-clay text-sm mt-0.5">Your library of engagement activities is ready to use</p>
        </>
      )}
      {look && (OCCASION_LINKS_VISIBLE || (look.occasion && isOccasionLive(look.occasion))) && (
        <Link
          href={look.occasion ? occasionHref(look.occasion) : "/dashboard/occasions"}
          className="festive-banner mt-3 flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold text-white"
          style={{ background: look.palette.topbar }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" src={`/season/${look.icons[1] ?? look.icons[0]}.svg`} style={{ height: 26, width: "auto" }} />
          <span>{look.label} activities are ready. Open the {look.label} activities &rsaquo;</span>
        </Link>
      )}

      {searchParams?.billing && (
        <p className="mt-4 rounded-lg px-3 py-2 text-sm bg-cardTint text-ink">
          {searchParams.billing === "none"
            ? "There's no paid subscription on this account to manage yet."
            : "We couldn't open the billing page just now. Please try again in a moment, or email support@activitycentral.co.uk and we'll sort it."}
        </p>
      )}

      <div className="grid grid-cols-3 gap-3 mt-4">
        <Figure href="/dashboard/training" label="Training due" value={due} colour="#8B6FB0" />
        <Figure href="/dashboard/residents" label="Activities logged today" value={logged} colour="#2F7A63" />
        <Figure href="/calendar" label="Events booked" value={events} colour="#A6822C" />
      </div>

      <div className="grid grid-cols-6 gap-3 mt-3">
        <Box big className="col-span-6 sm:col-span-3" href="/dashboard/activities" label="Activities" icon={Puzzle} color="#C97B5A" tint="#EFDCCB" />
        <Box big className="col-span-6 sm:col-span-3" href="/dashboard/residents" label="Residents" icon={Users} color="#2F7A63" tint="#D6EBE3" />
        <Box className={`col-span-6 ${staff ? "" : "sm:col-span-4"} sm:!min-h-[104px]`} href="/dashboard/training" label="Training" icon={GraduationCap} color="#8B6FB0" tint="#E5DEEF" />
        {!staff && <Box className="col-span-6 sm:col-span-2" href="/dashboard/care?tab=staff" label="Staff" icon={Contact} color="#3E7CAA" tint="#D7E4EF" />}
        <Box className={`col-span-3 ${staff ? "" : "sm:col-span-2"}`} href="/dashboard/communication" label="Communication" icon={MessagesSquare} color="#5A8A44" tint="#DCEAD5" />
        <Box className={`col-span-3 ${staff ? "" : "sm:col-span-2"}`} href="/calendar" label="Events / Calendar" icon={CalendarDays} color="#A6822C" tint="#F1E4C4" />
        {!staff && <Box className="col-span-6 sm:col-span-2" href="/dashboard/my-admin" label="Admin" icon={Settings} color="#B05F6C" tint="#F1DEDE" />}
      </div>
      {viewer.ownFeatures.includes("questionnaires") && (
        <Link href="/dashboard/questionnaires" className="mt-3 inline-flex items-center gap-2 text-sm underline">
          <ClipboardList size={15} /> Questionnaires
        </Link>
      )}
    </div>
  );
}
