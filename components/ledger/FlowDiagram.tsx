"use client";
import { motion, useReducedMotion } from "motion/react";

type T = { revenue: number; model: number; creator: number; lineage: number; margin: number; waived: number };

/** Animated beams from the runner's credits to where each dollar goes. */
export function FlowDiagram({ t }: { t: T }) {
  const reduce = useReducedMotion();
  const nodes = [
    { y: 40, label: "Model cost", sub: "$0.0665 per base credit", v: t.model, color: "#8A8A96" },
    { y: 125, label: "Creator fee", sub: "fee credits × $0.078 × (1 − cut)", v: t.creator, color: "#C6FF3D" },
    { y: 210, label: "Original creator", sub: "20% of fee, lineage band", v: t.lineage, color: "#C6FF3D" },
    { y: 295, label: "Sloosh margin", sub: "what is left", v: t.margin, color: "#F5F5F7" },
  ];
  return (
    <div className="overflow-x-auto">
      <svg viewBox="0 0 720 340" className="w-full min-w-[560px]" role="img" aria-label="Money flow from runner credits to model cost, creator, original creator and Sloosh">
        {nodes.map((n, i) => (
          <g key={n.label}>
            <path d={`M 210 170 C 330 170, 330 ${n.y + 20}, 460 ${n.y + 20}`} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={2} />
            <path d={`M 210 170 C 330 170, 330 ${n.y + 20}, 460 ${n.y + 20}`} fill="none" stroke={n.color} strokeWidth={2} className="flow-line" style={{ animationDelay: `${i * 0.15}s`, opacity: 0.8 }} />
          </g>
        ))}
        <motion.g initial={reduce ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }}>
          <rect x={10} y={120} width={200} height={100} rx={18} fill="#121218" stroke="rgba(255,255,255,0.14)" />
          <text x={30} y={155} fill="#8A8A96" fontSize={13}>Runners paid (bought credits)</text>
          <text x={30} y={195} fill="#F5F5F7" fontSize={30} fontWeight={800} className="num">${t.revenue.toFixed(2)}</text>
        </motion.g>
        {nodes.map((n, i) => (
          <motion.g key={n.label} initial={reduce ? false : { opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, delay: 0.05 * i }}>
            <rect x={460} y={n.y} width={250} height={62} rx={14} fill="#121218" stroke="rgba(255,255,255,0.14)" />
            <circle cx={478} cy={n.y + 20} r={5} fill={n.color} />
            <text x={492} y={n.y + 25} fill="#F5F5F7" fontSize={14} fontWeight={600}>{n.label}</text>
            <text x={694} y={n.y + 25} fill="#F5F5F7" fontSize={14} fontWeight={700} textAnchor="end" className="num">${n.v.toFixed(4)}</text>
            <text x={478} y={n.y + 48} fill="#8A8A96" fontSize={11}>{n.sub}</text>
          </motion.g>
        ))}
      </svg>
      {t.waived > 0 && (
        <p className="mt-2 text-xs text-muted">
          Founding waiver: Sloosh gave up <span className="num text-text">${t.waived.toFixed(4)}</span> of its fee cut so creators keep the full fee value.
        </p>
      )}
    </div>
  );
}
