// Extra features the admin can switch on for individual accounts (from the
// Accounts section of the admin page). Everything else on the site is the
// same for every account. Stored as User.features. Kept apart from
// lib/features.ts (which reads the database) so pages in the browser can
// list them too.
export const FEATURES = [
  {
    key: "professional-calendar",
    label: "Professional calendar",
    description: "A blank calendar for the home's own events",
  },
  {
    key: "completion-tracking",
    label: "Completion tracking",
    description: "A Completed button on every activity, with progress for each category",
  },
  {
    key: "care-log",
    label: "Care home activity log",
    description: "Staff logins, activity records and staff training for a care home",
  },
  {
    key: "questionnaires",
    label: "Questionnaires",
    description: "Online questionnaires with a link and QR code; answers are emailed to the home",
  },
  {
    key: "day-notes",
    label: "Calendar day notepad",
    description: "A notepad on every date of the calendar, with notes to tick off",
  },
] as const;

export type FeatureKey = (typeof FEATURES)[number]["key"];

export function isFeatureKey(key: unknown): key is FeatureKey {
  return FEATURES.some((f) => f.key === key);
}
