// Staff sign-off pages. Staff open one private page that has a tab for each kind of training. Today there is one
// tab, Fire Evac, with the evacuation chair and ski sheet videos: staff watch both in order (no skipping), then sign
// with their initials. Only the admin can see the report.
//
// To add another tab later, add one more entry to `sections` (a short id, the tab name, the title that goes in the
// report, and its YouTube video ids: the part after v= in the link).
export type StaffSection = { id: string; tab: string; course: string; videos: { title: string; youtubeId: string }[] };

export const STAFF_TRAINING: { slug: string; title: string; sections: StaffSection[] } = {
  // The private address staff are given: /staff-training/<slug>
  slug: "wsIyoEgRneny",
  title: "Staff training sign-off",
  sections: [
    {
      id: "fire-evac",
      tab: "Fire Evac",
      course: "Ski Sheets and Evac Chair Competency",
      videos: [
        { title: "Evacuation chair", youtubeId: "OS-ujoYac0A" },
        { title: "Ski sheets", youtubeId: "V9XxwUu9z28" },
      ],
    },
  ],
};

export function findSection(id: unknown): StaffSection | undefined {
  return STAFF_TRAINING.sections.find((s) => s.id === id);
}

export function isValidInitials(s: unknown): s is string {
  return typeof s === "string" && /^[A-Za-z]{2,4}$/.test(s);
}
