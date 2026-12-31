import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { isEnterprise } from "@/lib/enterprise";
import { audit, careContext, careRoute, no, seal } from "@/lib/care";

export const dynamic = "force-dynamic";

// The manager changes the care home's name and their own, or removes the care home altogether.
const names = z.object({ name: z.string().trim().min(1).max(100), managerName: z.string().trim().min(1).max(80) });
const removal = z.object({ confirmName: z.string().trim() });

async function manager() {
  if (!(await isEnterprise())) return null;
  const care = await careContext();
  return care?.role === "manager" ? care : null;
}

async function PATCH_(req: Request) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  const care = await manager();
  if (!care) return no("Only the manager can change this.", 403);
  const parsed = names.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return no("Fill in both names.");
  await prisma.careHome.update({ where: { id: care.home.id }, data: { name: parsed.data.name, managerName: seal(parsed.data.managerName) } });
  await audit({ ...care, name: parsed.data.managerName }, "edited", "care home details");
  return NextResponse.json({ ok: true });
}

// Everything belonging to the home goes with it, so the home's name has to be typed to confirm.
async function DELETE_(req: Request) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  const care = await manager();
  if (!care) return no("Only the manager can remove the care home.", 403);
  const parsed = removal.safeParse(await req.json().catch(() => null));
  if (!parsed.success || parsed.data.confirmName !== care.home.name) return no("Type the care home's name exactly to remove it.");
  await prisma.careHome.delete({ where: { id: care.home.id } });
  return NextResponse.json({ ok: true });
}

export const PATCH = careRoute(PATCH_, "care home edit");
export const DELETE = careRoute(DELETE_, "care home remove");
