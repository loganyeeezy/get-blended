import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { SHOP } from "./config";
import { getFreeSlots } from "./slots";
import { addDays, shopTimeToDate, todayStr, weekdayOf } from "./time";
import type { BlockedDate, Profile, TimeRange, WeeklyHours } from "./types";

// The signed-in user and their profile, or null. Cached per request.
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, phone, is_admin")
    .eq("id", user.id)
    .maybeSingle<Profile>();
  return {
    id: user.id,
    email: user.email ?? "",
    profile: profile ?? { id: user.id, full_name: "", phone: "", is_admin: false },
  };
});

export async function requireUser(next = "/") {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin() {
  const user = await requireUser("/admin");
  if (!user.profile.is_admin) redirect("/");
  return user;
}

export async function getSchedule() {
  const supabase = await createClient();
  const [{ data: hours }, { data: blocked }] = await Promise.all([
    supabase.from("weekly_hours").select("*").order("weekday"),
    supabase
      .from("blocked_dates")
      .select("*")
      .gte("date", todayStr())
      .order("date"),
  ]);
  return {
    hours: (hours ?? []) as WeeklyHours[],
    blocked: (blocked ?? []) as BlockedDate[],
  };
}

export type BookableDay = { date: string; open: boolean };

// The next N days with whether the shop is open on each.
export async function getBookableDays(): Promise<BookableDay[]> {
  const { hours, blocked } = await getSchedule();
  const blockedSet = new Set(blocked.map((b) => b.date));
  const start = todayStr();
  return Array.from({ length: SHOP.bookingWindowDays }, (_, i) => {
    const date = addDays(start, i);
    const h = hours.find((x) => x.weekday === weekdayOf(date));
    return { date, open: !!h?.is_open && !blockedSet.has(date) };
  });
}

// Free start times on one day for a service of the given length.
// `ignore` leaves one appointment out (used when rescheduling it).
export async function getDaySlots(
  date: string,
  durationMin: number,
  ignore?: TimeRange,
) {
  const supabase = await createClient();
  const { hours, blocked } = await getSchedule();
  const dayStart = shopTimeToDate(date, "00:00");
  const dayEnd = shopTimeToDate(addDays(date, 1), "00:00");
  const { data, error } = await supabase.rpc("get_booked_ranges", {
    range_start: dayStart.toISOString(),
    range_end: dayEnd.toISOString(),
  });
  if (error) throw new Error(error.message);
  let booked = (data ?? []) as TimeRange[];
  if (ignore) {
    const s = new Date(ignore.starts_at).getTime();
    booked = booked.filter((b) => new Date(b.starts_at).getTime() !== s);
  }
  return getFreeSlots({
    date,
    hours: hours.find((h) => h.weekday === weekdayOf(date)),
    blocked: blocked.some((b) => b.date === date),
    booked,
    durationMin,
  });
}

// Shop details the barber sets on the admin Shop tab.
export async function getShopSettings() {
  const supabase = await createClient();
  const { data } = await supabase.from("shop_settings").select("location").eq("id", 1).maybeSingle();
  return { location: (data?.location as string | undefined)?.trim() ?? "" };
}

export function galleryUrl(path: string) {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/gallery/${path}`;
}
