import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PARTICIPATION, audit, careContext, careRoute, londonDate, londonTime, no, open } from "@/lib/care";
import { toCsv, toPdf } from "@/lib/careExport";
import { inDates } from "@/lib/training";

export const dynamic = "force-dynamic";

// Manager only: download the activity log or the training record as CSV or PDF.
async function GET_(req: Request) {
  const care = await careContext();
  if (care?.role !== "manager") return no("Only the manager can download records.", 403);
  const q = new URL(req.url).searchParams;
  const type = q.get("type") === "training" ? "training" : "activity";
  const format = q.get("format") === "pdf" ? "pdf" : "csv";

  let head: string[], rows: string[][], widths: number[];
  if (type === "activity") {
    const records = await prisma.activityRecord.findMany({ where: { careHomeId: care.home.id }, orderBy: { occurredAt: "asc" } });
    const from = q.get("from") ?? "", to = q.get("to") ?? "";
    head = ["Date", "Time", "Activity", "Resident", "Room", "Took part", "Note", "Staff", "Archived"];
    widths = [56, 34, 140, 100, 40, 54, 214, 94, 50];
    rows = records.filter((r) => inDates(londonDate(r.occurredAt), from, to)).map((r) => [
      londonDate(r.occurredAt), londonTime(r.occurredAt), r.activityName, open(r.resident), open(r.room),
      PARTICIPATION[r.participation as keyof typeof PARTICIPATION] ?? r.participation, open(r.note), open(r.staffName), r.archivedAt ? "Yes" : "",
    ]);
  } else {
    const signed = await prisma.careSignoff.findMany({ where: { careHomeId: care.home.id }, orderBy: { signedAt: "asc" } });
    head = ["Staff", "Training", "Date", "Time"];
    widths = [220, 420, 80, 60];
    rows = signed.map((s) => [open(s.staffName), s.trainingTitle, londonDate(s.signedAt), londonTime(s.signedAt)]);
  }

  await audit(care, "downloaded", `${type} records (${format.toUpperCase()}, ${rows.length} rows)`);
  const title = `${care.home.name} - ${type === "activity" ? "Activity log" : "Training record"} - ${londonDate(new Date())}`;
  const body = format === "csv" ? toCsv([head, ...rows]) : Buffer.from(await toPdf(title, head, rows, widths));
  return new NextResponse(body, {
    headers: {
      "Content-Type": format === "csv" ? "text/csv; charset=utf-8" : "application/pdf",
      "Content-Disposition": `attachment; filename="${type === "activity" ? "activity-log" : "training-record"}.${format}"`,
      "Cache-Control": "no-store",
    },
  });
}
export const GET = careRoute(GET_, "care export");
