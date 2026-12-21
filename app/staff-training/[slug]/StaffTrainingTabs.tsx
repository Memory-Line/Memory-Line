"use client";

import { useState } from "react";
import StaffTrainingPlayer from "./StaffTrainingPlayer";
import type { StaffSection } from "@/lib/staffTraining";

// The tab bar and the open tab. The first tab is open when the page loads; each tab keeps its own
// progress only while it is open, so a half-watched video starts again if staff switch tabs.
export default function StaffTrainingTabs({ slug, sections, demo }: { slug: string; sections: StaffSection[]; demo?: boolean }) {
  const [active, setActive] = useState(sections[0].id);
  const section = sections.find((s) => s.id === active) ?? sections[0];
  const ready = section.videos.every((v) => v.youtubeId);
  return (
    <div>
      <div role="tablist" className="flex flex-wrap gap-2 mb-4">
        {sections.map((s) => (
          <button
            key={s.id} role="tab" aria-selected={s.id === section.id} onClick={() => setActive(s.id)}
            className={`rounded-full px-4 py-2 text-sm font-semibold border ${s.id === section.id ? "bg-[#c9e6dd] border-[#7bb08f]" : "bg-white border-[#dcd6c8]"}`}
          >
            {s.tab}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        <h2 className="font-serif text-xl sm:text-2xl">{section.course}</h2>
        <p className="text-sm text-[#5a564b] mt-1 mb-4">Watch the videos, one after the other, then sign. You can't skip ahead.</p>
        {ready ? (
          <StaffTrainingPlayer key={section.id} slug={slug} sectionId={section.id} videos={section.videos} demo={demo} />
        ) : (
          <div className="rounded-xl bg-white border border-[#dcd6c8] p-4">This training is not ready yet. Please check back soon.</div>
        )}
      </div>
    </div>
  );
}
