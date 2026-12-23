import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { audit, careContext, careRoute, no } from "@/lib/care";

export const dynamic = "force-dynamic";

// Manager only: take a training off the staff list. Who has already signed it stays on record.
async function DELETE_(_req: Request, { params }: { params: { id: string } }) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  const care = await careContext();
  if (care?.role !== "manager") return no("Not authorized", 403);
  const done = await prisma.careTraining.updateMany({
    where: { id: params.id, careHomeId: care.home.id, removedAt: null },
    data: { removedAt: new Date(), fileData: null },
  });
  if (!done.count) return no("Not found", 404);
  await audit(care, "deleted", "training", params.id);
  return NextResponse.json({ ok: true });
}
export const DELETE = careRoute(DELETE_, "care training remove");
