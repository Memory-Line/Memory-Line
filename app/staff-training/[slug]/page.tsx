import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { videosOf } from "@/lib/staffTraining";
import StaffTrainingPlayer from "./StaffTrainingPlayer";

export const metadata = { title: "Staff training sign-off", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function StaffTrainingPage({ params }: { params: { slug: string } }) {
  const t = await prisma.staffTraining.findUnique({ where: { slug: params.slug } });
  if (!t) notFound();
  const videos = videosOf(t.videos);
  return (
    <main className="min-h-screen bg-[#eaf2f8] text-[#2e2b24]">
      <div className="max-w-[760px] mx-auto p-4 sm:p-6">
        <h1 className="font-serif text-2xl sm:text-3xl">{t.course}</h1>
        <p className="text-sm text-[#5a564b] mt-1 mb-4">Watch the videos, one after the other, then sign. You can't skip ahead.</p>
        {videos.length > 0 ? (
          <StaffTrainingPlayer slug={t.slug} videos={videos} />
        ) : (
          <div className="rounded-xl bg-white border border-[#dcd6c8] p-4">This training is not ready yet. Please check back soon.</div>
        )}
      </div>
    </main>
  );
}
