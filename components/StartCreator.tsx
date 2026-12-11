"use client";
import { useState, useTransition } from "react";
import { startAsCreator } from "@/lib/actions";

export function StartCreator() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <button
        className="btn btn-primary w-full"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await startAsCreator();
            if (r && !r.ok) setError(r.error);
          })
        }
      >
        {pending ? "Setting up…" : "Start as the creator"}
      </button>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
