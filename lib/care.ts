import { createCipheriv, createDecipheriv, randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getViewer, getSession } from "@/lib/viewer";

export const PARTICIPATION = { joined: "Joined in", watched: "Watched", declined: "Declined" } as const;

// ---- Encryption ----
function key(): Buffer | null {
  const k = Buffer.from(process.env.CARE_DATA_KEY ?? "", "base64");
  return k.length === 32 ? k : null;
}
export const careReady = () => key() !== null;

export function sealBytes(data: Buffer): Buffer {
  const k = key();
  if (!k) throw new Error("CARE_DATA_KEY is not set");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k, iv);
  const body = Buffer.concat([c.update(data), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]);
}
export function openBytes(data: Buffer): Buffer {
  const k = key();
  if (!k) throw new Error("CARE_DATA_KEY is not set");
  const d = createDecipheriv("aes-256-gcm", k, data.subarray(0, 12));
  d.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([d.update(data.subarray(28)), d.final()]);
}
export const seal = (s: string) => sealBytes(Buffer.from(s, "utf8")).toString("base64");
export const open = (s: string) => openBytes(Buffer.from(s, "base64")).toString("utf8");

// ---- Who is asking ----
export type Care = {
  userId: string;
  role: "manager" | "staff";
  name: string; // the person's name (decrypted)
  home: { id: string; ownerId: string; name: string; joinCode: string; retentionMonths: number; retentionAction: string };
};

// The signed-in person's care home and role, or null. The home always comes from the database, never from
// the request, so one home can never ask for another's records.
export async function careContext(): Promise<Care | null> {
  const userId = (await getSession())?.user?.id as string | undefined;
  if (!userId) return null;
  try {
    const owned = await prisma.careHome.findUnique({ where: { ownerId: userId } });
    if (owned) return { userId, role: "manager", name: careReady() ? open(owned.managerName) : "", home: owned };
    const m = await prisma.careMember.findUnique({ where: { userId }, include: { careHome: true } });
    if (!m || m.status !== "active") return null;
    return { userId, role: "staff", name: careReady() ? open(m.name) : "", home: m.careHome };
  } catch {
    return null;
  }
}

// Any paying account holder can set up a care home; staff accounts cannot.
export async function canSetUpCareHome() {
  const userId = (await getViewer()).userId;
  if (!userId) return false;
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { accountType: true, subscriptionStatus: true } });
  return !!u && u.accountType !== "staff" && ["active", "trialing", "free"].includes(u.subscriptionStatus);
}

// ---- Audit ----
export async function audit(care: { userId: string | null; name: string; home: { id: string } }, action: string, what: string, recordId?: string) {
  await prisma.careAudit.create({
    data: { careHomeId: care.home.id, actorUserId: care.userId, actorName: seal(care.name), action, what, recordId },
  });
}

// ---- Retention ----
// Applied whenever the home's records are opened or added to: records older than the set period are
// archived, or permanently deleted, as the manager chose.
export async function applyRetention(home: Care["home"]) {
  if (!home.retentionMonths) return;
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - home.retentionMonths);
  const where = { careHomeId: home.id, occurredAt: { lt: cutoff } };
  const done =
    home.retentionAction === "delete"
      ? await prisma.activityRecord.deleteMany({ where })
      : await prisma.activityRecord.updateMany({ where: { ...where, archivedAt: null }, data: { archivedAt: new Date() } });
  if (done.count) await audit({ userId: null, name: "Automatic (retention)", home }, home.retentionAction === "delete" ? "deleted" : "archived", `${done.count} old activity records`);
}

// ---- Route wrapper ----
export const no = (error: string, status = 400) => NextResponse.json({ error }, { status });

// Like withErrors, but logs only the kind of error: an error message can repeat what was typed in.
export function careRoute<A extends unknown[]>(fn: (...args: A) => Promise<Response>, where: string) {
  return async (...args: A): Promise<Response> => {
    try {
      if (!careReady()) return no("The activity log is not set up yet (the encryption key is missing).", 503);
      return await fn(...args);
    } catch (err) {
      const e = err as { name?: string; code?: string };
      console.error(JSON.stringify({ level: "error", where, name: e?.name ?? "Error", code: e?.code, at: new Date().toISOString() }));
      return no("Something went wrong on our side. Please try again in a moment.", 500);
    }
  };
}

export const newJoinCode = () => Array.from(randomBytes(10), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");

export const londonDate = (d: Date) => d.toLocaleDateString("en-GB", { timeZone: "Europe/London" });
export const londonTime = (d: Date) => d.toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });

// The home's residents, by room. Names are only ever unscrambled on the server. The first time, anyone already
// named in the log is added so their history is not lost.
export async function residentList(careHomeId: string) {
  if ((await prisma.careResident.count({ where: { careHomeId } })) === 0) {
    const old = await prisma.activityRecord.findMany({ where: { careHomeId, archivedAt: null }, select: { resident: true, room: true }, take: 1000 });
    const seen = new Map<string, { name: string; room: string }>();
    for (const r of old) {
      const name = open(r.resident), room = open(r.room);
      seen.set(`${name}|${room}`.toLowerCase(), { name, room });
    }
    if (seen.size) await prisma.careResident.createMany({ data: Array.from(seen.values()).map((r) => ({ careHomeId, name: seal(r.name), room: seal(r.room) })) });
  }
  const rows = await prisma.careResident.findMany({ where: { careHomeId, removedAt: null } });
  return rows
    .map((r) => ({ id: r.id, name: open(r.name), room: open(r.room) }))
    .sort((a, b) => a.room.localeCompare(b.room, "en", { numeric: true }) || a.name.localeCompare(b.name));
}
