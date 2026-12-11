"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { checkOriginality, publishSpace, type Originality } from "@/lib/actions";
import { fileToJpeg } from "@/components/media";

type Field = { key: string; label: string; type: "image" | "text" | "video"; placeholder?: string; optional?: boolean };
export type BuilderInitial = {
  name: string;
  category: string;
  description: string;
  kind: "image" | "video";
  inputs: Field[];
  promptTemplate: string;
  shotList: string[];
  outputCount: number;
  aspect: "square" | "wide";
  coverPrompt?: string;
  parentSpaceId: number | null;
  parentName?: string | null;
};

const bandCopy: Record<Originality["band"], { title: string; text: string; cls: string }> = {
  original: { title: "Original", text: "No earlier Space is close to this one. It earns the full fee.", cls: "chip-accent" },
  lineage: { title: "Close to an earlier Space", text: "It will be monetised, but 20% of its fee goes to the original creator through lineage.", cls: "chip-warn" },
  derivative: { title: "Derivative", text: "It is too close to an earlier Space, so it is blocked from monetisation (no creator fee).", cls: "chip-danger" },
};

export function SpaceBuilder(props: {
  initial: BuilderInitial;
  categories: string[];
  models: { id: string; label: string; base: number; listPrice: number }[];
  feeCap: number;
  tierName: string;
  costPerCredit: number;
  afterPublish?: (slug: string) => void;
  submitLabel?: string;
}) {
  const router = useRouter();
  const [s, setS] = useState(props.initial);
  const [model, setModel] = useState(props.models[0].id);
  const [fee, setFee] = useState(props.feeCap);
  const [cover, setCover] = useState<string | null>(null);
  const [orig, setOrig] = useState<Originality | null>(null);
  const [appealOpen, setAppealOpen] = useState(false);
  const [appeal, setAppeal] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [checking, startCheck] = useTransition();
  const m = props.models.find((x) => x.id === model)!;
  const feeCredits = Math.round(m.base * fee * 100) / 100;
  const maxOut = s.kind === "video" ? 6 : 4;
  const set = <K extends keyof BuilderInitial>(k: K, v: BuilderInitial[K]) => {
    setS((x) => ({ ...x, [k]: v }));
    if (k === "promptTemplate" || k === "shotList") setOrig(null);
  };
  const setField = (i: number, patch: Partial<Field>) => set("inputs", s.inputs.map((f, j) => (j === i ? { ...f, ...patch } : f)));

  const runCheck = () => startCheck(async () => setOrig(await checkOriginality(s.promptTemplate, s.shotList)));

  const publish = () =>
    start(async () => {
      setError(null);
      const r = await publishSpace({ ...s, model, feePct: fee, cover, appealReason: appealOpen ? appeal : null });
      if (!r.ok) return setError(r.error);
      if (props.afterPublish) props.afterPublish(r.slug);
      else router.push(`/s/${r.slug}`);
    });

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <div className="space-y-5">
        {s.parentName && (
          <div className="chip chip-accent">Remixing “{s.parentName}”: lineage is stored</div>
        )}
        <div className="card grid gap-4 p-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="label" htmlFor="b-name">Name</label>
            <input id="b-name" className="input" value={s.name} maxLength={60} onChange={(e) => set("name", e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="b-cat">Category</label>
            <select id="b-cat" className="input" value={s.category} onChange={(e) => set("category", e.target.value)}>
              {props.categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="b-kind">Output</label>
            <select
              id="b-kind"
              className="input"
              value={s.kind}
              onChange={(e) => {
                const kind = e.target.value as "image" | "video";
                setS((x) => ({ ...x, kind, aspect: kind === "video" ? "wide" : x.aspect, outputCount: Math.min(x.outputCount, kind === "video" ? 6 : 4), inputs: kind === "image" ? x.inputs.filter((f) => f.type !== "video") : x.inputs }));
              }}
            >
              <option value="image">Images</option>
              <option value="video">Animated clip from a video</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="label" htmlFor="b-desc">Description</label>
            <textarea id="b-desc" className="input min-h-20" maxLength={400} value={s.description} onChange={(e) => set("description", e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <span className="label">Cover image</span>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line-2 p-3 hover:border-accent">
              <div className="h-14 w-14 overflow-hidden rounded-lg bg-panel-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {cover && <img src={cover} alt="Cover" className="h-full w-full object-cover" />}
              </div>
              <span className="text-sm text-muted">{cover ? "Change cover" : "Upload a sample output, or leave empty and we draw one from your prompt"}</span>
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => e.target.files?.[0] && setCover(await fileToJpeg(e.target.files[0], 1024))} />
            </label>
          </div>
        </div>

        <div className="card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Input fields</h3>
            <button
              className="btn py-1.5"
              onClick={() => set("inputs", [...s.inputs, { key: `field${s.inputs.length + 1}`, label: "New field", type: "text" }])}
              disabled={s.inputs.length >= 4}
            >
              Add field
            </button>
          </div>
          {s.inputs.map((f, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2 md:grid-cols-[110px_1fr_120px_auto_auto]">
              <input className="input py-2 text-sm" aria-label="Key" value={f.key} onChange={(e) => setField(i, { key: e.target.value.replace(/[^a-z0-9_]/gi, "").toLowerCase() })} />
              <input className="input py-2 text-sm" aria-label="Label" value={f.label} onChange={(e) => setField(i, { label: e.target.value })} />
              <select className="input py-2 text-sm" aria-label="Type" value={f.type} onChange={(e) => setField(i, { type: e.target.value as Field["type"] })}>
                <option value="text">Text</option>
                <option value="image">Image</option>
                {s.kind === "video" && <option value="video">Video</option>}
              </select>
              <label className="flex items-center gap-1 text-xs text-muted">
                <input type="checkbox" checked={!!f.optional} onChange={(e) => setField(i, { optional: e.target.checked })} /> optional
              </label>
              <button className="btn px-3 py-1.5" aria-label="Remove field" onClick={() => set("inputs", s.inputs.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
          <p className="text-xs text-muted">Use each key in the prompt as {"{key}"}. Images and video frames are described by AI and that description fills the placeholder.</p>
        </div>

        <div className="card space-y-3 p-5">
          <label className="label" htmlFor="b-prompt">Prompt template</label>
          <textarea id="b-prompt" className="input min-h-32 font-mono text-sm" value={s.promptTemplate} maxLength={1200} onChange={(e) => set("promptTemplate", e.target.value)} />
          <div className="flex flex-wrap gap-1">
            {s.inputs.map((f) => (
              <button key={f.key} className="chip hover:text-text" onClick={() => set("promptTemplate", `${s.promptTemplate} {${f.key}}`)}>
                + {`{${f.key}}`}
              </button>
            ))}
          </div>
          {s.kind === "image" && (
            <>
              <label className="label" htmlFor="b-shots">Shot list (optional, one line per output)</label>
              <textarea id="b-shots" className="input min-h-24 text-sm" value={s.shotList.join("\n")} onChange={(e) => set("shotList", e.target.value.split("\n"))} />
            </>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="b-out">{s.kind === "video" ? "Frames per clip" : "Images per run"}</label>
              <input id="b-out" type="number" className="input" min={s.kind === "video" ? 2 : 1} max={maxOut} value={s.outputCount} onChange={(e) => set("outputCount", Math.max(1, Math.min(maxOut, Number(e.target.value) || 1)))} />
            </div>
            <div>
              <label className="label" htmlFor="b-aspect">Shape</label>
              <select id="b-aspect" className="input" value={s.aspect} onChange={(e) => set("aspect", e.target.value as "square" | "wide")}>
                <option value="square">Square</option>
                <option value="wide">Wide (16:9)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <div className="card space-y-3 p-5">
          <h3 className="font-semibold">Pricing</h3>
          <div>
            <label className="label" htmlFor="b-model">Model</label>
            <select id="b-model" className="input" value={model} onChange={(e) => setModel(e.target.value)}>
              {props.models.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </select>
            <p className="num mt-1 text-xs text-muted">
              ${m.listPrice.toFixed(4)} per image ÷ ${props.costPerCredit} = {m.base.toFixed(1)} base credits
            </p>
          </div>
          <div>
            <label className="label" htmlFor="b-fee">
              Creator fee: <span className="num text-text">{Math.round(fee * 100)}%</span> (your {props.tierName} cap is {Math.round(props.feeCap * 100)}%)
            </label>
            <input id="b-fee" type="range" min={0} max={props.feeCap} step={0.01} value={fee} onChange={(e) => setFee(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </div>
          <div className="num rounded-xl bg-panel-2 p-3 text-sm">
            Runner pays <b>{(m.base + feeCredits).toFixed(2)}</b> credits per image (incl. {feeCredits.toFixed(2)} fee) × {s.outputCount}
          </div>
        </div>

        <div className="card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Originality check</h3>
            <button className="btn py-1.5" onClick={runCheck} disabled={checking}>{checking ? "Checking…" : "Check"}</button>
          </div>
          {orig ? (
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <span className={`chip ${bandCopy[orig.band].cls}`}>{bandCopy[orig.band].title}</span>
                <span className="num text-xs text-muted">similarity {orig.score.toFixed(2)}</span>
              </div>
              <p className="text-muted">{bandCopy[orig.band].text}</p>
              {orig.original && (
                <p>
                  {orig.band === "derivative" ? "Derivative of " : "Closest: "}
                  <Link className="text-accent underline" href={`/s/${orig.original.slug}`} target="_blank">{orig.original.name}</Link>
                </p>
              )}
              {orig.band !== "original" &&
                (appealOpen ? (
                  <div className="space-y-2">
                    <textarea className="input min-h-16 text-sm" placeholder="Why is this original?" value={appeal} onChange={(e) => setAppeal(e.target.value)} />
                    <p className="text-xs text-muted">Your appeal is filed when you publish and shows as “Under review”.</p>
                  </div>
                ) : (
                  <button className="btn w-full py-1.5" onClick={() => setAppealOpen(true)}>Appeal</button>
                ))}
            </div>
          ) : (
            <p className="text-sm text-muted">Compares your prompt with every earlier Space (word-trigram similarity). Bands: 0.8+ derivative, 0.5–0.8 shares lineage, below 0.5 original.</p>
          )}
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}
        <button className="btn btn-primary w-full py-3" onClick={() => (orig ? publish() : startCheck(async () => setOrig(await checkOriginality(s.promptTemplate, s.shotList))))} disabled={pending || checking}>
          {pending ? "Publishing… (drawing the cover)" : orig ? props.submitLabel ?? "Publish Space" : "Check originality to publish"}
        </button>
      </aside>
    </div>
  );
}
