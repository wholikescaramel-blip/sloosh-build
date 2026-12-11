"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useGuest } from "@/components/GuestProvider";
import { fileToJpeg, videoFrames } from "@/components/media";
import { Flipbook } from "@/components/Flipbook";
import { rateBatch } from "@/lib/actions";

type Field = { key: string; label: string; type: "image" | "text" | "video"; placeholder?: string; optional?: boolean };
type Output = {
  runId: string;
  image: string;
  frame: number;
  qualified: boolean;
  reason: string | null;
  creditType: "free" | "bought";
  creditsBase: number;
  creditsFee: number;
  creatorEarningUsd: number;
};

export function RunPanel(props: {
  slug: string;
  kind: "image" | "video";
  aspect: "square" | "wide";
  fields: Field[];
  outputs: number;
  base: number;
  fee: number;
  feePct: number;
  monetised: boolean;
  listPrice: number;
  costPerCredit: number;
  modelLabel: string;
  isOwner: boolean;
}) {
  const router = useRouter();
  const guest = useGuest();
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [images, setImages] = useState<Record<string, string>>({});
  const [frames, setFrames] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [prep, setPrep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ batchId: string; outputs: Output[]; failed: number; skippedForCredits: number; askRating: boolean } | null>(null);
  const [rated, setRated] = useState(false);
  const [showMath, setShowMath] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [count, setCount] = useState(props.outputs);

  const per = Math.round((props.base + props.fee) * 100) / 100;
  const total = per * props.outputs;
  const feeTotal = props.fee * props.outputs;
  const balance = guest.free + guest.bought;
  const enough = balance >= per;

  async function onImage(key: string, f: File | undefined) {
    if (!f) return;
    setError(null);
    try {
      setImages((x) => ({ ...x, [key]: "" }));
      const d = await fileToJpeg(f);
      setImages((x) => ({ ...x, [key]: d }));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function onVideo(f: File | undefined) {
    if (!f) return;
    setError(null);
    setPrep("Taking frames from your video…");
    try {
      setFrames(await videoFrames(f, props.outputs));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPrep(null);
    }
  }

  const missing = props.fields.some((f) => !f.optional && (f.type === "text" ? !(texts[f.key] ?? "").trim() : f.type === "image" ? !images[f.key] : frames.length < 2));

  async function post(body: object) {
    const r = await fetch("/api/generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error ?? "Something went wrong"), { status: r.status });
    return d;
  }

  async function generate() {
    setBusy(true);
    setError(null);
    setResult(null);
    setRated(false);
    setStage("Reading your upload…");
    try {
      const prep: { batchId: string; count: number } = await post({ slug: props.slug, texts, images, frames });
      setCount(prep.count);
      const res = { batchId: prep.batchId, outputs: [] as Output[], failed: 0, skippedForCredits: 0, askRating: false };
      setResult({ ...res });
      for (let i = 0; i < prep.count; i++) {
        setStage(`Drawing image ${i + 1} of ${prep.count}…`);
        try {
          const d: { output: Output; balance: { free: number; bought: number }; askRating: boolean } = await post({ batchId: prep.batchId, index: i });
          res.outputs.push(d.output);
          res.askRating ||= d.askRating;
          guest.setBalance(d.balance.free, d.balance.bought);
        } catch (e) {
          if ((e as { status?: number }).status === 402) {
            res.skippedForCredits = prep.count - i;
            setResult({ ...res, outputs: [...res.outputs] });
            break;
          }
          res.failed++;
        }
        setResult({ ...res, outputs: [...res.outputs] });
      }
      if (!res.outputs.length) setError(res.skippedForCredits ? "Not enough credits. Top up in your wallet." : "The image service is busy right now. Nothing was charged; please try again in a minute.");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setResult(null);
    } finally {
      setBusy(false);
      setStage(null);
    }
  }

  const tile = props.aspect === "wide" ? "aspect-video" : "aspect-square";

  return (
    <div className="space-y-5">
      <div className="card space-y-4 p-4 md:p-5">
        {props.fields.map((f) => (
          <div key={f.key}>
            <label className="label" htmlFor={`f-${f.key}`}>
              {f.label}
              {f.optional ? " (optional)" : ""}
            </label>
            {f.type === "text" ? (
              <input id={`f-${f.key}`} className="input" placeholder={f.placeholder} maxLength={300} value={texts[f.key] ?? ""} onChange={(e) => setTexts((x) => ({ ...x, [f.key]: e.target.value }))} />
            ) : f.type === "image" ? (
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line-2 p-3 hover:border-accent">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-panel-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {images[f.key] ? <img src={images[f.key]} alt="Your upload" className="h-full w-full object-cover" /> : images[f.key] === "" ? <div className="shimmer h-full w-full" /> : null}
                </div>
                <span className="text-sm text-muted">{images[f.key] ? "Change photo" : "Tap to add a photo"}</span>
                <input id={`f-${f.key}`} type="file" accept="image/*" className="sr-only" onChange={(e) => onImage(f.key, e.target.files?.[0])} />
              </label>
            ) : (
              <label className="block cursor-pointer rounded-xl border border-dashed border-line-2 p-3 hover:border-accent">
                <div className="flex items-center gap-2 text-sm text-muted">{prep ?? (frames.length ? `${frames.length} frames ready · change video` : "Tap to add a short video (MP4 works best)")}</div>
                {frames.length > 0 && (
                  <div className="mt-3 grid grid-cols-6 gap-1.5">
                    {frames.map((fr, i) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={i} src={fr} alt={`Frame ${i + 1}`} className="aspect-video w-full rounded object-cover" />
                    ))}
                  </div>
                )}
                <input id={`f-${f.key}`} type="file" accept="video/*" className="sr-only" onChange={(e) => onVideo(e.target.files?.[0])} />
              </label>
            )}
          </div>
        ))}

        <div className={busy ? "beam rounded-[14px]" : ""}>
          <button className="btn btn-primary w-full py-3.5 text-base" disabled={busy || missing || !guest.ready || !enough || !!prep} onClick={generate}>
            {busy ? (
              stage ?? "Generating…"
            ) : (
              <span className="num">
                Generate · {total.toFixed(2)} credits
                {props.fee > 0 ? <span className="font-normal opacity-75"> (incl. {feeTotal.toFixed(2)} creator fee)</span> : null}
              </span>
            )}
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span className="num">
            {props.outputs} {props.kind === "video" ? "frames" : props.outputs === 1 ? "image" : "images"} × {per.toFixed(2)} credits · each image is one run
          </span>
          <button type="button" className="underline decoration-dotted underline-offset-4 hover:text-text" onClick={() => setShowMath((v) => !v)} aria-expanded={showMath}>
            How is this priced?
          </button>
        </div>
        <AnimatePresence>
          {showMath && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
              <div className="num space-y-1 rounded-xl bg-panel-2 p-3 text-xs text-muted">
                <div>
                  Base: {props.modelLabel} list price ${props.listPrice.toFixed(4)} ÷ ${props.costPerCredit} model cost per credit = {(props.listPrice / props.costPerCredit).toFixed(3)} → rounded up to{" "}
                  <b className="text-text">{props.base.toFixed(1)} credits</b>
                </div>
                <div>
                  Creator fee: {Math.round(props.feePct * 100)}% × {props.base.toFixed(1)} = <b className="text-text">{props.fee.toFixed(2)} credits</b>
                  {!props.monetised && " (this Space is not monetised)"}
                </div>
                <div>
                  Per image: <b className="text-text">{per.toFixed(2)} credits</b>. A failed image costs nothing.
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {!enough && guest.ready && (
          <p className="text-sm text-warn">
            You have {balance.toFixed(2)} credits. <a className="underline" href="/wallet">Top up in your wallet</a> to keep running.
          </p>
        )}
        {props.isOwner && <p className="text-xs text-warn">This is your Space: your own runs show as “Your own run: not counted” and earn nothing.</p>}
        {error && <p className="text-sm text-danger">{error}</p>}
      </div>

      {(busy || result) && (
        <div className="space-y-3">
          {result ? (
            <>
              {props.kind === "video" && !busy && result.outputs.length > 1 && <Flipbook frames={result.outputs.map((o) => o.image)} />}
              <div className={`grid gap-3 ${props.kind === "video" ? "grid-cols-3" : "grid-cols-2"}`}>
                {result.outputs.map((o) => (
                  <motion.figure key={o.runId} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden rounded-xl border border-line">
                    <a href={o.image} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={o.image} alt={`Output ${o.frame + 1}`} className={`w-full object-cover ${tile}`} />
                    </a>
                    <figcaption className="flex flex-wrap gap-1 p-2">
                      <RunTag o={o} />
                    </figcaption>
                  </motion.figure>
                ))}
                {busy && Array.from({ length: Math.max(0, count - result.outputs.length - result.failed) }).map((_, i) => <div key={`s${i}`} className={`shimmer rounded-xl ${tile}`} />)}
              </div>
              {busy && <p className="text-xs text-muted">Images arrive one at a time. You are only charged for images that appear. On the free image model a full run can take a few minutes.</p>}
              {(result.failed > 0 || result.skippedForCredits > 0) && (
                <p className="text-sm text-muted">
                  {result.failed > 0 && `${result.failed} image(s) failed and were not charged. `}
                  {result.skippedForCredits > 0 && `${result.skippedForCredits} image(s) skipped: not enough credits.`}
                </p>
              )}
              {result.askRating && !rated && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card flex items-center justify-between gap-3 p-4">
                  <span className="text-sm">Was this result useful?</span>
                  <div className="flex gap-2">
                    {[true, false].map((up) => (
                      <button
                        key={String(up)}
                        className="btn px-4"
                        aria-label={up ? "Thumbs up" : "Thumbs down"}
                        onClick={async () => {
                          await rateBatch(result.batchId, up);
                          setRated(true);
                          router.refresh();
                        }}
                      >
                        {up ? "👍" : "👎"}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
              {rated && <p className="text-sm text-muted">Thanks, noted.</p>}
            </>
          ) : (
            <div className={`grid gap-3 ${props.kind === "video" ? "grid-cols-3" : "grid-cols-2"}`}>
              {Array.from({ length: props.outputs }).map((_, i) => (
                <div key={i} className={`shimmer rounded-xl ${tile}`} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function RunTag({ o }: { o: { qualified: boolean; reason: string | null; creditType: "free" | "bought"; creatorEarningUsd: number } }) {
  if (!o.qualified) return <span className="chip chip-warn">{o.reason ?? "Not counted"}</span>;
  return (
    <>
      <span className="chip chip-accent">Qualified</span>
      <span className="chip num">{o.creditType === "bought" ? `Creator +$${o.creatorEarningUsd.toFixed(4)}` : "Free credits: pays $0"}</span>
    </>
  );
}
