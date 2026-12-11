"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { NumberTicker } from "@/components/magic/NumberTicker";
import { burst } from "@/components/magic/Confetti";
import { requestPayout } from "@/lib/actions";

const money = (n: number) => `$${n.toFixed(n < 1 ? 4 : 2)}`;

export function PayoutCard({ available, pending, lifetime, min, name, handle }: { available: number; pending: number; lifetime: number; min: number; name: string; handle: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [done, setDone] = useState<{ amount: number; at: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Pending turns Available after the hold; refresh so the numbers move without a reload.
  useEffect(() => {
    if (pending <= 0) return;
    const t = setInterval(() => router.refresh(), 30_000);
    return () => clearInterval(t);
  }, [pending, router]);

  return (
    <>
      <div className="card flex h-full flex-col justify-between gap-4 p-5 md:p-6">
        <div>
          <div className="text-sm text-muted">Available to pay out</div>
          <div className="display mt-2 text-5xl text-accent md:text-6xl">
            <NumberTicker value={available} decimals={2} prefix="$" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-muted">Pending (10 min hold)</div>
            <div className="num text-lg font-semibold">
              <NumberTicker value={pending} decimals={4} prefix="$" />
            </div>
          </div>
          <div>
            <div className="text-muted">Lifetime earned</div>
            <div className="num text-lg font-semibold">
              <NumberTicker value={lifetime} decimals={4} prefix="$" />
            </div>
          </div>
        </div>
        <div>
          <button
            className="btn btn-primary w-full"
            disabled={busy || available < min}
            onClick={() =>
              start(async () => {
                setError(null);
                const r = await requestPayout();
                if (!r.ok) return setError(r.error);
                setDone({ amount: r.amount, at: r.at });
                burst();
                router.refresh();
              })
            }
          >
            {busy ? "Requesting…" : available >= min ? `Request payout · ${money(available)}` : `Payouts open at $${min.toFixed(2)}`}
          </button>
          {available < min && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-panel-2">
              <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (available / min) * 100)}%` }} />
            </div>
          )}
          {error && <p className="mt-2 text-sm text-danger">{error}</p>}
          <p className="mt-2 text-xs text-muted">
            Demo payout: recorded in the ledger, no money moves.{min < 1 ? ` Demo minimum $${min.toFixed(2)} (launch: $1.00).` : ""}
          </p>
        </div>
      </div>
      <AnimatePresence>{done && <Celebration amount={done.amount} at={done.at} name={name} handle={handle} onClose={() => setDone(null)} />}</AnimatePresence>
    </>
  );
}

function Celebration({ amount, at, name, handle, onClose }: { amount: number; at: string; name: string; handle: string; onClose: () => void }) {
  const date = new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  function download() {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1350;
    const g = c.getContext("2d")!;
    g.fillStyle = "#0B0B0F";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "rgba(255,255,255,0.08)";
    for (let x = 30; x < c.width; x += 44) for (let y = 30; y < c.height; y += 44) g.fillRect(x, y, 2, 2);
    g.fillStyle = "#C6FF3D";
    g.font = "800 64px system-ui, sans-serif";
    g.fillText("Sloosh Creators", 80, 160);
    g.fillStyle = "#8A8A96";
    g.font = "500 40px system-ui, sans-serif";
    g.fillText("I just got paid for my AI workflows", 80, 520);
    g.fillStyle = "#F5F5F7";
    g.font = `800 ${amount < 1 ? 170 : 220}px system-ui, sans-serif`;
    g.fillText(money(amount), 70, 760);
    g.font = "500 44px system-ui, sans-serif";
    g.fillText(`${name}${handle ? `  @${handle}` : ""}`, 80, 1120);
    g.fillStyle = "#8A8A96";
    g.font = "400 36px system-ui, sans-serif";
    g.fillText(`${date} · prototype, demo payout`, 80, 1190);
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = "sloosh-payout.png";
    a.click();
  }

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Payout requested"
      className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onClick={onClose}
    >
      <motion.div initial={{ scale: 0.94, y: 10 }} animate={{ scale: 1, y: 0 }} transition={{ duration: 0.3 }} className="w-full max-w-sm space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="dots-wrap relative overflow-hidden rounded-[24px] border border-line bg-panel p-8">
          <div className="dots pointer-events-none absolute inset-0" />
          <div className="relative">
            <div className="text-sm font-semibold text-accent">Payout requested</div>
            <div className="display num mt-6 text-6xl">{money(amount)}</div>
            <div className="mt-6 text-sm text-muted">{date}</div>
            <div className="mt-1 font-medium">
              {name} {handle && <span className="text-muted">@{handle}</span>}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn btn-primary" onClick={download}>Save share card</button>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
      </motion.div>
    </motion.div>
  );
}
