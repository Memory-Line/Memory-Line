import { STAFF_TRAINING } from "@/lib/staffTraining";
import StaffTrainingPlayer from "@/app/staff-training/[slug]/StaffTrainingPlayer";

export const metadata = { title: "Staff sign-off demo (admin) | Activity Central" };

// Behind the admin gate in ../../layout.tsx. The same page staff see, but with no restrictions and nothing saved,
// so it can be shown to someone (skip, scrub, sign) without touching the report.
export default function StaffTrainingDemo() {
  return (
    <div className="max-w-[760px]">
      <div className="rounded-xl bg-[#f2e2b8] p-3 mb-4 text-sm font-semibold">
        Demo only: nothing is locked and nothing is saved. Staff see the locked version.
      </div>
      <h1 className="font-serif text-2xl sm:text-3xl mb-1">{STAFF_TRAINING.course}</h1>
      <p className="text-sm text-[#5a564b] mb-4">Watch both videos, one after the other, then sign.</p>
      <StaffTrainingPlayer slug={STAFF_TRAINING.slug} videos={STAFF_TRAINING.videos} demo />
    </div>
  );
}
