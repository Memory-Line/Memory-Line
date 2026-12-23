import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { audit, careContext, careRoute, newJoinCode, no } from "@/lib/care";

export const dynamic = "force-dynamic";

// Manager only: approve or remove a member of staff, or make a new join code (the old one stops working).
const schema = z.object({ action: z.enum(["approve", "remove", "new-code"]), id: z.string().optional() });

async function POST_(req: Request) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  const care = await careContext();
  if (care?.role !== "manager") return no("Not authorized", 403);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return no("Please try again.");
  const { action, id } = parsed.data;
  if (action === "new-code") {
    await prisma.careHome.update({ where: { id: care.home.id }, data: { joinCode: newJoinCode() } });
    await audit(care, "edited", "join code");
    return NextResponse.json({ ok: true });
  }
  const done = await prisma.careMember.updateMany({
    where: { id: id ?? "", careHomeId: care.home.id },
    data: action === "approve" ? { status: "active", approvedAt: new Date(), removedAt: null } : { status: "removed", removedAt: new Date() },
  });
  if (!done.count) return no("Not found", 404);
  await audit(care, action === "approve" ? "edited" : "deleted", action === "approve" ? "staff member approved" : "staff member removed", id);
  return NextResponse.json({ ok: true });
}
export const POST = careRoute(POST_, "care members");
