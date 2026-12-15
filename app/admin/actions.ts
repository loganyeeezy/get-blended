"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/data";
import { isDateStr } from "@/lib/time";

function done(path: string, ok?: string, error?: string): never {
  revalidatePath("/", "layout");
  const q = error ? `error=${encodeURIComponent(error)}` : ok ? `ok=${encodeURIComponent(ok)}` : "";
  redirect(q ? `${path}${path.includes("?") ? "&" : "?"}${q}` : path);
}

async function admin() {
  await requireAdmin();
  return createClient();
}

// ---------- bookings

export async function setAppointmentStatus(formData: FormData) {
  const supabase = await admin();
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  const back = String(formData.get("back") || "/admin");
  if (!["booked", "cancelled", "completed"].includes(status)) done(back, undefined, "Unknown status.");
  const { error } = await supabase.from("appointments").update({ status }).eq("id", id);
  if (error) done(back, undefined, error.code === "23P01" ? "That time overlaps another booking." : error.message);
  done(back, status === "completed" ? "Marked as completed." : status === "cancelled" ? "Appointment cancelled." : "Appointment restored.");
}

// ---------- services

function readService(formData: FormData) {
  const price = Number(formData.get("price"));
  const duration = Number(formData.get("duration_min"));
  return {
    name: String(formData.get("name") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
    duration_min: duration,
    price_cents: Math.round(price * 100),
    sort_order: Number(formData.get("sort_order") ?? 0) || 0,
    active: formData.get("active") === "on",
  };
}

function serviceError(s: ReturnType<typeof readService>) {
  if (!s.name) return "Give the service a name.";
  if (!Number.isInteger(s.duration_min) || s.duration_min < 5 || s.duration_min > 480) return "Length must be 5–480 minutes.";
  if (!Number.isFinite(s.price_cents) || s.price_cents < 0) return "Enter a price.";
  return null;
}

export async function addService(formData: FormData) {
  const supabase = await admin();
  const s = { ...readService(formData), active: true };
  const err = serviceError(s);
  if (err) done("/admin/services", undefined, err);
  const { error } = await supabase.from("services").insert(s);
  if (error) done("/admin/services", undefined, error.message);
  done("/admin/services", `Added ${s.name}.`);
}

export async function updateService(formData: FormData) {
  const supabase = await admin();
  const id = String(formData.get("id"));
  const s = readService(formData);
  const err = serviceError(s);
  if (err) done("/admin/services", undefined, err);
  const { error } = await supabase.from("services").update(s).eq("id", id);
  if (error) done("/admin/services", undefined, error.message);
  done("/admin/services", `Saved ${s.name}.`);
}

// ---------- hours

export async function saveHours(formData: FormData) {
  const supabase = await admin();
  const rows = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
    weekday: d,
    is_open: formData.get(`open_${d}`) === "on",
    open_time: String(formData.get(`from_${d}`) || "09:00"),
    close_time: String(formData.get(`to_${d}`) || "17:00"),
  }));
  const bad = rows.find((r) => r.close_time <= r.open_time);
  if (bad) done("/admin/hours", undefined, "Closing time must be after opening time.");
  const { error } = await supabase.from("weekly_hours").upsert(rows);
  if (error) done("/admin/hours", undefined, error.message);
  done("/admin/hours", "Hours saved.");
}

export async function addBlockedDate(formData: FormData) {
  const supabase = await admin();
  const date = String(formData.get("date") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!isDateStr(date)) done("/admin/hours", undefined, "Pick a date.");
  const { error } = await supabase.from("blocked_dates").upsert({ date, reason });
  if (error) done("/admin/hours", undefined, error.message);
  done("/admin/hours", "Day off added. Existing bookings that day are not cancelled automatically.");
}

export async function removeBlockedDate(formData: FormData) {
  const supabase = await admin();
  const { error } = await supabase.from("blocked_dates").delete().eq("date", String(formData.get("date")));
  if (error) done("/admin/hours", undefined, error.message);
  done("/admin/hours", "Day off removed.");
}

// ---------- gallery

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export async function uploadPhoto(formData: FormData) {
  const supabase = await admin();
  const file = formData.get("photo");
  const caption = String(formData.get("caption") ?? "").trim().slice(0, 200);
  if (!(file instanceof File) || file.size === 0) done("/admin/gallery", undefined, "Choose a photo.");
  const ext = IMAGE_TYPES[file.type];
  if (!ext) done("/admin/gallery", undefined, "Use a JPG, PNG, WebP or GIF image.");
  if (file.size > 5 * 1024 * 1024) done("/admin/gallery", undefined, "Photos must be under 5 MB.");

  const path = `${crypto.randomUUID()}.${ext}`;
  const { error: upErr } = await supabase.storage.from("gallery").upload(path, file, { contentType: file.type });
  if (upErr) done("/admin/gallery", undefined, upErr.message);
  const { error } = await supabase.from("gallery_photos").insert({ storage_path: path, caption });
  if (error) {
    await supabase.storage.from("gallery").remove([path]);
    done("/admin/gallery", undefined, error.message);
  }
  done("/admin/gallery", "Photo added.");
}

export async function deletePhoto(formData: FormData) {
  const supabase = await admin();
  const id = String(formData.get("id"));
  const { data } = await supabase.from("gallery_photos").select("storage_path").eq("id", id).maybeSingle();
  if (data) await supabase.storage.from("gallery").remove([data.storage_path]);
  const { error } = await supabase.from("gallery_photos").delete().eq("id", id);
  if (error) done("/admin/gallery", undefined, error.message);
  done("/admin/gallery", "Photo removed.");
}

// ---------- shop details

export async function saveShopSettings(formData: FormData) {
  const supabase = await admin();
  const location = String(formData.get("location") ?? "").trim().slice(0, 120);
  const { error } = await supabase.from("shop_settings").upsert({ id: 1, location });
  if (error) done("/admin/shop", undefined, error.message);
  done("/admin/shop", location ? "Location saved." : "Location removed. The home page won't show one.");
}
