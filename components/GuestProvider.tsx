"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Guest = { id: string | null; free: number; bought: number; referred: boolean; ready: boolean };
type Ctx = Guest & { setBalance: (free: number, bought: number) => void };

const GuestCtx = createContext<Ctx>({ id: null, free: 0, bought: 0, referred: false, ready: false, setBalance: () => {} });
export const useGuest = () => useContext(GuestCtx);

const KEY = "sloosh_guest";

/** Every visitor is a runner: a random UUID kept in localStorage (and a cookie), with a wallet in the database. */
export function GuestProvider({ serverGuestId, children }: { serverGuestId: string | null; children: React.ReactNode }) {
  const router = useRouter();
  const [g, setG] = useState<Guest>({ id: null, free: 0, bought: 0, referred: false, ready: false });

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(KEY);
    } catch {}
    const ref = new URLSearchParams(window.location.search).get("ref");
    fetch("/api/guest", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: stored ?? serverGuestId, ref }) })
      .then((r) => r.json())
      .then((d: { id: string; free: number; bought: number; referred: boolean }) => {
        try {
          localStorage.setItem(KEY, d.id);
        } catch {}
        setG({ id: d.id, free: d.free, bought: d.bought, referred: d.referred, ready: true });
        if (d.id !== serverGuestId) router.refresh();
      })
      .catch(() => setG((x) => ({ ...x, ready: true })));
  }, [serverGuestId, router]);

  const setBalance = useCallback((free: number, bought: number) => setG((x) => ({ ...x, free, bought })), []);
  return <GuestCtx.Provider value={{ ...g, setBalance }}>{children}</GuestCtx.Provider>;
}
