import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { applyRetention, audit, careContext, careRoute, no } from "@/lib/care";

export const dynamic = "force-dynamic";

// Manager only: how long activity records are kept, and what happens to them after that.
const schema = z.object({ retentionMonths: z.number().int().min(0).max(240), retentionAction: z.enum(["archive", "delete"]) });

async function PUT_(req: Request) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  const care = await careContext();
  if (care?.role !== "manager") return no("Not authorized", 403);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return no("Choose how long to keep records.");
  const home = await prisma.careHome.update({ where: { id: care.home.id }, data: parsed.data });
  await audit(care, "edited", `retention: ${home.retentionMonths ? `${home.retentionAction} after ${home.retentionMonths} months` : "keep"}`);
  await applyRetention(home);
  return NextResponse.json({ ok: true });
}
export const PUT = careRoute(PUT_, "care settings");
