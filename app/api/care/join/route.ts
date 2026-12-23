import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { offLiveBlock } from "@/lib/env";
import { audit, careRoute, no, seal } from "@/lib/care";

export const dynamic = "force-dynamic";

// A member of staff joins with their home's code, their own email and a password. They can do nothing until
// the manager approves them. An email that already has an account must give that account's password.
const schema = z.object({
  code: z.string().trim().toUpperCase().length(10),
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(8).max(200),
});

async function POST_(req: Request) {
  const blocked = offLiveBlock(); if (blocked) return blocked;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return no("Check the join code, your name, email, and a password of at least 8 characters.");
  const { code, name, email, password } = parsed.data;
  const home = await prisma.careHome.findUnique({ where: { joinCode: code } });
  if (!home) return no("That join code isn't recognised. Ask your manager for the current one.");

  let user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    if (!(await bcrypt.compare(password, user.passwordHash))) return no("There is already an account with that email. Enter that account's password.");
    if (await prisma.careHome.findUnique({ where: { ownerId: user.id } })) return no("That account manages a care home, so it can't join as staff.");
  } else {
    // The staff member's name is kept only on the membership, encrypted, not on the account.
    user = await prisma.user.create({
      data: { email, passwordHash: await bcrypt.hash(password, 10), accountType: "staff", plan: "standard" },
    });
  }

  const before = await prisma.careMember.findUnique({ where: { userId: user.id } });
  if (before?.careHomeId === home.id && before.status === "active") return NextResponse.json({ ok: true, approved: true });
  if (before && before.careHomeId !== home.id && before.status !== "removed") return no("That account already belongs to another care home.");
  await prisma.careMember.upsert({
    where: { userId: user.id },
    create: { careHomeId: home.id, userId: user.id, name: seal(name) },
    update: { careHomeId: home.id, name: seal(name), status: "pending", approvedAt: null, removedAt: null },
  });
  await audit({ userId: user.id, name, home }, "added", "staff request to join");
  return NextResponse.json({ ok: true, approved: false });
}
export const POST = careRoute(POST_, "care join");
