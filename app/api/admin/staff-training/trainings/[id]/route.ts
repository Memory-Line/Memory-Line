import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { withErrors } from "@/lib/apiHandler";
import { parseYouTubeId } from "@/lib/staffTraining";

export const dynamic = "force-dynamic";

// Admin only: save a topic's tab name, report title and video links. Each link is checked: it must be a real
// YouTube link, and (when YouTube answers) the video must allow embedding. A blank video title is filled in
// from YouTube.
const schema = z.object({
  tab: z.string().trim().min(1, "Give the tab a name").max(40),
  course: z.string().trim().min(1, "Give the training a title").max(120),
  videos: z.array(z.object({ title: z.string().trim().max(120), link: z.string().trim() })).max(10),
});

async function lookup(id: string): Promise<{ ok: boolean; title?: string }> {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=" + id)}`, { signal: AbortSignal.timeout(6000) });
    if (r.status === 401 || r.status === 403 || r.status === 404) return { ok: false };
    if (!r.ok) return { ok: true };
    const j = (await r.json()) as { title?: string };
    return { ok: true, title: j.title };
  } catch {
    return { ok: true }; // YouTube did not answer in time: accept the link as it is
  }
}

async function PUT_(req: Request, { params }: { params: { id: string } }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Please check the details" }, { status: 400 });
  const videos: { title: string; youtubeId: string }[] = [];
  for (const [i, v] of parsed.data.videos.entries()) {
    if (!v.link) continue;
    const id = parseYouTubeId(v.link);
    if (!id) return NextResponse.json({ error: `Video ${i + 1}: that doesn't look like a YouTube link.` }, { status: 400 });
    const info = await lookup(id);
    if (!info.ok) return NextResponse.json({ error: `Video ${i + 1}: YouTube says this video can't be shown on other websites (or it is private). Check its sharing settings.` }, { status: 400 });
    videos.push({ title: v.title || info.title || `Video ${i + 1}`, youtubeId: id });
  }
  await prisma.staffTraining.update({ where: { id: params.id }, data: { tab: parsed.data.tab, course: parsed.data.course, videos } });
  return NextResponse.json({ ok: true, videos });
}
export const PUT = withErrors(PUT_, "admin staff-training save");
