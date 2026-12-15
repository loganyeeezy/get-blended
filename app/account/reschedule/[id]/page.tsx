import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getBookableDays, getDaySlots, requireUser } from "@/lib/data";
import { canChange } from "@/lib/slots";
import { formatDateTime, formatDay } from "@/lib/time";
import { DayPicker, SlotForm } from "@/components/SlotPicker";
import Notice, { param } from "@/components/Notice";
import { rescheduleAppointment } from "../../actions";

export const metadata = { title: "Reschedule | Get Blended" };

export default async function ReschedulePage({ params, searchParams }: PageProps<"/account/reschedule/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const date = param(sp.date);
  const user = await requireUser(`/account/reschedule/${id}`);

  const supabase = await createClient();
  const { data: appt } = await supabase
    .from("appointments")
    .select("id, starts_at, ends_at, status, services(name)")
    .eq("id", id)
    .eq("customer_id", user.id)
    .maybeSingle();
  if (!appt || appt.status !== "booked") notFound();
  if (!canChange(appt.starts_at)) {
    redirect("/account?error=" + encodeURIComponent("Appointments can only be changed more than 2 hours ahead."));
  }

  const durationMin = (new Date(appt.ends_at).getTime() - new Date(appt.starts_at).getTime()) / 60000;
  const days = await getBookableDays();
  const day = date ? days.find((d) => d.date === date && d.open) : undefined;
  const slots = day ? await getDaySlots(day.date, durationMin, appt) : [];
  const service = Array.isArray(appt.services) ? appt.services[0] : appt.services;

  return (
    <div className="mx-auto max-w-4xl px-5 py-12">
      <Link href="/account" className="text-sm text-muted hover:text-foreground">← My bookings</Link>
      <h1 className="h1 mt-4">Reschedule</h1>
      <p className="mt-2 text-muted">
        {service?.name} · now {formatDateTime(appt.starts_at)}
      </p>
      <div className="mt-8">
        <Notice error={param(sp.error)} />
      </div>

      <section className="border-t border-line py-8">
        <h2 className="mb-5 text-lg font-semibold">New day</h2>
        <DayPicker days={days} selected={day?.date} hrefFor={(d) => `/account/reschedule/${id}?date=${d}`} />
      </section>

      {day && (
        <section className="border-t border-line py-8">
          <h2 className="mb-5 text-lg font-semibold">New time · {formatDay(day.date)}</h2>
          <SlotForm slots={slots} action={rescheduleAppointment} hidden={{ id, date: day.date }} submitLabel="Move my appointment" />
        </section>
      )}
    </div>
  );
}
