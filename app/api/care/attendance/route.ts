import { isEnterprise } from "@/lib/enterprise";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { audit, careContext, careRoute, no } from "@/lib/care";

export const dynamic = "force-dynamic";

// Manager only: record who attended a face-to-face course, and when.
const schema = z.object({
  courseId: z.string().min(1),
  memberIds: z.array(z.string().min(1)).min(1).max(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

async function POST_(req: Request) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  if (!(await isEnterprise())) return no("Not authorized", 403);
  const care = await careContext();
  if (care?.role !== "manager") return no("Only the manager can record training.", 403);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return no("Choose the course, the date and who attended.");
  const d = parsed.data;
  const attendedAt = new Date(`${d.date}T12:00:00.000Z`);
  if (Number.isNaN(attendedAt.getTime()) || attendedAt.getTime() > Date.now() + 86400000) return no("The date can't be in the future.");
  const course = await prisma.careCourse.findFirst({ where: { id: d.courseId, careHomeId: care.home.id, removedAt: null } });
  const members = await prisma.careMember.findMany({ where: { id: { in: d.memberIds }, careHomeId: care.home.id, status: "active" } });
  if (!course || !members.length) return no("Not found", 404);
  await prisma.careAttendance.createMany({ data: members.map((m) => ({ courseId: course.id, memberId: m.id, attendedAt })) });
  await audit(care, "added", `training attendance for ${members.length} staff`);
  return NextResponse.json({ ok: true });
}
export const POST = careRoute(POST_, "care attendance");
