"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { NumberTicker } from "@/components/magic/NumberTicker";

type Recent = { image: string; name: string; slug: string };

/** Race to 1,000: total qualified runs across all Spaces, refreshed live every few seconds. */
export function LiveHero({ initialTotal, initialRecent }: { initialTotal: number; initialRecent: Recent[] }) {
  const [total, setTotal] = useState(initialTotal);
  const [recent, setRecent] = useState(initialRecent);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const r = await fetch("/api/race", { cache: "no-store" });
        const d = (await r.json()) as { total: number; recent: Recent[] };
        if (!alive) return;
        setTotal(d.total);
        if (d.recent.length) setRecent(d.recent);
      } catch {}
    };
    const t = setInterval(tick, 4000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  const pct = Math.min(100, (total / 1000) * 100);
  return (
    <section className="relative overflow-hidden rounded-[24px] border border-line bg-panel">
      <div className="dots pointer-events-none absolute inset-0" />
      <div className="relative grid gap-8 p-6 md:grid-cols-[1.2fr_1fr] md:p-10">
        <div>
          <span className="chip chip-accent">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" /> Live
          </span>
          <h1 className="display mt-4 text-4xl md:text-6xl">Race to 1,000 runs</h1>
          <p className="mt-3 max-w-md text-muted">
            Every qualified run of a creator&apos;s Space counts. Pick a Space, upload a photo or clip, and watch the number move.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="#spaces" className="btn btn-primary">Run a Space</Link>
            <Link href="/ledger" className="btn">See where the money goes</Link>
          </div>
        </div>
        <div className="flex flex-col justify-end">
          <div className="display text-7xl text-accent md:text-8xl">
            <NumberTicker value={total} />
          </div>
          <div className="mt-1 text-sm text-muted">
            qualified runs of <span className="num text-text">1,000</span>
          </div>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-panel-2" role="progressbar" aria-valuenow={total} aria-valuemin={0} aria-valuemax={1000}>
            <motion.div className="h-full rounded-full bg-accent" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.38 }} />
          </div>
        </div>
      </div>
      {recent.length > 0 ? (
        <div className="relative overflow-hidden border-t border-line py-3">
          <div className="marquee">
            {[...recent, ...recent].map((r, i) => (
              <Link key={i} href={`/s/${r.slug}`} className="block h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-line md:h-24 md:w-24" title={r.name}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.image} alt={`Recent generation from ${r.name}`} className="h-full w-full object-cover" loading="lazy" />
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <div className="relative border-t border-line px-6 py-4 text-sm text-muted md:px-10">Recent generations will scroll here once people start running Spaces.</div>
      )}
    </section>
  );
}
