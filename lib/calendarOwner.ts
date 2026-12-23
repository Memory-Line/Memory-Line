import { prisma } from "@/lib/prisma";

// Care home staff book events into their home's calendar (the manager's), so everyone sees the same one.
export async function calendarOwnerId(userId: string): Promise<string> {
  try {
    const m = await prisma.careMember.findUnique({ where: { userId }, select: { status: true, careHome: { select: { ownerId: true } } } });
    return m?.status === "active" ? m.careHome.ownerId : userId;
  } catch {
    return userId;
  }
}
