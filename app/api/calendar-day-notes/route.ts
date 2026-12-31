import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { getViewer } from "@/lib/viewer";
import { withErrors } from "@/lib/apiHandler";

export const dynamic = "force-dynamic";

// The day notepad on the calendar (a per-account feature): short notes on a date that can be ticked off.
// Everything is limited to the signed-in account's own notes, and they are never shown on shared calendars.
const calendar = z.enum(["activity", "professional"]);
const year = z.number().int().min(2000).max(2100);
const month = z.number().int().min(0).max(11);
const newNote = z.object({ calendar, year, month, day: z.number().int().min(1).max(31), text: z.string().trim().min(1).max(20000) });
const change = z.object({ id: z.string().min(1), done: z.boolean() });
const remove = z.object({ id: z.string().min(1) });
const no = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function account() {
  // The site owner has every feature, so "has" is true for them as well as for accounts it is switched on for.
  const id = (await getServerSession(authOptions))?.user?.id;
  return id && (await getViewer()).has("day-notes") ? id : null;
}

async function GET_(req: Request) {
  const userId = await account();
  if (!userId) return no("Not switched on for this account.", 403);
  const q = new URL(req.url).searchParams;
  const p = z.object({ calendar, year, month }).safeParse({ calendar: q.get("calendar"), year: Number(q.get("year")), month: Number(q.get("month")) });
  if (!p.success) return no("Invalid request");
  const notes = await prisma.calendarDayNote.findMany({ where: { userId, ...p.data }, orderBy: { createdAt: "asc" }, select: { id: true, day: true, text: true, done: true } });
  return NextResponse.json({ notes });
}

async function write<T>(req: Request, schema: z.ZodType<T>, run: (userId: string, data: T) => Promise<unknown>) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  const userId = await account();
  if (!userId) return no("Not switched on for this account.", 403);
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return no("Type a note first.");
  await run(userId, p.data);
  return NextResponse.json({ ok: true });
}

const POST_ = (req: Request) => write(req, newNote, (userId, d) => prisma.calendarDayNote.create({ data: { userId, calendar: d.calendar, year: d.year, month: d.month, day: d.day, text: d.text } }));
const PATCH_ = (req: Request) => write(req, change, (userId, d) => prisma.calendarDayNote.updateMany({ where: { id: d.id, userId }, data: { done: d.done } }));
const DELETE_ = (req: Request) => write(req, remove, (userId, d) => prisma.calendarDayNote.deleteMany({ where: { id: d.id, userId } }));

export const GET = withErrors(GET_, "api/calendar-day-notes:GET");
export const POST = withErrors(POST_, "api/calendar-day-notes:POST");
export const PATCH = withErrors(PATCH_, "api/calendar-day-notes:PATCH");
export const DELETE = withErrors(DELETE_, "api/calendar-day-notes:DELETE");
