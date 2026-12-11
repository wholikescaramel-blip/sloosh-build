"use client";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function RunsChart({ data }: { data: { label: string; qualified: number; all: number }[] }) {
  const empty = data.every((d) => d.all === 0);
  return (
    <div className="relative h-56">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id="q" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C6FF3D" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#C6FF3D" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "#8A8A96", fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
          <YAxis allowDecimals={false} tick={{ fill: "#8A8A96", fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ background: "#18181F", border: "1px solid rgba(255,255,255,0.14)", borderRadius: 12, color: "#F5F5F7" }}
            labelStyle={{ color: "#8A8A96" }}
            cursor={{ stroke: "rgba(255,255,255,0.2)" }}
          />
          <Area type="monotone" dataKey="all" name="All runs" stroke="#8A8A96" strokeWidth={1.5} fill="transparent" isAnimationActive={false} />
          <Area type="monotone" dataKey="qualified" name="Qualified runs" stroke="#C6FF3D" strokeWidth={2} fill="url(#q)" animationDuration={380} />
        </AreaChart>
      </ResponsiveContainer>
      {empty && <div className="absolute inset-0 grid place-items-center text-sm text-muted">No runs in the last 14 days yet</div>}
    </div>
  );
}
