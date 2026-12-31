import { isEnterprise } from "@/lib/enterprise";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { audit, careContext, careRoute, no, seal } from "@/lib/care";

export const dynamic = "force-dynamic";

// Manager only: add a resident, or take one off the list (their log entries are kept).
const schema = z.union([
  z.object({ name: z.string().trim().min(1).max(80), room: z.string().trim().min(1).max(20) }),
  z.object({ removeId: z.string().min(1) }),
]);

async function POST_(req: Request) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  if (!(await isEnterprise())) return no("Not authorized", 403);
  const care = await careContext();
  if (care?.role !== "manager") return no("Only the manager can change the resident list.", 403);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return no("Enter the resident's name and room number.");
  const d = parsed.data;
  if ("removeId" in d) {
    const done = await prisma.careResident.updateMany({ where: { id: d.removeId, careHomeId: care.home.id }, data: { removedAt: new Date() } });
    if (!done.count) return no("Not found", 404);
    await audit(care, "deleted", "resident from the list", d.removeId);
  } else {
    const row = await prisma.careResident.create({ data: { careHomeId: care.home.id, name: seal((d as { name: string }).name), room: seal((d as { room: string }).room) } });
    await audit(care, "added", "resident", row.id);
  }
  return NextResponse.json({ ok: true });
}
export const POST = careRoute(POST_, "care resident");
