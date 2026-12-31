import { isEnterprise } from "@/lib/enterprise";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { audit, careContext, careRoute, no } from "@/lib/care";

export const dynamic = "force-dynamic";

// Manager only: add or remove a face-to-face course.
const schema = z.union([
  z.object({ title: z.string().trim().min(1).max(100), renewMonths: z.number().int().min(1).max(120) }),
  z.object({ removeId: z.string().min(1) }),
]);

async function POST_(req: Request) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  if (!(await isEnterprise())) return no("Not authorized", 403);
  const care = await careContext();
  if (care?.role !== "manager") return no("Only the manager can change courses.", 403);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return no("Enter the course name and how often it is renewed.");
  const d = parsed.data;
  if ("removeId" in d) {
    const done = await prisma.careCourse.updateMany({ where: { id: d.removeId, careHomeId: care.home.id }, data: { removedAt: new Date() } });
    if (!done.count) return no("Not found", 404);
    await audit(care, "deleted", "training course", d.removeId);
  } else {
    await prisma.careCourse.create({ data: { careHomeId: care.home.id, title: (d as { title: string }).title, renewMonths: (d as { renewMonths: number }).renewMonths } });
    await audit(care, "added", "training course");
  }
  return NextResponse.json({ ok: true });
}
export const POST = careRoute(POST_, "care course");
