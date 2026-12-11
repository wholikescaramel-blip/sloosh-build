"use client";
import { useState, useTransition } from "react";
import { appealOriginality, updateFee } from "@/lib/actions";

export function FeeEditor({ spaceId, fee, cap, disabled }: { spaceId: number; fee: number; cap: number; disabled: boolean }) {
  const [v, setV] = useState(Math.min(fee, cap));
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  if (disabled) return <span className="text-muted">0% (not monetised)</span>;
  return (
    <div className="flex items-center gap-2">
      <input
        type="range"
        min={0}
        max={cap}
        step={0.01}
        value={v}
        aria-label="Creator fee"
        className="w-20 accent-[var(--accent)]"
        onChange={(e) => {
          setV(Number(e.target.value));
          setSaved(false);
        }}
        onPointerUp={() => start(async () => { await updateFee(spaceId, v); setSaved(true); })}
        onKeyUp={() => start(async () => { await updateFee(spaceId, v); setSaved(true); })}
      />
      <span className="num w-9">{Math.round(v * 100)}%</span>
      <span className="w-10 text-xs text-muted">{pending ? "…" : saved ? "saved" : ""}</span>
    </div>
  );
}

export function AppealButton({ spaceId, status }: { spaceId: number; status: string | null }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [st, setSt] = useState(status);
  const [pending, start] = useTransition();
  if (st) return <span className="chip chip-warn">Under review</span>;
  if (!open) return <button className="btn px-2.5 py-1 text-xs" onClick={() => setOpen(true)}>Appeal</button>;
  return (
    <div className="flex min-w-48 flex-col gap-1">
      <input className="input py-1.5 text-xs" placeholder="Why is this original?" value={reason} onChange={(e) => setReason(e.target.value)} />
      <button
        className="btn px-2.5 py-1 text-xs"
        disabled={pending}
        onClick={() => start(async () => { const r = await appealOriginality(spaceId, reason); if (r.ok) setSt("under_review"); })}
      >
        Send appeal
      </button>
    </div>
  );
}
