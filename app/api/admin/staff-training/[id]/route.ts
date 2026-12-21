import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { withErrors } from "@/lib/apiHandler";

export const dynamic = "force-dynamic";

// Admin only: remove one sign-off row (for example a test entry or a mistake).
async function DELETE_(_req: Request, { params }: { params: { id: string } }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  await prisma.staffSignoff.deleteMany({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
export const DELETE = withErrors(DELETE_, "admin staff-training delete");
