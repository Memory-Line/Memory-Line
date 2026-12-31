import { prisma } from "@/lib/prisma";

// Care home staff book events into their home's calendar (the manager's), so everyone sees the same one.
export async function calendarOwnerId(userId: string): Promise<string> {
  try {
    const m = await prisma.careMember.findUnique({ where: { userId }, select: { status: true, careHome: { select: { ownerId: true } } } });
    if (m?.status !== "active") return userId;
    const owner = await prisma.user.findUnique({ where: { id: m.careHome.ownerId }, select: { features: true } });
    return owner?.features.includes("enterprise") ? m.careHome.ownerId : userId;
  } catch {
    return userId;
  }
}
