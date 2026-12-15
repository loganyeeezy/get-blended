import { createClient } from "@/lib/supabase/server";
import Notice, { param } from "@/components/Notice";
import { addService, updateService } from "../actions";
import type { Service } from "@/lib/types";

export default async function AdminServices({ searchParams }: PageProps<"/admin/services">) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("services").select("*").order("sort_order").order("created_at");
  const services = (data ?? []) as Service[];

  return (
    <div>
      <Notice ok={param(sp.ok)} error={param(sp.error)} />
      <ul className="space-y-3">
        {services.map((s) => (
          <li key={s.id}>
            <form action={updateService} className={`card grid gap-3 sm:grid-cols-[1fr_6rem_6rem_4rem] ${s.active ? "" : "bg-soft"}`}>
              <input type="hidden" name="id" value={s.id} />
              <ServiceFields s={s} />
              <div className="flex items-center justify-between gap-3 sm:col-span-4">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="active" defaultChecked={s.active} className="h-4 w-4 accent-[var(--accent)]" />
                  Bookable
                </label>
                <button className="btn-primary btn-sm">Save</button>
              </div>
            </form>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 mb-4 text-lg font-semibold">Add a service</h2>
      <form action={addService} className="card grid gap-3 sm:grid-cols-[1fr_6rem_6rem_4rem]">
        <ServiceFields />
        <div className="sm:col-span-4">
          <button className="btn-accent btn-sm">Add service</button>
        </div>
      </form>
    </div>
  );
}

function ServiceFields({ s }: { s?: Service }) {
  return (
    <>
      <div>
        <label className="label">Name</label>
        <input name="name" className="input" defaultValue={s?.name} placeholder="Skin Fade" required />
      </div>
      <div>
        <label className="label">Minutes</label>
        <input name="duration_min" type="number" min={5} max={480} step={5} className="input" defaultValue={s?.duration_min ?? 30} required />
      </div>
      <div>
        <label className="label">Price $</label>
        <input name="price" type="number" min={0} step={0.01} className="input" defaultValue={s ? s.price_cents / 100 : ""} required />
      </div>
      <div>
        <label className="label">Order</label>
        <input name="sort_order" type="number" className="input" defaultValue={s?.sort_order ?? 0} />
      </div>
      <div className="sm:col-span-4">
        <label className="label">Description</label>
        <input name="description" className="input" defaultValue={s?.description} placeholder="What's included" />
      </div>
    </>
  );
}
