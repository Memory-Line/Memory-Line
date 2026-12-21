import { prisma } from "@/lib/prisma";
import { ensureTrainings, videosOf } from "@/lib/staffTraining";
import StaffTrainingAdmin from "./StaffTrainingAdmin";

export const metadata = { title: "Staff sign-offs (admin) | Activity Central" };
export const dynamic = "force-dynamic";

// Behind the admin gate in ../layout.tsx.
export default async function StaffTrainingPage() {
  const trainings = await ensureTrainings();
  const rows = await prisma.staffSignoff.findMany({ orderBy: { signedAt: "desc" }, take: 2000 });
  const fmt = (d: Date) => ({
    date: d.toLocaleDateString("en-GB", { timeZone: "Europe/London" }),
    time: d.toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" }),
  });
  return (
    <div className="max-w-2xl">
      <h1 className="font-serif text-2xl sm:text-3xl">Staff sign-offs</h1>
      <p className="text-clay text-sm mt-0.5">One tab for each topic. Tap a tab to open it: add the YouTube links, get the staff link, and see who has signed.</p>
      <StaffTrainingAdmin
        trainings={trainings.map((t) => ({ id: t.id, slug: t.slug, tab: t.tab, course: t.course, videos: videosOf(t.videos) }))}
        signoffs={rows.map((r) => ({ id: r.id, trainingId: r.trainingId, initials: r.initials, ...fmt(r.signedAt) }))}
      />
    </div>
  );
}
