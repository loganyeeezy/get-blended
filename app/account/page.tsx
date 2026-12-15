import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/data";
import { canChange } from "@/lib/slots";
import { SHOP } from "@/lib/config";
import { formatDateTime, formatPrice, formatTime } from "@/lib/time";
import Notice, { param } from "@/components/Notice";
import Stars from "@/components/Stars";
import { cancelAppointment, submitReview } from "./actions";
import type { Appointment, Review, Service } from "@/lib/types";

export const metadata = { title: "My bookings | Get Blended" };

type Row = Appointment & {
  services: Pick<Service, "name" | "price_cents" | "duration_min"> | null;
  reviews: Pick<Review, "rating" | "comment"> | Pick<Review, "rating" | "comment">[] | null;
};

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const sp = await searchParams;
  const user = await requireUser("/account");
  const supabase = await createClient();
  const { data } = await supabase
    .from("appointments")
    .select("*, services(name, price_cents, duration_min), reviews(rating, comment)")
    .eq("customer_id", user.id)
    .order("starts_at", { ascending: false });

  const rows = (data ?? []) as Row[];
  const { upcoming, past } = splitByTime(rows);
  const justBooked = param(sp.booked);

  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <p className="eyebrow">Hi {user.profile.full_name.split(" ")[0] || "there"}</p>
      <h1 className="h1 mt-2">My bookings</h1>
      <div className="mt-8">
        <Notice ok={justBooked ? "You're booked. See you in the chair." : param(sp.ok)} error={param(sp.error)} />
      </div>

      <section>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Upcoming</h2>
          <Link href="/book" className="btn-ghost btn-sm">New booking</Link>
        </div>
        {upcoming.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-soft px-5 py-6 text-sm text-muted">
            Nothing booked. <Link href="/book" className="font-semibold text-foreground underline underline-offset-4">Book a cut</Link>
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {upcoming.map((a) => {
              const changeable = canChange(a.starts_at);
              return (
                <li key={a.id} className={`card ${a.id === justBooked ? "border-accent" : ""}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-bold">{formatDateTime(a.starts_at)}</p>
                      <p className="text-sm text-muted">
                        {a.services?.name} · until {formatTime(a.ends_at)} · {a.services ? formatPrice(a.services.price_cents) : ""} in person
                      </p>
                      {a.note && <p className="mt-2 text-sm">“{a.note}”</p>}
                    </div>
                    {changeable ? (
                      <div className="flex gap-2">
                        <Link href={`/account/reschedule/${a.id}`} className="btn-ghost btn-sm">Reschedule</Link>
                        <form action={cancelAppointment}>
                          <input type="hidden" name="id" value={a.id} />
                          <button className="btn-ghost btn-sm hover:border-accent hover:text-accent">Cancel</button>
                        </form>
                      </div>
                    ) : (
                      <p className="max-w-[14rem] text-xs text-muted">
                        Within {SHOP.cancelCutoffHours} hours of your cut, so it can&apos;t be changed online.
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-lg font-semibold">History</h2>
        {past.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No past appointments yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
            {past.map((a) => {
              const review = Array.isArray(a.reviews) ? a.reviews[0] : a.reviews;
              return (
                <li key={a.id} className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">{a.services?.name}</p>
                      <p className="text-sm text-muted">{formatDateTime(a.starts_at)}</p>
                    </div>
                    <StatusPill status={a.status === "booked" ? "awaiting" : a.status} />
                  </div>
                  {a.status === "completed" &&
                    (review ? (
                      <div className="mt-3 flex items-center gap-2 text-sm text-muted">
                        <Stars rating={review.rating} /> {review.comment && <span>“{review.comment}”</span>}
                      </div>
                    ) : (
                      <ReviewForm appointmentId={a.id} />
                    ))}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

// Upcoming = still booked and not over yet (soonest first); the rest is history.
function splitByTime(rows: Row[]) {
  const now = Date.now();
  const upcoming = rows
    .filter((a) => a.status === "booked" && new Date(a.ends_at).getTime() > now)
    .reverse();
  return { upcoming, past: rows.filter((a) => !upcoming.includes(a)) };
}

function StatusPill({ status }: { status: string }) {
  const style =
    status === "completed"
      ? "bg-foreground text-background"
      : status === "cancelled"
        ? "bg-soft text-muted line-through"
        : "bg-soft text-muted";
  const label = status === "awaiting" ? "Awaiting check-off" : status[0].toUpperCase() + status.slice(1);
  return <span className={`rounded-full px-3 py-1 text-xs font-semibold ${style}`}>{label}</span>;
}

function ReviewForm({ appointmentId }: { appointmentId: string }) {
  return (
    <form action={submitReview} className="mt-4 space-y-3 rounded-xl bg-soft p-4">
      <input type="hidden" name="appointment_id" value={appointmentId} />
      <p className="text-sm font-semibold">How was your cut?</p>
      <fieldset className="flex flex-row-reverse justify-end gap-1">
        <legend className="sr-only">Rating</legend>
        {[5, 4, 3, 2, 1].map((n) => (
          <label key={n} className="cursor-pointer">
            <input type="radio" name="rating" value={n} required className="peer sr-only" />
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-background text-sm font-semibold peer-checked:border-accent peer-checked:bg-accent peer-checked:text-accent-ink peer-focus-visible:ring-2 peer-focus-visible:ring-foreground">
              {n}★
            </span>
          </label>
        ))}
      </fieldset>
      <textarea name="comment" rows={2} maxLength={1000} className="input" placeholder="Say a few words (optional)" />
      <button className="btn-primary btn-sm">Post review</button>
    </form>
  );
}
