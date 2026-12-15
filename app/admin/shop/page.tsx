import { getShopSettings } from "@/lib/data";
import Notice, { param } from "@/components/Notice";
import { saveShopSettings } from "../actions";

export default async function AdminShop({ searchParams }: PageProps<"/admin/shop">) {
  const sp = await searchParams;
  const { location } = await getShopSettings();

  return (
    <div className="max-w-xl">
      <Notice ok={param(sp.ok)} error={param(sp.error)} />
      <h2 className="mb-1 text-lg font-semibold">Location</h2>
      <p className="mb-4 text-sm text-muted">
        Optional. Shown at the top of the home page, e.g. &ldquo;Pullman, WA&rdquo; or a street address. Leave it
        blank to show no location.
      </p>
      <form action={saveShopSettings} className="space-y-3">
        <input
          name="location"
          defaultValue={location}
          maxLength={120}
          className="input"
          placeholder="No location shown"
          aria-label="Location"
        />
        <button className="btn-primary">Save</button>
      </form>
    </div>
  );
}
