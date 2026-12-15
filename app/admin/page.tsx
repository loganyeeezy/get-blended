import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { addDays, dateStrIn, formatDay, formatTime, isDateStr, shopTimeToDate, todayStr } from "@/lib/time";
import Notice, { param } from "@/components/Notice";
import { setAppointmentStatus } from "./actions";
import type { Appointment } from "@/lib/types";

type Row = Appointment & {
  services: { name: string; price_cents: number } | null;
  profiles: { full_name: string; phone: string } | null;
};

const DAYS_SHOWN = 7;

export default async function AdminBookings({ searchParams }: PageProps<"/admin">) {
  const sp = await searchParams;
  const start = isDateStr(param(sp.date)) ? param(sp.date)! : todayStr();
  const end = addDays(start, DAYS_SHOWN);
  const back = `/admin?date=${start}`;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select("*, services(name, price_cents), profiles(full_name, phone)")
    .gte("starts_at", shopTimeToDate(start, "00:00").toISOString())
    .lt("starts_at", shopTimeToDate(end, "00:00").toISOString())
    .order("starts_at");
  const rows = (data ?? []) as Row[];

  const byDay = new Map<string, Row[]>();
  for (const r of rows) {
    const d = dateStrIn(new Date(r.starts_at));
    byDay.set(d, [...(byDay.get(d) ?? []), r]);
  }
  const live = rows.filter((r) => r.status !== "cancelled").length;

  return (
    <div>
      <Notice ok={param(sp.ok)} error={param(sp.error) ?? error?.message} />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          <span className="font-semibold text-foreground">{live}</span> booking{live === 1 ? "" : "s"} ·{" "}
          {formatDay(start, "short")} – {formatDay(addDays(end, -1), "short")}
        </p>
        <div className="flex gap-2">
          <Link href={`/admin?date=${addDays(start, -DAYS_SHOWN)}`} className="btn-ghost btn-sm">← Prev</Link>
          <Link href="/admin" className="btn-ghost btn-sm">Today</Link>
          <Link href={`/admin?date=${end}`} className="btn-ghost btn-sm">Next →</Link>
        </div>
      </div>

      {byDay.size === 0 ? (
        <p className="rounded-2xl bg-soft px-5 py-8 text-center text-sm text-muted">No bookings this week.</p>
      ) : (
        <div className="space-y-8">
          {[...byDay.entries()].map(([day, list]) => (
            <section key={day}>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">{formatDay(day)}</h2>
              <ul className="divide-y divide-line rounded-2xl border border-line">
                {list.map((a) => (
                  <li key={a.id} className={`flex flex-wrap items-start gap-4 p-4 ${a.status === "cancelled" ? "opacity-50" : ""}`}>
                    <div className="w-20 shrink-0">
                      <p className="font-bold">{formatTime(a.starts_at)}</p>
                      <p className="text-xs text-muted">to {formatTime(a.ends_at)}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        {a.profiles?.full_name || "Customer"}{" "}
                        <span className="font-normal text-muted">· {a.services?.name}</span>
                      </p>
                      {a.profiles?.phone && (
                        <a href={`tel:${a.profiles.phone}`} className="text-sm text-muted underline-offset-4 hover:underline">
                          {a.profiles.phone}
                        </a>
                      )}
                      {a.note && <p className="mt-1 text-sm">“{a.note}”</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      {a.status === "booked" ? (
                        <>
                          <StatusButton id={a.id} status="completed" back={back} label="Done" primary />
                          <StatusButton id={a.id} status="cancelled" back={back} label="Cancel" />
                        </>
                      ) : (
                        <>
                          <span className="rounded-full bg-soft px-3 py-1 text-xs font-semibold capitalize text-muted">{a.status}</span>
                          <StatusButton id={a.id} status="booked" back={back} label="Undo" />
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusButton({ id, status, back, label, primary }: { id: string; status: string; back: string; label: string; primary?: boolean }) {
  return (
    <form action={setAppointmentStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="back" value={back} />
      <button className={`${primary ? "btn-primary" : "btn-ghost"} btn-sm`}>{label}</button>
    </form>
  );
}
