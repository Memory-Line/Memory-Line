import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";

// Staff sign-off pages. Each topic (a tab on the admin page, for example Fire Evac) has its own videos and its own
// private staff link. Staff watch the videos in order (no skipping), then sign with their initials.
// The admin adds and edits topics at /dashboard/admin/staff-training.
export type StaffVideo = { title: string; youtubeId: string };

// The first topic, made automatically the first time the admin page is opened. Its link is the one already shared.
const FIRST = {
  slug: "wsIyoEgRneny",
  tab: "Fire Evac",
  course: "Ski Sheets and Evac Chair Competency",
  videos: [
    { title: "Evacuation chair", youtubeId: "OS-ujoYac0A" },
    { title: "Ski sheets", youtubeId: "V9XxwUu9z28" },
  ] as StaffVideo[],
};

export function isValidInitials(s: unknown): s is string {
  return typeof s === "string" && /^[A-Za-z]{2,4}$/.test(s);
}

export function newSlug() {
  return randomBytes(9).toString("base64url").replace(/[-_]/g, "x");
}

// Accepts a pasted YouTube link (watch, youtu.be, embed, shorts) or a bare 11-character video id.
export function parseYouTubeId(input: string): string | null {
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\./, "").replace(/^m\./, "");
    let id: string | null | undefined = null;
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (host.endsWith("youtube.com")) id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/)?.[1];
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function videosOf(json: unknown): StaffVideo[] {
  if (!Array.isArray(json)) return [];
  return json
    .map((v) => ({ title: String((v as StaffVideo)?.title ?? ""), youtubeId: String((v as StaffVideo)?.youtubeId ?? "") }))
    .filter((v) => v.youtubeId);
}

// Makes the first topic if there are none yet, and files the sign-offs already recorded under it.
export async function ensureTrainings() {
  if ((await prisma.staffTraining.count()) === 0) {
    const t = await prisma.staffTraining.create({ data: { slug: FIRST.slug, tab: FIRST.tab, course: FIRST.course, videos: FIRST.videos } });
    await prisma.staffSignoff.updateMany({ where: { trainingId: null }, data: { trainingId: t.id } });
  }
  return prisma.staffTraining.findMany({ orderBy: { createdAt: "asc" } });
}
