import { createClient } from "@/lib/supabase/server";
import { galleryUrl } from "@/lib/data";
import Notice, { param } from "@/components/Notice";
import { deletePhoto, uploadPhoto } from "../actions";
import type { GalleryPhoto } from "@/lib/types";

export default async function AdminGallery({ searchParams }: PageProps<"/admin/gallery">) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("gallery_photos").select("*").order("created_at", { ascending: false });
  const photos = (data ?? []) as GalleryPhoto[];

  return (
    <div>
      <Notice ok={param(sp.ok)} error={param(sp.error)} />
      <form action={uploadPhoto} className="card flex flex-wrap items-end gap-3">
        <div className="min-w-[14rem] flex-1">
          <label className="label" htmlFor="photo">Photo (JPG, PNG or WebP, under 5 MB)</label>
          <input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif" required className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-foreground file:px-4 file:py-2 file:text-sm file:font-semibold file:text-background" />
        </div>
        <div className="min-w-[12rem] flex-1">
          <label className="label" htmlFor="caption">Caption</label>
          <input id="caption" name="caption" className="input" placeholder="Low taper fade" maxLength={200} />
        </div>
        <button className="btn-accent">Upload</button>
      </form>

      {photos.length === 0 ? (
        <p className="mt-8 text-sm text-muted">No photos yet. Uploads show on the home page.</p>
      ) : (
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {photos.map((p) => (
            <li key={p.id} className="overflow-hidden rounded-2xl border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={galleryUrl(p.storage_path)} alt={p.caption || "Haircut"} className="aspect-square w-full object-cover" />
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <p className="truncate text-xs text-muted">{p.caption || "No caption"}</p>
                <form action={deletePhoto}>
                  <input type="hidden" name="id" value={p.id} />
                  <button className="text-xs font-semibold text-muted hover:text-accent">Delete</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
