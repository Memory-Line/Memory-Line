import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { getSession } from "@/lib/viewer";
import { audit, canSetUpCareHome, careContext, careRoute, newJoinCode, no, seal } from "@/lib/care";

export const dynamic = "force-dynamic";

// The manager creates their care home. Their own account becomes its manager.
const schema = z.object({ name: z.string().trim().min(1).max(100), managerName: z.string().trim().min(1).max(80) });

async function POST_(req: Request) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  const userId = (await getSession())?.user?.id as string | undefined;
  if (!userId || !(await canSetUpCareHome())) return no("Not authorized", 403);
  if ((await careContext()) || (await prisma.careMember.findUnique({ where: { userId } }))) return no("This account already belongs to a care home.");
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return no("Enter the care home's name and your name.");
  const home = await prisma.careHome.create({
    data: { ownerId: userId, name: parsed.data.name, managerName: seal(parsed.data.managerName), joinCode: newJoinCode() },
  });
  await audit({ userId, name: parsed.data.managerName, home }, "added", "care home");
  return NextResponse.json({ ok: true });
}
export const POST = careRoute(POST_, "care setup");
