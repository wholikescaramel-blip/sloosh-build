"use client";
import { useState } from "react";

type Tier = { name: string; feeCap: number; slooshCut: number };

/** "How you earn": move the sliders to see what one image and a month of runs pay. Same formula as the server. */
export function EarnExplainer(props: { base: number; lowestCreditValue: number; tiers: Tier[]; founding: boolean; minPayout: number }) {
  const [tierIdx, setTierIdx] = useState(0);
  const tier = props.tiers[tierIdx];
  const [fee, setFee] = useState(tier.feeCap);
  const [runs, setRuns] = useState(500);
  const f = Math.min(fee, tier.feeCap);
  const feeCredits = Math.round(props.base * f * 100) / 100;
  const cut = props.founding ? 0 : tier.slooshCut;
  const perFeeCredit = props.lowestCreditValue * (1 - cut);
  const perRun = feeCredits * perFeeCredit;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-1">
        {props.tiers.map((t, i) => (
          <button key={t.name} className={`chip ${i === tierIdx ? "border-accent text-text" : ""}`} onClick={() => { setTierIdx(i); setFee(t.feeCap); }}>
            {t.name} · cap {Math.round(t.feeCap * 100)}%
          </button>
        ))}
      </div>
      <div>
        <label className="label" htmlFor="ex-fee">Your fee: <span className="num text-text">{Math.round(f * 100)}%</span> of base credits</label>
        <input id="ex-fee" type="range" min={0} max={tier.feeCap} step={0.01} value={f} onChange={(e) => setFee(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
      </div>
      <div>
        <label className="label" htmlFor="ex-runs">Paid runs a month: <span className="num text-text">{runs.toLocaleString()}</span></label>
        <input id="ex-runs" type="range" min={0} max={5000} step={50} value={runs} onChange={(e) => setRuns(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
      </div>
      <div className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
        <div className="bg-panel-2 p-4">
          <div className="text-xs text-muted">Runner pays per image</div>
          <div className="num mt-1 text-xl font-bold">{(props.base + feeCredits).toFixed(2)} cr</div>
          <div className="num text-xs text-muted">{props.base.toFixed(1)} base + {feeCredits.toFixed(2)} your fee</div>
        </div>
        <div className="bg-panel-2 p-4">
          <div className="text-xs text-muted">You earn per paid image</div>
          <div className="num mt-1 text-xl font-bold">${perRun.toFixed(4)}</div>
          <div className="num text-xs text-muted">{feeCredits.toFixed(2)} × ${perFeeCredit.toFixed(4)}</div>
        </div>
        <div className="bg-panel-2 p-4">
          <div className="text-xs text-muted">A month at this pace</div>
          <div className="num mt-1 text-xl font-bold text-accent">${(perRun * runs).toFixed(2)}</div>
          <div className="text-xs text-muted">paid runs only</div>
        </div>
      </div>
      <ul className="space-y-1.5 text-sm text-muted">
        <li>· Each fee credit is valued at ${props.lowestCreditValue}, the lowest price a Sloosh credit sells for. You get {Math.round((1 - tier.slooshCut) * 100)}% of that (${(props.lowestCreditValue * (1 - tier.slooshCut)).toFixed(4)}) and Sloosh keeps {Math.round(tier.slooshCut * 100)}%.</li>
        {props.founding && <li className="text-accent">· Founding creator: Sloosh waives its cut for now, so you get the full ${props.lowestCreditValue} per fee credit.</li>}
        <li>· Runs paid with free starter credits raise your score and rank but pay $0.</li>
        <li>· Your own runs never count. Earnings wait 10 minutes as Pending, then become Available. Payouts open at ${props.minPayout.toFixed(2)}{props.minPayout < 1 ? " (demo setting; $1 at launch)" : ""}.</li>
      </ul>
    </div>
  );
}
