import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { audit, careContext, careRoute, no, seal } from "@/lib/care";

export const dynamic = "force-dynamic";

// The signed-in member of staff signs off a training. Their name comes from their sign-in.
async function POST_(_req: Request, { params }: { params: { id: string } }) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  const care = await careContext();
  if (!care) return no("Please sign in with your own staff login.", 403);
  const t = await prisma.careTraining.findFirst({ where: { id: params.id, careHomeId: care.home.id, removedAt: null }, select: { id: true, title: true } });
  if (!t) return no("Not found", 404);
  if (await prisma.careSignoff.findUnique({ where: { trainingId_userId: { trainingId: t.id, userId: care.userId } } })) return NextResponse.json({ ok: true });
  await prisma.careSignoff.create({
    data: { careHomeId: care.home.id, trainingId: t.id, trainingTitle: t.title, userId: care.userId, staffName: seal(care.name) },
  });
  await audit(care, "added", "training sign-off", t.id);
  return NextResponse.json({ ok: true });
}
export const POST = careRoute(POST_, "care training sign");
