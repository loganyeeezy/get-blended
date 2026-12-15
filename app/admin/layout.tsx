import { requireAdmin } from "@/lib/data";
import AdminTabs from "./AdminTabs";

export const metadata = { title: "Admin | Get Blended" };

// Only the barber (profiles.is_admin = true) gets past this layout.
// The database enforces the same rule for every write.
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <p className="eyebrow">Barber admin</p>
      <h1 className="h2 mt-2 mb-6">Run the shop</h1>
      <AdminTabs />
      <div className="pt-8">{children}</div>
    </div>
  );
}
