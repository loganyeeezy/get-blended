import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getBookableDays, getDaySlots, requireUser } from "@/lib/data";
import { formatDay, formatPrice } from "@/lib/time";
import { DayPicker, SlotForm } from "@/components/SlotPicker";
import Notice, { param } from "@/components/Notice";
import { bookAppointment } from "./actions";
import type { Service } from "@/lib/types";

export const metadata = { title: "Book a cut | Get Blended" };

export default async function BookPage({ searchParams }: PageProps<"/book">) {
  const sp = await searchParams;
  const serviceId = param(sp.service);
  const date = param(sp.date);
  const error = param(sp.error);

  await requireUser("/book");
  const supabase = await createClient();
  const { data } = await supabase.from("services").select("*").eq("active", true).order("sort_order");
  const services = (data ?? []) as Service[];
  const service = services.find((s) => s.id === serviceId);

  const days = service ? await getBookableDays() : [];
  const day = service && date ? days.find((d) => d.date === date && d.open) : undefined;
  const slots = service && day ? await getDaySlots(day.date, service.duration_min) : [];

  return (
    <div className="mx-auto max-w-4xl px-5 py-12">
      <p className="eyebrow">Book a cut</p>
      <h1 className="h1 mt-2">Grab a chair.</h1>
      <div className="mt-8">
        <Notice error={error} />
      </div>

      {/* Step 1 */}
      <Step n={1} title="Pick a service" done={!!service}>
        <ul className="grid gap-2 sm:grid-cols-2">
          {services.map((s) => {
            const sel = s.id === service?.id;
            return (
              <li key={s.id}>
                <Link
                  href={`/book?service=${s.id}${date ? `&date=${date}` : ""}`}
                  scroll={false}
                  aria-current={sel ? "true" : undefined}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${
                    sel ? "border-foreground bg-foreground text-background" : "border-line hover:border-foreground"
                  }`}
                >
                  <span>
                    <span className="block font-semibold">{s.name}</span>
                    <span className="text-xs opacity-70">{s.duration_min} min</span>
                  </span>
                  <span className="font-bold">{formatPrice(s.price_cents)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Step>

      {/* Step 2 */}
      {service && (
        <Step n={2} title="Pick a day" done={!!day}>
          <DayPicker days={days} selected={day?.date} hrefFor={(d) => `/book?service=${service.id}&date=${d}`} />
        </Step>
      )}

      {/* Step 3 */}
      {service && day && (
        <Step n={3} title={`Pick a time · ${formatDay(day.date)}`}>
          <SlotForm
            slots={slots}
            action={bookAppointment}
            hidden={{ service_id: service.id, date: day.date }}
            submitLabel={`Confirm ${service.name} · ${formatPrice(service.price_cents)}`}
          >
            <div>
              <label className="label" htmlFor="note">
                Anything the barber should know? <span className="font-normal text-muted">(optional)</span>
              </label>
              <textarea
                id="note"
                name="note"
                rows={3}
                maxLength={500}
                className="input"
                placeholder="e.g. skin fade, keep the top long"
              />
              <p className="mt-2 text-xs text-muted">You pay in person after the cut. Free to cancel up to 2 hours before.</p>
            </div>
          </SlotForm>
        </Step>
      )}
    </div>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <section className="border-t border-line py-8">
      <h2 className="mb-5 flex items-center gap-3 text-lg font-semibold">
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
            done ? "bg-accent text-accent-ink" : "bg-foreground text-background"
          }`}
        >
          {done ? "✓" : n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}
