import { NextResponse } from "next/server";

import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { requireAdmin } from "@/lib/admin";
import { ENTERPRISE } from "@/lib/enterprise";
import { withErrors } from "@/lib/apiHandler";

export const dynamic = "force-dynamic";

// Turns the Enterprise version on or off for the site owner's own account, and nobody else's.
async function POST_(req: Request) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  const session = await requireAdmin();
  const id = session?.user?.id;
  if (!id) return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  const p = z.object({ on: z.boolean() }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const user = await prisma.user.findUniqueOrThrow({ where: { id }, select: { features: true } });
  const rest = user.features.filter((f) => f !== ENTERPRISE);
  await prisma.user.update({ where: { id }, data: { features: p.data.on ? [...rest, ENTERPRISE] : rest } });
  return NextResponse.json({ ok: true });
}
export const POST = withErrors(POST_, "api/admin/enterprise:POST");
