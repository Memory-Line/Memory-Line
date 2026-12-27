import CalendarView from "@/components/CalendarView";
import UpgradePrompt from "@/components/UpgradePrompt";
import { getViewer } from "@/lib/viewer";
import { getHomeName } from "@/lib/homeName";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const viewer = await getViewer();
  if (!viewer.isPremium) {
    return (
      <div>
        <h1 className="font-serif text-[26px] mb-4">Holidays &amp; Celebrations</h1>
        <UpgradePrompt message="The Holidays & Celebrations calendar is part of the Premium plan." />
      </div>
    );
  }
  const user = await prisma.user.findUnique({ where: { id: viewer.userId ?? "" }, select: { calendarBlank: true } });
  return <CalendarView variant="activity" dayNotes={viewer.ownFeatures.includes("day-notes")} startBlank={user?.calendarBlank ?? false} homeName={await getHomeName(viewer.userId)} dementiaFriendly={viewer.dementiaFriendly} showOccasionLinks={viewer.isAdmin} />;
}
