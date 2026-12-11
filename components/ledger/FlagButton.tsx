"use client";
import { useTransition } from "react";
import { setRunnerFlag } from "@/lib/actions";

export function FlagButton({ guestId, flagged }: { guestId: string; flagged: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button className={`btn px-2 py-0.5 text-xs ${flagged ? "border-danger text-danger" : ""}`} disabled={pending} onClick={() => start(async () => void (await setRunnerFlag(guestId, !flagged)))}>
      {flagged ? "Unflag" : "Flag"}
    </button>
  );
}
