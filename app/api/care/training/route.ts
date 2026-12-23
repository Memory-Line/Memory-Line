import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { parseYouTubeId } from "@/lib/staffTraining";
import { audit, careContext, careRoute, no, sealBytes } from "@/lib/care";

export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
const MAX = 4 * 1024 * 1024; // the most one upload to the site can be

// Manager only: add a training video (YouTube link) or a file.
async function POST_(req: Request) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  const care = await careContext();
  if (care?.role !== "manager") return no("Not authorized", 403);
  const form = await req.formData().catch(() => null);
  const title = String(form?.get("title") ?? "").trim().slice(0, 120);
  const link = String(form?.get("link") ?? "").trim();
  const file = form?.get("file");
  if (!title) return no("Give the training a title.");

  let data: { youtubeId?: string; fileName?: string; fileType?: string; fileData?: Buffer };
  if (file instanceof File && file.size > 0) {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!TYPES[ext]) return no("Files can be PDF, Word, PowerPoint, PNG or JPG.");
    if (file.size > MAX) return no("That file is bigger than 4 MB. For video, paste a YouTube link instead.");
    data = { fileName: `training.${ext}`, fileType: TYPES[ext], fileData: sealBytes(Buffer.from(await file.arrayBuffer())) };
  } else {
    const id = parseYouTubeId(link);
    if (!id) return no("Paste a YouTube link, or choose a file.");
    data = { youtubeId: id };
  }
  const row = await prisma.careTraining.create({ data: { careHomeId: care.home.id, title, ...data } });
  await audit(care, "added", "training", row.id);
  return NextResponse.json({ ok: true });
}
export const POST = careRoute(POST_, "care training add");
