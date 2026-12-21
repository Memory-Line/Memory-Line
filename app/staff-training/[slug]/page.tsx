import { notFound } from "next/navigation";
import { STAFF_TRAINING } from "@/lib/staffTraining";
import StaffTrainingTabs from "./StaffTrainingTabs";

export const metadata = { title: "Staff training sign-off", robots: { index: false, follow: false } };

export default function StaffTrainingPage({ params }: { params: { slug: string } }) {
  if (params.slug !== STAFF_TRAINING.slug) notFound();
  return (
    <main className="min-h-screen bg-[#eaf2f8] text-[#2e2b24]">
      <div className="max-w-[760px] mx-auto p-4 sm:p-6">
        <h1 className="font-serif text-2xl sm:text-3xl mb-4">{STAFF_TRAINING.title}</h1>
        <StaffTrainingTabs slug={STAFF_TRAINING.slug} sections={STAFF_TRAINING.sections} />
      </div>
    </main>
  );
}
