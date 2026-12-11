"use client";
import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import { framesToWebm } from "@/components/media";

/** Plays generated frames as a short animated clip, and offers a WebM download made in the browser. */
export function Flipbook({ frames, fps = 3 }: { frames: string[]; fps?: number }) {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [making, setMaking] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!playing || reduce) return;
    const t = setInterval(() => setI((x) => (x + 1) % frames.length), 1000 / fps);
    return () => clearInterval(t);
  }, [playing, frames.length, fps, reduce]);

  async function download() {
    setMaking(true);
    try {
      const blob = await framesToWebm(frames, fps);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "blocky-world.webm";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } finally {
      setMaking(false);
    }
  }

  return (
    <div className="card overflow-hidden">
      <div className="relative aspect-video bg-black">
        {frames.map((f, k) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={f} src={f} alt={`Frame ${k + 1}`} className="absolute inset-0 h-full w-full object-cover transition-opacity duration-200" style={{ opacity: k === i ? 1 : 0 }} />
        ))}
        <span className="chip absolute left-3 top-3 border-none bg-black/60 text-text">Stylised frame sequence · {frames.length} frames</span>
      </div>
      <div className="flex items-center gap-2 p-3">
        <button className="btn py-1.5" onClick={() => setPlaying((p) => !p)}>{playing ? "Pause" : "Play"}</button>
        <span className="num text-xs text-muted">Frame {i + 1} / {frames.length}</span>
        <button className="btn ml-auto py-1.5" onClick={download} disabled={making}>{making ? "Making clip…" : "Download clip"}</button>
      </div>
    </div>
  );
}
