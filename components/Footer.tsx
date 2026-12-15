import { SHOP } from "@/lib/config";

export default function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-semibold text-foreground">{SHOP.name}</span> ·{" "}
          {SHOP.address} · Pay in person
        </p>
        <p className="font-medium text-foreground">Made for MIS325</p>
      </div>
    </footer>
  );
}
