"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getDaySlots, requireUser } from "@/lib/data";
import { isDateStr } from "@/lib/time";

export async function bookAppointment(formData: FormData) {
  const serviceId = String(formData.get("service_id") ?? "");
  const date = String(formData.get("date") ?? "");
  const startsAt = String(formData.get("starts_at") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 500);
  const back = (error: string) =>
    redirect(
      `/book?service=${encodeURIComponent(serviceId)}&date=${encodeURIComponent(date)}&error=${encodeURIComponent(error)}`,
    );

  await requireUser("/book");
  if (!isDateStr(date) || !startsAt) back("Pick a time first.");

  const supabase = await createClient();
  const { data: service } = await supabase
    .from("services")
    .select("id, duration_min")
    .eq("id", serviceId)
    .eq("active", true)
    .maybeSingle();
  if (!service) back("That service isn't available.");

  // Check again on the server: the slot may have been taken meanwhile.
  const free = await getDaySlots(date, service!.duration_min);
  const start = new Date(startsAt);
  if (isNaN(start.getTime()) || !free.includes(start.toISOString())) {
    back("Sorry, that time was just taken. Pick another.");
  }

  const { data, error } = await supabase
    .from("appointments")
    .insert({ service_id: service!.id, starts_at: start.toISOString(), note })
    .select("id")
    .single();
  if (error) {
    back(error.code === "23P01" ? "Sorry, that time was just taken. Pick another." : error.message);
  }

  revalidatePath("/account");
  redirect(`/account?booked=${data!.id}`);
}
