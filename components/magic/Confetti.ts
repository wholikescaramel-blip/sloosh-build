"use client";
import confetti from "canvas-confetti";

export function burst() {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors = ["#C6FF3D", "#F5F5F7", "#8A8A96"];
  confetti({ particleCount: 90, spread: 75, startVelocity: 42, origin: { y: 0.6 }, colors, ticks: 160 });
  setTimeout(() => confetti({ particleCount: 60, spread: 110, startVelocity: 30, origin: { y: 0.55 }, colors, ticks: 140 }), 220);
}
