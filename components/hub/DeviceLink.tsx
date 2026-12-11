"use client";
import { useEffect, useState } from "react";
import { CopyLink } from "@/components/SpaceTabs";

/** Shows the private creator link (hidden until asked, so it isn't on screen during a demo). */
export function DeviceLink({ url }: { url: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  return (
    <>
      <button className="btn" onClick={() => setOpen(true)}>Use on another device</button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Private creator link" className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur" onClick={() => setOpen(false)}>
          <div className="card w-full max-w-md space-y-3 p-5" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold">Private creator link</h2>
            <p className="text-sm text-muted">Open this link on another phone or laptop to use the Creator Hub there. Anyone with it can act as the creator, so share it only with your team.</p>
            <CopyLink url={url} label="Private creator link" />
            <button className="btn w-full" onClick={() => setOpen(false)}>Close</button>
          </div>
        </div>
      )}
    </>
  );
}
