import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { isEnterprise } from "@/lib/enterprise";
import { applyRetention, audit, careContext, careRoute, no, seal } from "@/lib/care";

export const dynamic = "force-dynamic";

const classic = z.object({
  activityName: z.string().trim().min(1).max(150),
  occurredAt: z.string().datetime(),
  resident: z.string().trim().min(1).max(80),
  room: z.string().trim().min(1).max(20),
  participation: z.enum(["joined", "watched", "declined"]),
  note: z.string().trim().max(300).default(""),
});

// Any approved member of the home (or its manager) adds a record. Which staff member is logged in is taken
// from the sign-in, never from the request.
const schema = z.object({
  activityName: z.string().trim().min(1).max(150),
  occurredAt: z.string().datetime(),
  residentIds: z.array(z.string().min(1)).min(1).max(150),
  note: z.string().trim().max(300).default(""),
  durationSeconds: z.number().int().min(1).max(14400).nullish().catch(null),
});

async function POST_(req: Request) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  const care = await careContext();
  if (!care) return no("Please sign in with your own staff login.", 403);
  const body = await req.json().catch(() => null);
  if (!(await isEnterprise())) {
    const old = classic.safeParse(body);
    if (!old.success) return no("Fill in the resident's name, room number and how they took part.");
    const c = old.data;
    const row = await prisma.activityRecord.create({
      data: {
        careHomeId: care.home.id, activityName: c.activityName, occurredAt: new Date(c.occurredAt),
        resident: seal(c.resident), room: seal(c.room), participation: c.participation, note: seal(c.note),
        staffUserId: care.userId, staffName: seal(care.name),
      },
    });
    await audit(care, "added", "activity record", row.id);
    await applyRetention(care.home);
    return NextResponse.json({ ok: true });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return no("Choose who took part and check the activity and time.");
  const d = parsed.data;
  // Only this home's own residents, whatever ids are sent.
  const people = await prisma.careResident.findMany({ where: { id: { in: d.residentIds }, careHomeId: care.home.id, removedAt: null } });
  if (people.length !== new Set(d.residentIds).size) return no("Choose who took part.");
  await prisma.$transaction(
    people.map((p) =>
      prisma.activityRecord.create({
        data: {
          careHomeId: care.home.id, activityName: d.activityName, occurredAt: new Date(d.occurredAt),
          resident: p.name, room: p.room, residentId: p.id, participation: "", note: seal(d.note), durationSeconds: d.durationSeconds ?? null,
          staffUserId: care.userId, staffName: seal(care.name),
        },
      })
    )
  );
  await audit(care, "added", people.length === 1 ? "activity record" : `${people.length} activity records`);
  await applyRetention(care.home);
  return NextResponse.json({ ok: true, saved: people.length });
}
export const POST = careRoute(POST_, "care record add");
