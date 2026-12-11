"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useGuest } from "@/components/GuestProvider";
import { topUp } from "@/lib/actions";

export function TopUpButton() {
  const router = useRouter();
  const g = useGuest();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        className="btn btn-primary"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await topUp();
            if (r.ok) {
              g.setBalance(g.free, r.bought);
              setMsg("Added. Demo top-up, no payment.");
              router.refresh();
            } else setMsg(r.error);
          })
        }
      >
        {pending ? "Adding…" : "Top up 100 credits"}
      </button>
      {msg && <span className="text-xs text-muted">{msg}</span>}
    </div>
  );
}
