import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { isEnterprise } from "@/lib/enterprise";
import { audit, careContext, careRoute, no, open, seal } from "@/lib/care";

export const dynamic = "force-dynamic";

// The manager can edit, archive, restore or permanently delete any of their home's records. With the Enterprise
// version on, staff can also correct the activity, time and notes of entries they recorded themselves.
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
  const manager = care?.role === "manager";
  if (!care || (!manager && !(await isEnterprise()))) return no("Only the manager can change records.", 403);
  const row = await prisma.activityRecord.findFirst({ where: { id: params.id, careHomeId: care.home.id } });
  if (!row) return no("Not found", 404);
  if (!manager && (row.staffUserId !== care.userId || row.archivedAt)) return no("You can only change entries you recorded.", 403);
  const body = await req.json().catch(() => null);
  const move = archive.safeParse(body);
  if (move.success) {
    if (!manager) return no("Only the manager can archive records.", 403);
    await prisma.activityRecord.update({ where: { id: row.id }, data: { archivedAt: move.data.archived ? new Date() : null } });
    await audit(care, move.data.archived ? "archived" : "restored", "activity record", row.id);
    return NextResponse.json({ ok: true });
  }
  // Staff never change who an entry is for.
  const change = details.safeParse(manager ? body : { ...(body as object), resident: open(row.resident), room: open(row.room), participation: undefined });
  if (!change.success) return no("Please check the details.");
  const d = change.data;
  const minute = (t: Date) => Math.floor(t.getTime() / 60000);
  const changed = [
    d.activityName !== row.activityName && "activity",
    minute(new Date(d.occurredAt)) !== minute(row.occurredAt) && "date and time",
    d.resident !== open(row.resident) && "resident",
    d.room !== open(row.room) && "room",
    d.note !== open(row.note) && "notes",
    d.participation && d.participation !== row.participation && "took part",
  ].filter(Boolean);
  if (!changed.length) return NextResponse.json({ ok: true });
  await prisma.activityRecord.update({ where: { id: row.id }, data: edited(d) });
  await audit(care, "edited", `activity record: ${changed.join(", ")}`, row.id);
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
