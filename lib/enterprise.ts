import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/viewer";

// The Enterprise version (new dashboard, residents, activity records, training matrix) is off for everyone
// until the site owner switches it on for their own account. A home's staff follow their manager's account.
export const ENTERPRISE = "enterprise";

export const isEnterprise = cache(async (): Promise<boolean> => {
  const userId = (await getSession())?.user?.id as string | undefined;
  if (!userId) return false;
  try {
    const m = await prisma.careMember.findUnique({ where: { userId }, select: { status: true, careHome: { select: { ownerId: true } } } });
    const owner = m?.status === "active" ? m.careHome.ownerId : userId;
    const u = await prisma.user.findUnique({ where: { id: owner }, select: { features: true } });
    return !!u?.features.includes(ENTERPRISE);
  } catch {
    return false;
  }
});

export async function requireEnterprise() {
  if (!(await isEnterprise())) redirect("/dashboard");
}

// Staff of a home with the Enterprise version on: kept out of the manager's own areas.
export async function isEnterpriseStaff(): Promise<boolean> {
  const userId = (await getSession())?.user?.id as string | undefined;
  if (!userId || !(await isEnterprise())) return false;
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { accountType: true } });
  return u?.accountType === "staff";
}
