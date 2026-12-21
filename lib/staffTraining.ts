// Staff sign-off for the evacuation chair and ski sheet videos. Staff open one private page, watch both
// videos in order (no skipping), then sign with their initials. Only the admin can see the report.
// Put the two YouTube video ids below (the part after v= in the link). Until both are set the page says so.
export const STAFF_TRAINING = {
  // The private address staff are given: /staff-training/<slug>
  slug: "wsIyoEgRneny",
  course: "Ski Sheets and Evac Chair Competency",
  videos: [
    { title: "Evacuation chair", youtubeId: "OS-ujoYac0A" },
    { title: "Ski sheets", youtubeId: "V9XxwUu9z28" },
  ],
};

export function isValidInitials(s: unknown): s is string {
  return typeof s === "string" && /^[A-Za-z]{2,4}$/.test(s);
}
