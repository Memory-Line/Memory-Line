import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { applyRetention, audit, careContext, careRoute, no, seal } from "@/lib/care";

export const dynamic = "force-dynamic";

// Any approved member of the home (or its manager) adds a record. Which staff member is logged in is taken
// from the sign-in, never from the request.
const schema = z.object({
  activityName: z.string().trim().min(1).max(150),
  occurredAt: z.string().datetime(),
  resident: z.string().trim().min(1).max(80),
  room: z.string().trim().min(1).max(20),
  participation: z.enum(["joined", "watched", "declined"]),
  note: z.string().trim().max(300).default(""),
});

async function POST_(req: Request) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  const care = await careContext();
  if (!care) return no("Please sign in with your own staff login.", 403);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return no("Fill in the resident's name, room number and how they took part.");
  const d = parsed.data;
  const row = await prisma.activityRecord.create({
    data: {
      careHomeId: care.home.id, activityName: d.activityName, occurredAt: new Date(d.occurredAt),
      resident: seal(d.resident), room: seal(d.room), participation: d.participation, note: seal(d.note),
      staffUserId: care.userId, staffName: seal(care.name),
    },
  });
  await audit(care, "added", "activity record", row.id);
  await applyRetention(care.home);
  return NextResponse.json({ ok: true });
}
export const POST = careRoute(POST_, "care record add");
