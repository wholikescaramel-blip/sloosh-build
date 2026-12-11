"use client";
import { useState } from "react";
import { Flipbook } from "@/components/Flipbook";
import { RunTag } from "@/components/RunPanel";

export type Gen = { batchId: string; at: string; outputs: { runId: string; image: string; qualified: boolean; reason: string | null; creditType: "free" | "bought"; creatorEarningUsd: number }[] };

export function SpaceTabs({ gens, overview, video, wide }: { gens: Gen[]; overview: React.ReactNode; video: boolean; wide: boolean }) {
  const [tab, setTab] = useState<"gens" | "overview">(gens.length ? "gens" : "overview");
  return (
    <section>
      <div className="mb-4 flex gap-1 border-b border-line">
        {(
          [
            ["gens", `Your generations${gens.length ? ` (${gens.length})` : ""}`],
            ["overview", "Overview"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === k ? "border-accent text-text" : "border-transparent text-muted hover:text-text"}`}>
            {l}
          </button>
        ))}
      </div>
      {tab === "overview" ? (
        overview
      ) : gens.length ? (
        <div className="space-y-6">
          {gens.map((g) => (
            <div key={g.batchId} className="space-y-2">
              <div className="text-xs text-muted">{new Date(g.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</div>
              {video && g.outputs.length > 1 && <Flipbook frames={g.outputs.map((o) => o.image)} />}
              <div className={`grid gap-2 ${video ? "grid-cols-3 md:grid-cols-6" : "grid-cols-2 md:grid-cols-4"}`}>
                {g.outputs.map((o) => (
                  <figure key={o.runId} className="overflow-hidden rounded-xl border border-line">
                    <a href={o.image} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={o.image} alt="Generated output" className={`w-full object-cover ${wide ? "aspect-video" : "aspect-square"}`} loading="lazy" />
                    </a>
                    {!video && (
                      <figcaption className="flex flex-wrap gap-1 p-2">
                        <RunTag o={o} />
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-line-2 p-8 text-center text-sm text-muted">Your results from this Space will appear here.</div>
      )}
    </section>
  );
}

export function CopyLink({ url, label }: { url: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <input readOnly value={url} className="input py-2 text-sm" onFocus={(e) => e.currentTarget.select()} aria-label={label} />
      <button
        className="btn shrink-0 py-2"
        onClick={async () => {
          try {
            if (navigator.share && /Mobi/.test(navigator.userAgent)) await navigator.share({ url });
            else await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {}
        }}
      >
        {copied ? "Copied" : "Share"}
      </button>
    </div>
  );
}
