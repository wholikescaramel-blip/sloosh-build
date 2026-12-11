"use client";
import { useState } from "react";
import Link from "next/link";

export type LbSpace = { id: number; slug: string; name: string; category: string; cover: string | null; creator: string };
export type LbRow = { id: number; position: number; score: number; qualifiedRuns: number; repeatRate: number; distinct: number };
export type LbCreator = { id: number; name: string; handle: string; avatar: string | null; score: number; runners: number; tier: string };

export function Leaderboards({
  boards,
  spaces,
  creators,
  categories,
  repeatLabel,
}: {
  boards: Record<"trending" | "all", Record<string, LbRow[]>>;
  spaces: LbSpace[];
  creators: LbCreator[];
  categories: string[];
  repeatLabel: string;
}) {
  const [tab, setTab] = useState<"trending" | "all" | "creators">("trending");
  const [cat, setCat] = useState("All");
  const byId = new Map(spaces.map((s) => [s.id, s]));
  const rows = tab === "creators" ? [] : boards[tab][cat] ?? [];
  return (
    <section className="card p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["trending", "Trending · 7 days"],
            ["all", "All-time"],
            ["creators", "Top creators · 30 days"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 text-sm ${tab === k ? "bg-accent font-semibold text-accent-ink" : "text-muted hover:text-text"}`}>
            {l}
          </button>
        ))}
        {tab !== "creators" && (
          <div className="ml-auto flex gap-1">
            {["All", ...categories].map((c) => (
              <button key={c} onClick={() => setCat(c)} className={`chip ${cat === c ? "border-accent text-text" : ""}`}>
                {c}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4">
        {tab === "creators" ? (
          creators.length ? (
            <ol className="divide-y divide-line">
              {creators.map((c, i) => (
                <li key={c.id} className="flex items-center gap-3 py-3">
                  <span className="num w-6 text-muted">{i + 1}</span>
                  <Avatar src={c.avatar} name={c.name} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{c.name}</div>
                    <div className="text-xs text-muted">@{c.handle} · {c.tier}</div>
                  </div>
                  <div className="text-right">
                    <div className="num font-semibold">{c.score}</div>
                    <div className="text-xs text-muted">score · {c.runners} runners</div>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <Empty text="No creator has a qualified run in the last 30 days yet." />
          )
        ) : rows.length ? (
          <ol className="divide-y divide-line">
            {rows.map((r) => {
              const s = byId.get(r.id);
              if (!s) return null;
              return (
                <li key={r.id}>
                  <Link href={`/s/${s.slug}`} className="flex items-center gap-3 py-3 hover:opacity-90">
                    <span className={`num w-6 font-semibold ${r.position === 1 ? "text-accent" : "text-muted"}`}>{r.position}</span>
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-panel-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {s.cover && <img src={s.cover} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{s.name}</div>
                      <div className="text-xs text-muted">{s.category} · by {s.creator}</div>
                    </div>
                    <div className="text-right">
                      <div className="num font-semibold">{r.score.toFixed(1)}</div>
                      <div className="num text-xs text-muted">
                        {r.qualifiedRuns} runs · {Math.round(r.repeatRate * 100)}% repeat
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ol>
        ) : (
          <Empty text="No Space has passed the entry gate yet: 10 qualified runs from 5 different runners in 30 days." />
        )}
      </div>
      <p className="mt-4 border-t border-line pt-3 text-sm text-muted">
        Spaces rise when different people keep coming back to them. <span className="opacity-70">({repeatLabel})</span>
      </p>
    </section>
  );
}

export function Avatar({ src, name, size = 36 }: { src: string | null; name: string; size?: number }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="grid shrink-0 place-items-center rounded-full bg-panel-2 text-sm font-semibold" style={{ width: size, height: size }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="rounded-xl border border-dashed border-line-2 p-6 text-center text-sm text-muted">{text}</div>;
}
