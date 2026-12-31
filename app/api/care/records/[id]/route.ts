import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { audit, careContext, careRoute, no, seal } from "@/lib/care";

export const dynamic = "force-dynamic";

// Manager only: edit, archive, restore or permanently delete one of their own home's records.
const archive = z.object({ archived: z.boolean() });
const details = z.object({
    activityName: z.string().trim().min(1).max(150),
    occurredAt: z.string().datetime(),
    resident: z.string().trim().min(1).max(80),
    room: z.string().trim().min(1).max(20),
  participation: z.enum(["joined", "watched", "declined"]).optional(),
  note: z.string().trim().max(300),
});

function edited(d: z.infer<typeof details>) {
  return {
    activityName: d.activityName!, occurredAt: new Date(d.occurredAt!), resident: seal(d.resident!), room: seal(d.room!),
    note: seal(d.note!),
    ...(d.participation ? { participation: d.participation } : {}),
  };
}

type Ctx = { params: { id: string } };

async function PATCH_(req: Request, { params }: Ctx) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  const care = await careContext();
  if (care?.role !== "manager") return no("Only the manager can change records.", 403);
  const body = await req.json().catch(() => null);
  const move = archive.safeParse(body);
  const change = details.safeParse(body);
  if (!move.success && !change.success) return no("Please check the details.");
  const done = await prisma.activityRecord.updateMany({
    where: { id: params.id, careHomeId: care.home.id },
    data: move.success ? { archivedAt: move.data.archived ? new Date() : null } : edited(change.data!),
  });
  if (!done.count) return no("Not found", 404);
  await audit(care, move.success ? (move.data.archived ? "archived" : "restored") : "edited", "activity record", params.id);
  return NextResponse.json({ ok: true });
}

async function DELETE_(_req: Request, { params }: Ctx) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  const care = await careContext();
  if (care?.role !== "manager") return no("Only the manager can delete records.", 403);
  const done = await prisma.activityRecord.deleteMany({ where: { id: params.id, careHomeId: care.home.id } });
  if (!done.count) return no("Not found", 404);
  await audit(care, "deleted", "activity record", params.id);
  return NextResponse.json({ ok: true });
}
export const PATCH = careRoute(PATCH_, "care record edit");
export const DELETE = careRoute(DELETE_, "care record delete");
