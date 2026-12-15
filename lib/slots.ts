import { SHOP } from "./config";
import { minutesToTime, shopTimeToDate, timeToMinutes } from "./time";
import type { TimeRange, WeeklyHours } from "./types";

export type SlotInput = {
  date: string; // YYYY-MM-DD in the shop's zone
  hours: WeeklyHours | undefined; // hours for that weekday
  blocked: boolean; // day off
  booked: TimeRange[]; // appointments already taking time that day
  durationMin: number;
  now?: Date;
  stepMin?: number;
};

// Returns the free start times for one day, as UTC ISO strings.
// A slot is free when the whole service fits inside opening hours,
// it does not overlap any booked appointment, and it starts in the future.
export function getFreeSlots({
  date,
  hours,
  blocked,
  booked,
  durationMin,
  now = new Date(),
  stepMin = SHOP.slotStepMin,
}: SlotInput): string[] {
  if (blocked || !hours || !hours.is_open || durationMin <= 0) return [];

  const open = timeToMinutes(hours.open_time);
  const close = timeToMinutes(hours.close_time);
  const taken = booked.map((b) => [
    new Date(b.starts_at).getTime(),
    new Date(b.ends_at).getTime(),
  ]);

  const slots: string[] = [];
  for (let m = open; m + durationMin <= close; m += stepMin) {
    const start = shopTimeToDate(date, minutesToTime(m));
    const end = new Date(start.getTime() + durationMin * 60000);
    if (start.getTime() <= now.getTime()) continue;
    const overlaps = taken.some(
      ([s, e]) => start.getTime() < e && end.getTime() > s,
    );
    if (!overlaps) slots.push(start.toISOString());
  }
  return slots;
}

// True when an appointment is far enough away to be cancelled or moved.
export function canChange(startsAt: string, now = new Date()) {
  return (
    new Date(startsAt).getTime() - now.getTime() >
    SHOP.cancelCutoffHours * 3600 * 1000
  );
}
