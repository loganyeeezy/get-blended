// Shop-wide settings. Change these to rebrand the app.
export const SHOP = {
  name: "Get Blended",
  tagline: "Clean fades, sharp lines, no waiting around.",
  barber: "Your barber",
  address: "Austin, TX",
  // All appointment times are shown and checked in this time zone.
  timeZone: "America/Chicago",
  // Customers can't cancel or reschedule within this many hours of the start.
  cancelCutoffHours: 2,
  // Gap between possible start times, in minutes.
  slotStepMin: 15,
  // How many days ahead customers can book.
  bookingWindowDays: 21,
} as const;

export const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
