import Link from "next/link";
import { runPrice } from "@/lib/econ";

export type CardSpace = {
  slug: string;
  name: string;
  category: string;
  cover: string | null;
  aspect: "square" | "wide";
  creator: string;
  runs: number;
  ranked: boolean;
  position: number | null;
  base: number;
  feePct: number;
  kind: "image" | "video";
  outputs: number;
};

export function SpaceCard({ s }: { s: CardSpace }) {
  const price = runPrice(s.base, s.feePct);
  return (
    <Link href={`/s/${s.slug}`} className="group card block overflow-hidden transition-transform duration-200 hover:-translate-y-0.5">
      <div className={`relative overflow-hidden bg-panel-2 ${s.aspect === "wide" ? "aspect-video" : "aspect-square"}`}>
        {s.cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={s.cover} alt={`Sample output of ${s.name}`} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" loading="lazy" />
        ) : (
          <div className="shimmer h-full w-full" />
        )}
        <div className="absolute left-3 top-3 flex gap-1.5">
          <span className="chip border-none bg-black/60 text-text backdrop-blur">{s.category}</span>
          {s.kind === "video" && <span className="chip border-none bg-black/60 text-text backdrop-blur">Video</span>}
        </div>
        <div className="absolute right-3 top-3">
          {s.ranked && s.position ? (
            <span className="chip chip-accent bg-black/70 backdrop-blur">#{s.position}</span>
          ) : (
            <span className="chip border-none bg-black/60 text-text backdrop-blur">New, not yet ranked</span>
          )}
        </div>
      </div>
      <div className="flex items-end gap-3 p-4">
        <div className="min-w-0 flex-1">
          <div className="truncate text-lg font-semibold tracking-tight">{s.name}</div>
          <div className="truncate text-sm text-muted">by {s.creator}</div>
        </div>
        <div className="text-right">
          <div className="num text-sm font-semibold">{(price.total * s.outputs).toFixed(2)} cr</div>
          <div className="num text-xs text-muted">{s.runs.toLocaleString()} runs</div>
        </div>
      </div>
    </Link>
  );
}
