import { NextResponse } from "next/server";
import { raceTotal, recentOutputs } from "@/lib/stats";

export async function GET() {
  const [total, recent] = await Promise.all([raceTotal(), recentOutputs(12)]);
  return NextResponse.json({ total, recent }, { headers: { "cache-control": "no-store" } });
}
