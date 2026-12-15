"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getDaySlots, requireUser } from "@/lib/data";
import { canChange } from "@/lib/slots";
import { isDateStr } from "@/lib/time";

const CUTOFF_MSG = "Appointments can only be changed more than 2 hours ahead. Call the shop instead.";

async function ownBookedAppointment(id: string) {
  const user = await requireUser("/account");
  const supabase = await createClient();
  const { data } = await supabase
    .from("appointments")
    .select("id, starts_at, ends_at, status, customer_id")
    .eq("id", id)
    .eq("customer_id", user.id)
    .maybeSingle();
  return { supabase, appt: data };
}

export async function cancelAppointment(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const { supabase, appt } = await ownBookedAppointment(id);
  if (!appt || appt.status !== "booked") redirect("/account?error=" + encodeURIComponent("Appointment not found."));
  if (!canChange(appt.starts_at)) redirect("/account?error=" + encodeURIComponent(CUTOFF_MSG));

  const { error } = await supabase.from("appointments").update({ status: "cancelled" }).eq("id", id);
  if (error) redirect("/account?error=" + encodeURIComponent(error.message));

  revalidatePath("/account");
  redirect("/account?ok=" + encodeURIComponent("Appointment cancelled."));
}

export async function rescheduleAppointment(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const date = String(formData.get("date") ?? "");
  const startsAt = String(formData.get("starts_at") ?? "");
  const back = (msg: string) =>
    redirect(`/account/reschedule/${id}?date=${encodeURIComponent(date)}&error=${encodeURIComponent(msg)}`);

  const { supabase, appt } = await ownBookedAppointment(id);
  if (!appt || appt.status !== "booked") redirect("/account?error=" + encodeURIComponent("Appointment not found."));
  if (!canChange(appt.starts_at)) redirect("/account?error=" + encodeURIComponent(CUTOFF_MSG));
  if (!isDateStr(date)) back("Pick a day first.");

  const durationMin = (new Date(appt.ends_at).getTime() - new Date(appt.starts_at).getTime()) / 60000;
  const free = await getDaySlots(date, durationMin, appt);
  const start = new Date(startsAt);
  if (isNaN(start.getTime()) || !free.includes(start.toISOString())) back("Sorry, that time was just taken. Pick another.");

  const { error } = await supabase.from("appointments").update({ starts_at: start.toISOString() }).eq("id", id);
  if (error) back(error.code === "23P01" ? "Sorry, that time was just taken. Pick another." : error.message);

  revalidatePath("/account");
  redirect("/account?ok=" + encodeURIComponent("Appointment moved."));
}

export async function submitReview(formData: FormData) {
  const user = await requireUser("/account");
  const appointmentId = String(formData.get("appointment_id") ?? "");
  const rating = Number(formData.get("rating"));
  const comment = String(formData.get("comment") ?? "").trim().slice(0, 1000);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    redirect("/account?error=" + encodeURIComponent("Pick a star rating from 1 to 5."));
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("reviews")
    .insert({ appointment_id: appointmentId, customer_id: user.id, rating, comment });
  if (error) {
    redirect(
      "/account?error=" +
        encodeURIComponent(error.code === "23505" ? "You already reviewed this visit." : "Couldn't save your review."),
    );
  }

  revalidatePath("/account");
  revalidatePath("/");
  redirect("/account?ok=" + encodeURIComponent("Thanks for the review!"));
}
