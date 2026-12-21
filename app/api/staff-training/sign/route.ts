import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { withErrors } from "@/lib/apiHandler";
import { isValidInitials } from "@/lib/staffTraining";

export const dynamic = "force-dynamic";

// Public (staff have no accounts): records one sign-off. The page only offers the button after every video
// has played to the end; the slug in the body picks the topic and must match a real private link.
const schema = z.object({ slug: z.string(), initials: z.string() });

async function POST_(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !isValidInitials(parsed.data.initials)) {
    return NextResponse.json({ error: "Please enter your initials (2 to 4 letters)." }, { status: 400 });
  }
  const t = await prisma.staffTraining.findUnique({ where: { slug: parsed.data.slug } });
  if (!t) return NextResponse.json({ error: "This training could not be found." }, { status: 400 });
  const row = await prisma.staffSignoff.create({
    data: { trainingId: t.id, course: t.course, initials: parsed.data.initials.toUpperCase() },
  });
  return NextResponse.json({ ok: true, signedAt: row.signedAt });
}
export const POST = withErrors(POST_, "staff-training sign");
