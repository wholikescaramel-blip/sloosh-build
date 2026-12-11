"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/** Re-reads the server page every few seconds so the ledger stays live. */
export function LiveRefresh({ every = 5000 }: { every?: number }) {
  const router = useRouter();
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), every);
    return () => clearInterval(t);
  }, [on, every, router]);
  return (
    <button className="chip" onClick={() => setOn((v) => !v)} aria-pressed={on}>
      <span className={`h-1.5 w-1.5 rounded-full ${on ? "animate-pulse bg-accent" : "bg-muted"}`} />
      {on ? "Live" : "Paused"}
    </button>
  );
}
