import Link from "next/link";
import type { ReactNode } from "react";
import type { BookableDay } from "@/lib/data";
import { formatDay, formatTime } from "@/lib/time";

// Step: choose a day. Closed days are shown but can't be picked.
export function DayPicker({
  days,
  selected,
  hrefFor,
}: {
  days: BookableDay[];
  selected?: string;
  hrefFor: (date: string) => string;
}) {
  return (
    <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
      {days.map((d) => {
        const [wd, rest] = formatDay(d.date, "short").split(", ");
        const isSel = d.date === selected;
        const body = (
          <>
            <span className="text-xs font-medium uppercase tracking-wide opacity-70">{wd}</span>
            <span className="mt-0.5 text-sm font-semibold">{rest}</span>
          </>
        );
        const base = "flex w-[4.75rem] shrink-0 flex-col items-center rounded-xl border px-2 py-2.5 transition-colors";
        return (
          <li key={d.date}>
            {d.open ? (
              <Link
                href={hrefFor(d.date)}
                scroll={false}
                aria-current={isSel ? "date" : undefined}
                className={`${base} ${isSel ? "border-foreground bg-foreground text-background" : "border-line hover:border-foreground"}`}
              >
                {body}
              </Link>
            ) : (
              <span className={`${base} cursor-not-allowed border-dashed border-line text-muted`} title="Closed">
                {body}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// Step: choose a time and confirm. `children` holds extra fields (e.g. a note).
export function SlotForm({
  slots,
  action,
  hidden,
  submitLabel,
  children,
}: {
  slots: string[];
  action: (formData: FormData) => Promise<void>;
  hidden: Record<string, string>;
  submitLabel: string;
  children?: ReactNode;
}) {
  if (slots.length === 0) {
    return <p className="rounded-xl bg-soft px-4 py-3 text-sm text-muted">No open times left this day. Try another day.</p>;
  }
  return (
    <form action={action} className="space-y-6">
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <fieldset>
        <legend className="sr-only">Start time</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6">
          {slots.map((s, i) => (
            <label key={s} className="cursor-pointer">
              <input type="radio" name="starts_at" value={s} required defaultChecked={i === 0 && slots.length === 1} className="peer sr-only" />
              <span className="block rounded-xl border border-line px-2 py-2.5 text-center text-sm font-medium transition-colors peer-checked:border-accent peer-checked:bg-accent peer-checked:text-accent-ink peer-focus-visible:ring-2 peer-focus-visible:ring-foreground hover:border-foreground">
                {formatTime(s)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {children}
      <button className="btn-primary w-full sm:w-auto sm:px-10">{submitLabel}</button>
    </form>
  );
}
