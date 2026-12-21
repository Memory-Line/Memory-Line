import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { withErrors } from "@/lib/apiHandler";
import { newSlug } from "@/lib/staffTraining";

export const dynamic = "force-dynamic";

// Admin only: add a new topic (a new tab) with its own private staff link. Its videos are added afterwards.
const schema = z.object({ tab: z.string().trim().min(1, "Give the tab a name").max(40) });

async function POST_(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Give the tab a name" }, { status: 400 });
  const t = await prisma.staffTraining.create({ data: { slug: newSlug(), tab: parsed.data.tab, course: parsed.data.tab, videos: [] } });
  return NextResponse.json({ ok: true, id: t.id });
}
export const POST = withErrors(POST_, "admin staff-training add tab");
