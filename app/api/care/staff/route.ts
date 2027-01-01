import { NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { sendEmail, siteUrl, staffInviteEmail } from "@/lib/email";
import { isEnterprise } from "@/lib/enterprise";
import { audit, careContext, careRoute, no, seal } from "@/lib/care";

export const dynamic = "force-dynamic";

// Manager only: make an account for a member of staff, or send their password link again. The staff member
// chooses their own password from the emailed link; the manager never sees or sets it.
const add = z.object({ name: z.string().trim().min(1).max(80), email: z.string().trim().toLowerCase().email().max(200) });
const resend = z.object({ resendId: z.string().min(1) });
const DAYS = 7;

async function sendLink(user: { id: string; email: string }, name: string, homeName: string) {
  const secret = randomBytes(32).toString("hex"); // only its hash is kept
  await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
  await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash: createHash("sha256").update(secret).digest("hex"), expiresAt: new Date(Date.now() + DAYS * 86400000) },
  });
  return sendEmail(staffInviteEmail(user.email, name, homeName, `${siteUrl()}/reset-password?token=${secret}&new=1`, DAYS));
}

async function POST_(req: Request) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  if (!(await isEnterprise())) return no("Not authorized", 403);
  const care = await careContext();
  if (care?.role !== "manager") return no("Only the manager can add staff.", 403);
  const body = await req.json().catch(() => null);

  const again = resend.safeParse(body);
  if (again.success) {
    const member = await prisma.careMember.findFirst({ where: { id: again.data.resendId, careHomeId: care.home.id, status: "active" } });
    const user = member && (await prisma.user.findUnique({ where: { id: member.userId }, select: { id: true, email: true } }));
    if (!user) return no("Not found", 404);
    if (await prisma.passwordResetToken.findFirst({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 60_000) } } }))
      return no("A link was sent less than a minute ago. Please wait a moment.", 429);
    return NextResponse.json({ ok: true, sent: await sendLink(user, "", care.home.name) });
  }

  const parsed = add.safeParse(body);
  if (!parsed.success) return no("Enter their name and a correct email address.");
  const { name, email } = parsed.data;
  let user = await prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { id: true, email: true, accountType: true } });
  // An existing customer or another home's account is never taken over.
  if (user && user.accountType !== "staff") return no("That email already has its own Activity Central account. Use a different email.");
  const before = user ? await prisma.careMember.findUnique({ where: { userId: user.id } }) : null;
  if (before && before.careHomeId !== care.home.id && before.status !== "removed") return no("That email already belongs to another care home.");
  if (before?.careHomeId === care.home.id && before.status === "active") return no("They are already on your staff list.");
  if (!user) {
    user = await prisma.user.create({
      data: { email, passwordHash: await bcrypt.hash(randomBytes(32).toString("hex"), 10), accountType: "staff", plan: "standard" },
      select: { id: true, email: true, accountType: true },
    });
  }
  const now = new Date();
  const member = await prisma.careMember.upsert({
    where: { userId: user.id },
    create: { careHomeId: care.home.id, userId: user.id, name: seal(name), status: "active", approvedAt: now },
    update: { careHomeId: care.home.id, name: seal(name), status: "active", approvedAt: now, removedAt: null },
  });
  await audit(care, "added", "staff account", member.id);
  return NextResponse.json({ ok: true, sent: await sendLink(user, name, care.home.name) });
}
export const POST = careRoute(POST_, "care staff");
