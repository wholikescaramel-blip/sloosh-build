"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useGuest } from "@/components/GuestProvider";

const links = [
  { href: "/", label: "Discover" },
  { href: "/wallet", label: "Wallet" },
  { href: "/ledger", label: "Money" },
  { href: "/rules", label: "Rules" },
];

export function Nav({ creator }: { creator: { name: string | null; onboarded: boolean } | null }) {
  const path = usePathname();
  const g = useGuest();
  const creatorHref = creator ? (creator.onboarded ? "/hub" : "/onboarding") : "/login";
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent text-[13px] font-black text-accent-ink">S</span>
            <span>Sloosh Creators</span>
            <span className="chip hidden sm:inline-flex">prototype</span>
          </Link>
          <nav className="ml-4 hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className={`rounded-lg px-3 py-1.5 text-sm ${active(l.href) ? "bg-panel-2 text-text" : "text-muted hover:text-text"}`}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/wallet" className="chip num" title="Your credits">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              {g.ready ? (g.free + g.bought).toFixed(2) : "…"} credits
            </Link>
            <Link href={creatorHref} className={`btn hidden py-1.5 md:inline-flex ${active("/hub") || active("/build") ? "border-accent" : ""}`}>
              {creator ? "Creator Hub" : "Creator sign in"}
            </Link>
          </div>
        </div>
      </header>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {[...links, { href: creatorHref, label: creator ? "Hub" : "Creator" }].map((l) => (
          <Link key={l.label} href={l.href} className={`py-3 text-center text-xs ${active(l.href) ? "text-accent" : "text-muted"}`}>
            {l.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
