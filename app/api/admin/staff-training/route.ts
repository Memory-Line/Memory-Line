import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { withErrors } from "@/lib/apiHandler";

export const dynamic = "force-dynamic";

function london(d: Date) {
  const date = d.toLocaleDateString("en-GB", { timeZone: "Europe/London" });
  const time = d.toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  return { date, time };
}

// Admin only: the sign-off report as a spreadsheet (CSV opens in Excel).
async function GET_(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  const training = new URL(req.url).searchParams.get("training");
  const rows = await prisma.staffSignoff.findMany({ where: training ? { trainingId: training } : {}, orderBy: { signedAt: "asc" } });
  const lines = ["Initials,Date,Time,Training", ...rows.map((r) => {
    const { date, time } = london(r.signedAt);
    return [r.initials, date, time, `"${r.course.replace(/"/g, '""')}"`].join(",");
  })];
  return new NextResponse("\uFEFF" + lines.join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="staff-signoffs.csv"' },
  });
}
export const GET = withErrors(GET_, "admin staff-training csv");
