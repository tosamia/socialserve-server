export const EVENT_TYPES = [
  "Cleanup",
  "Plantation",
  "Donation",
  "Blood Donation",
  "Health Camp",
  "Education",
  "Other",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];
