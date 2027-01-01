import { prisma } from "@/lib/prisma";
import { categoryLabel } from "@/lib/data";
import { displayTitle } from "@/lib/titles";

// Activities anyone in the home finished in the last 30 days, newest first, for "Import activity".
export async function recentlyDone(careHomeId: string, ownerId: string) {
  const members = await prisma.careMember.findMany({ where: { careHomeId, status: "active" }, select: { userId: true } });
  const rows = await prisma.completion.findMany({
    where: { userId: { in: [ownerId, ...members.map((m) => m.userId)] }, completedAt: { gte: new Date(Date.now() - 30 * 86400000) } },
    include: { template: true },
    orderBy: { completedAt: "desc" },
    take: 100,
  });
  const seen = new Set<string>();
  return rows
    .filter((r) => !seen.has(r.templateId) && !!seen.add(r.templateId))
    .map((r) => ({ templateId: r.templateId, name: `${categoryLabel(r.template.category)}: ${displayTitle(r.template)}`, at: r.completedAt.toISOString(), seconds: r.seconds }));
}
