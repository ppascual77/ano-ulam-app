// Home's "Handa for the Holidays" section: which meals it shows, and the
// countdown chip under its title.
//
// Meals are picked by tag, not by id, so a dish is added or taken off from
// Edit Meal (Tags & dietary > Holiday section) with no app update. A dish
// carries one of the two: a main for the spread, or a sweet for the row
// under it.
export const HOLIDAY_MAIN_TAG = "holiday";
export const HOLIDAY_SWEET_TAG = "holiday_sweet";

export const HOLIDAY_TAG_OPTIONS = [
  { id: HOLIDAY_MAIN_TAG, label: "Holiday main" },
  { id: HOLIDAY_SWEET_TAG, label: "Holiday sweet" },
];
export const HOLIDAY_TAG_IDS = new Set(HOLIDAY_TAG_OPTIONS.map((o) => o.id));

const DAY_MS = 24 * 60 * 60 * 1000;

// Whole days from `from` to `to`, both read as local calendar dates (so 11pm
// on the 23rd is still one day before the 24th).
function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / DAY_MS);
}

function countdownTo(name: string, days: number): string {
  if (days === 0) return `${name} is tonight`;
  if (days === 1) return `${name} is tomorrow`;
  return `${days} days to ${name}`;
}

/** The chip under the title in December: counting down to Noche Buena
 *  (Dec 24), then to Media Noche (Dec 31). null outside Dec 1-31, when the
 *  section shows without it. */
export function holidayCountdown(now: Date): string | null {
  if (now.getMonth() !== 11) return null;
  const year = now.getFullYear();
  const day = now.getDate();
  if (day <= 24) return countdownTo("Noche Buena", daysBetween(now, new Date(year, 11, 24)));
  return countdownTo("Media Noche", daysBetween(now, new Date(year, 11, 31)));
}
