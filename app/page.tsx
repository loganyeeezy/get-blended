import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { galleryUrl, getSchedule, getShopSettings } from "@/lib/data";
import { SHOP, WEEKDAYS } from "@/lib/config";
import { formatClock, formatPrice } from "@/lib/time";
import Stars from "@/components/Stars";
import type { GalleryPhoto, Review, Service } from "@/lib/types";

export default async function Home() {
  const supabase = await createClient();
  const [{ data: services }, { data: photos }, { data: reviews }, { hours }, { location }] =
    await Promise.all([
      supabase.from("services").select("*").eq("active", true).order("sort_order"),
      supabase.from("gallery_photos").select("*").order("created_at", { ascending: false }).limit(9),
      supabase.from("reviews").select("*").order("created_at", { ascending: false }).limit(50),
      getSchedule(),
      getShopSettings(),
    ]);

  const svc = (services ?? []) as Service[];
  const pics = (photos ?? []) as GalleryPhoto[];
  const revs = (reviews ?? []) as Review[];
  const avg = revs.length ? revs.reduce((s, r) => s + r.rating, 0) / revs.length : 0;
  const from = svc.length ? Math.min(...svc.map((s) => s.price_cents)) : 0;

  return (
    <>
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-5 pb-16 pt-14 sm:pt-24">
        <p className="eyebrow">Solo barber{location && ` · ${location}`}</p>
        <h1 className="mt-4 max-w-4xl text-6xl font-bold leading-[0.95] tracking-tighter sm:text-8xl">
          Get <span className="text-accent">blended.</span>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted">{SHOP.tagline}</p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href="/book" className="btn-accent px-7 py-3 text-base">Book a cut</Link>
          <a href="#services" className="btn-ghost px-7 py-3 text-base">See prices</a>
        </div>
        <dl className="mt-14 grid max-w-2xl grid-cols-3 gap-6 border-t border-line pt-6">
          <div>
            <dt className="text-sm text-muted">Cuts from</dt>
            <dd className="mt-1 text-2xl font-bold">{svc.length ? formatPrice(from) : "—"}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Rating</dt>
            <dd className="mt-1 text-2xl font-bold">{revs.length ? avg.toFixed(1) : "New"}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Payment</dt>
            <dd className="mt-1 text-2xl font-bold">In person</dd>
          </div>
        </dl>
      </section>

      {/* Services */}
      <section id="services" className="border-t border-line bg-soft">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <div className="flex items-end justify-between gap-4">
            <h2 className="h2">Services</h2>
            <p className="text-sm text-muted">Pay at the chair. Cash or card.</p>
          </div>
          {svc.length === 0 ? (
            <p className="mt-8 text-muted">No services yet.</p>
          ) : (
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {svc.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/book?service=${s.id}`}
                    className="group flex items-start justify-between gap-4 rounded-2xl border border-line bg-background p-5 transition-colors hover:border-foreground"
                  >
                    <div>
                      <p className="font-semibold">{s.name}</p>
                      {s.description && <p className="mt-1 text-sm text-muted">{s.description}</p>}
                      <p className="mt-3 text-xs font-medium text-muted">{s.duration_min} min</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold">{formatPrice(s.price_cents)}</p>
                      <p className="mt-3 text-xs font-semibold text-accent opacity-0 transition-opacity group-hover:opacity-100">
                        Book →
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Gallery */}
      {pics.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="h2">Recent work</h2>
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {pics.map((p) => (
              <li key={p.id} className="overflow-hidden rounded-2xl bg-soft">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={galleryUrl(p.storage_path)} alt={p.caption || "Haircut"} className="aspect-square w-full object-cover" loading="lazy" />
                {p.caption && <p className="px-3 py-2 text-sm text-muted">{p.caption}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Reviews + hours */}
      <section className="border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:grid-cols-[1fr_320px]">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="h2">Reviews</h2>
              {revs.length > 0 && (
                <span className="flex items-center gap-2 text-sm text-muted">
                  <Stars rating={avg} /> {avg.toFixed(1)} · {revs.length}
                </span>
              )}
            </div>
            {revs.length === 0 ? (
              <p className="mt-6 text-muted">No reviews yet. Book a cut and be the first.</p>
            ) : (
              <ul className="mt-6 space-y-4">
                {revs.slice(0, 6).map((r) => (
                  <li key={r.id} className="card">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold">{r.customer_name}</p>
                      <Stars rating={r.rating} />
                    </div>
                    {r.comment && <p className="mt-2 text-sm text-muted">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h2 className="h2">Hours</h2>
            <ul className="mt-6 divide-y divide-line rounded-2xl border border-line">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const h = hours.find((x) => x.weekday === d);
                return (
                  <li key={d} className="flex justify-between px-4 py-2.5 text-sm">
                    <span>{WEEKDAYS[d]}</span>
                    <span className={h?.is_open ? "font-medium" : "text-muted"}>
                      {h?.is_open ? `${formatClock(h.open_time)} – ${formatClock(h.close_time)}` : "Closed"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
