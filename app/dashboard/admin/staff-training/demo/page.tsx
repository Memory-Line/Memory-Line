import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { videosOf } from "@/lib/staffTraining";
import StaffTrainingPlayer from "@/app/staff-training/[slug]/StaffTrainingPlayer";

export const metadata = { title: "Staff sign-off demo (admin) | Activity Central" };
export const dynamic = "force-dynamic";

// Behind the admin gate in ../../layout.tsx. The same page staff see, but with no restrictions and nothing saved,
// so it can be shown to someone (skip, scrub, sign) without touching the report.
export default async function StaffTrainingDemo({ searchParams }: { searchParams: { t?: string } }) {
  const t = searchParams.t ? await prisma.staffTraining.findUnique({ where: { id: searchParams.t } }) : null;
  if (!t) notFound();
  const videos = videosOf(t.videos);
  return (
    <div className="max-w-[760px]">
      <div className="rounded-xl bg-[#f2e2b8] p-3 mb-4 text-sm font-semibold">
        Demo only: nothing is locked and nothing is saved. Staff see the locked version.
      </div>
      <h1 className="font-serif text-2xl sm:text-3xl mb-4">{t.course}</h1>
      {videos.length > 0 ? <StaffTrainingPlayer slug={t.slug} videos={videos} demo /> : <div className="rounded-xl bg-card border border-line p-4">No videos added to this tab yet.</div>}
    </div>
  );
}
