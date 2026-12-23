import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { careReady, londonDate } from "@/lib/care";
import { trainingMatrix } from "@/lib/careTraining";
import { sendEmail, trainingDueEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

// Run once a day (vercel.json). Emails each home's manager, once, about training that runs out within two months.
// Only the scheduler may call it: it must send the CRON_SECRET setting.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  const blocked = offLiveBlock(); if (blocked) return blocked;
  if (!careReady()) return NextResponse.json({ ok: false }, { status: 503 });
  let sent = 0;
  for (const home of await prisma.careHome.findMany()) {
    const { people, courses } = await trainingMatrix(home.id);
    const due = people.flatMap((p) =>
      p.cells
        .filter((c) => (c.status === "amber" || c.status === "red") && c.attendanceId && !c.remindedAt)
        .map((c) => ({ id: c.attendanceId!, line: `${p.name}: ${courses.find((x) => x.id === c.courseId)!.title}, ${c.status === "red" ? "ran out" : "runs out"} on ${londonDate(c.expires!)}` }))
    );
    if (!due.length) continue;
    const owner = await prisma.user.findUnique({ where: { id: home.ownerId }, select: { email: true } });
    if (!owner || !(await sendEmail(trainingDueEmail(owner.email, due.map((d) => d.line))))) continue;
    await prisma.careAttendance.updateMany({ where: { id: { in: due.map((d) => d.id) } }, data: { remindedAt: new Date() } });
    sent++;
  }
  return NextResponse.json({ ok: true, sent });
}
