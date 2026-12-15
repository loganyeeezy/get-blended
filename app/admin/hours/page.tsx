import { getSchedule } from "@/lib/data";
import { WEEKDAYS } from "@/lib/config";
import { formatDay, todayStr } from "@/lib/time";
import Notice, { param } from "@/components/Notice";
import { addBlockedDate, removeBlockedDate, saveHours } from "../actions";

export default async function AdminHours({ searchParams }: PageProps<"/admin/hours">) {
  const sp = await searchParams;
  const { hours, blocked } = await getSchedule();

  return (
    <div>
      <Notice ok={param(sp.ok)} error={param(sp.error)} />
      <div className="grid gap-12 md:grid-cols-[1fr_300px]">
        <section>
          <h2 className="mb-1 text-lg font-semibold">Weekly hours</h2>
          <p className="mb-4 text-sm text-muted">Customers can book any time that fits inside these hours.</p>
          <form action={saveHours}>
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const h = hours.find((x) => x.weekday === d);
                return (
                  <li key={d} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <label className="flex w-36 items-center gap-2 text-sm font-medium">
                      <input type="checkbox" name={`open_${d}`} defaultChecked={h?.is_open} className="h-4 w-4 accent-[var(--accent)]" />
                      {WEEKDAYS[d]}
                    </label>
                    <input type="time" name={`from_${d}`} defaultValue={h?.open_time.slice(0, 5) ?? "09:00"} step={900} className="input w-32" aria-label={`${WEEKDAYS[d]} opens`} />
                    <span className="text-sm text-muted">to</span>
                    <input type="time" name={`to_${d}`} defaultValue={h?.close_time.slice(0, 5) ?? "17:00"} step={900} className="input w-32" aria-label={`${WEEKDAYS[d]} closes`} />
                  </li>
                );
              })}
            </ul>
            <button className="btn-primary mt-4">Save hours</button>
          </form>
        </section>

        <section>
          <h2 className="mb-1 text-lg font-semibold">Days off</h2>
          <p className="mb-4 text-sm text-muted">No one can book on these dates.</p>
          <form action={addBlockedDate} className="space-y-3">
            <input type="date" name="date" min={todayStr()} className="input" required aria-label="Date" />
            <input name="reason" className="input" placeholder="Reason (optional)" aria-label="Reason" />
            <button className="btn-ghost btn-sm">Add day off</button>
          </form>
          {blocked.length > 0 && (
            <ul className="mt-6 divide-y divide-line rounded-2xl border border-line">
              {blocked.map((b) => (
                <li key={b.date} className="flex items-center justify-between gap-2 px-4 py-2.5">
                  <div>
                    <p className="text-sm font-medium">{formatDay(b.date)}</p>
                    {b.reason && <p className="text-xs text-muted">{b.reason}</p>}
                  </div>
                  <form action={removeBlockedDate}>
                    <input type="hidden" name="date" value={b.date} />
                    <button className="text-xs font-semibold text-muted hover:text-accent">Remove</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
