"use client";
import { useEffect, useRef } from "react";
import { animate, useInView, useReducedMotion } from "motion/react";

/** Counts up to a value (Magic UI-style number ticker). Under 400ms, instant with reduced motion. */
export function NumberTicker({ value, decimals = 0, prefix = "", className = "" }: { value: number; decimals?: number; prefix?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || !inView) return;
    const fmt = (v: number) => prefix + v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    if (reduce) {
      el.textContent = fmt(value);
      from.current = value;
      return;
    }
    const controls = animate(from.current, value, { duration: 0.38, ease: "easeOut", onUpdate: (v) => (el.textContent = fmt(v)) });
    from.current = value;
    return () => controls.stop();
  }, [value, decimals, prefix, inView, reduce]);
  return <span ref={ref} className={`num ${className}`}>{prefix}{(0).toFixed(decimals)}</span>;
}
