// Spaced-review helpers shared by Home and Flashcards. The backend stores each
// word's next review as a calendar date (YYYY-MM-DD) in the learner's time zone.

export const REVIEW_SESSION_SIZE = 20;

export function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// ISO dates compare correctly as strings.
export function isDue(entry, today = localDateString()) {
  return Boolean(entry?.nextReviewOn) && entry.nextReviewOn <= today;
}

export function countDue(entries, today = localDateString()) {
  return Array.isArray(entries)
    ? entries.filter((entry) => isDue(entry, today)).length
    : 0;
}

// The most overdue words first, capped so a long backlog stays a short session.
export function buildReviewQueue(
  entries,
  today = localDateString(),
  limit = REVIEW_SESSION_SIZE,
) {
  return entries
    .filter((entry) => isDue(entry, today))
    .sort((a, b) => a.nextReviewOn.localeCompare(b.nextReviewOn))
    .slice(0, limit);
}
