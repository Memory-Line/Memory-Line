import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { careContext, careReady, londonDate, londonTime } from "@/lib/care";
import TrainingList from "./TrainingList";

export const metadata = { title: "My training | Activity Central" };
export const dynamic = "force-dynamic";

export default async function CareTrainingPage() {
  const care = await careContext();
  if (!care || !careReady()) redirect("/dashboard/care");
  const [trainings, mine] = await Promise.all([
    prisma.careTraining.findMany({ where: { careHomeId: care.home.id, removedAt: null }, select: { id: true, title: true, youtubeId: true }, orderBy: { createdAt: "asc" } }),
    prisma.careSignoff.findMany({ where: { careHomeId: care.home.id, userId: care.userId } }),
  ]);
  return (
    <div className="max-w-[760px]">
      <h1 className="font-serif text-3xl">My training</h1>
      <p className="text-clay text-sm mb-4">Signed in as {care.name}.</p>
      <TrainingList items={trainings.map((t) => {
        const s = mine.find((x) => x.trainingId === t.id);
        return { id: t.id, title: t.title, youtubeId: t.youtubeId, signed: s ? `${londonDate(s.signedAt)} ${londonTime(s.signedAt)}` : null };
      })} />
    </div>
  );
}
