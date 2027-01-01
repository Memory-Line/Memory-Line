import { isEnterprise } from "@/lib/enterprise";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { careContext, careRoute, no } from "@/lib/care";

export const dynamic = "force-dynamic";

// Remembers that someone in the home has just finished an activity, so it can be logged later ("Import activity").
async function POST_(req: Request) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  if (!(await isEnterprise())) return no("Not authorized", 403);
  const care = await careContext();
  if (!care) return no("Not authorized", 403);
  const { templateId, seconds } = await req.json().catch(() => ({}));
  if (typeof templateId !== "string" || !(await prisma.template.findUnique({ where: { id: templateId }, select: { id: true } }))) return no("Not found", 404);
  const taken = Number.isInteger(seconds) && seconds > 0 && seconds <= 14400 ? (seconds as number) : null;
  await prisma.completion.upsert({
    where: { userId_templateId: { userId: care.userId, templateId } },
    create: { userId: care.userId, templateId, seconds: taken },
    update: { completedAt: new Date(), seconds: taken },
  });
  return NextResponse.json({ ok: true });
}
export const POST = careRoute(POST_, "care done");
