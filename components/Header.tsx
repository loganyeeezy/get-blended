import Link from "next/link";
import { getCurrentUser } from "@/lib/data";
import { SHOP } from "@/lib/config";
import { logout } from "@/app/(auth)/actions";

export default async function Header() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-background/90 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <span className="inline-block h-3 w-3 rounded-full bg-accent" aria-hidden />
          {SHOP.name}
        </Link>
        <div className="flex items-center gap-1 text-sm sm:gap-2">
          {user ? (
            <>
              {user.profile.is_admin && (
                <Link href="/admin" className="rounded-full px-3 py-1.5 font-medium hover:bg-soft">
                  Admin
                </Link>
              )}
              <Link href="/account" className="rounded-full px-3 py-1.5 font-medium hover:bg-soft">
                My bookings
              </Link>
              <form action={logout}>
                <button className="rounded-full px-3 py-1.5 font-medium text-muted hover:bg-soft hover:text-foreground">
                  Log out
                </button>
              </form>
            </>
          ) : (
            <Link href="/login" className="rounded-full px-3 py-1.5 font-medium hover:bg-soft">
              Log in
            </Link>
          )}
          <Link href="/book" className="btn-primary btn-sm ml-1">
            Book now
          </Link>
        </div>
      </nav>
    </header>
  );
}
