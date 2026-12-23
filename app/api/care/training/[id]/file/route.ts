import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { careContext, careRoute, no, openBytes } from "@/lib/care";

export const dynamic = "force-dynamic";

// A training file, for the manager and approved staff of the home that added it only.
async function GET_(_req: Request, { params }: { params: { id: string } }) {
  const care = await careContext();
  if (!care) return no("Not authorized", 403);
  const t = await prisma.careTraining.findFirst({ where: { id: params.id, careHomeId: care.home.id, removedAt: null } });
  if (!t?.fileData) return no("Not found", 404);
  return new NextResponse(openBytes(Buffer.from(t.fileData)), {
    headers: {
      "Content-Type": t.fileType!,
      "Content-Disposition": `attachment; filename="${t.fileName}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export const GET = careRoute(GET_, "care training file");
