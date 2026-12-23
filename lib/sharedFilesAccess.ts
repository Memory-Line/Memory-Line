import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/viewer";

// Shared files belongs to the account holder (the admin of a home), on any plan. Care home staff can't use it.
export const SHARED_FILES_PREMIUM_MESSAGE = "Shared files is only for the account admin.";

export async function canShareFiles() {
  const { userId } = await getViewer();
  if (!userId) return false;
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { accountType: true } });
  return u?.accountType !== "staff";
}
