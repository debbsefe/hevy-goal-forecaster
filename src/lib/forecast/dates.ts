// Time units and local-date helpers. Deadlines are whole days in the user's own time zone.

export const DAY = 864e5;
export const WEEK = 7 * DAY;

/** YYYY-MM-DD of a moment in the user's own time zone (toISOString would give the UTC date). */
export function localDate(t = Date.now()) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** A deadline is a whole day: the goal counts until the end of that day, local time. */
export function deadlineEnd(deadline: string) {
  const [y, m, d] = deadline.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
}
