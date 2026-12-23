import { prisma } from "@/lib/prisma";
import { ownerIsActive } from "@/lib/ownerAccess";

// Approved care home staff use the activity library through their manager's subscription, only while approved.
// Returns null for everyone else. Never throws: a test build may not have the tables yet.
export async function staffAccess(userId: string): Promise<{ plan: string } | null> {
  try {
    const m = await prisma.careMember.findUnique({ where: { userId }, select: { status: true, careHome: { select: { ownerId: true } } } });
    if (!m || m.status !== "active") return null;
    const owner = await prisma.user.findUnique({ where: { id: m.careHome.ownerId }, select: { plan: true, email: true, subscriptionStatus: true, name: true, accountType: true } });
    return owner && ownerIsActive(owner) ? { plan: owner.plan } : null;
  } catch {
    return null;
  }
}
