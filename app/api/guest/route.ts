import { NextResponse } from "next/server";
import { createGuest, guestById, GUEST_COOKIE } from "@/lib/guest";

// Restores (or creates) the runner identity kept in localStorage, and mirrors it in a cookie for server pages.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { id?: string; ref?: string | null };
  let guest = await guestById(body.id);
  const created = !guest;
  if (!guest) guest = await createGuest(body.ref ?? null);
  const res = NextResponse.json({ id: guest.id, created, free: guest.free_credits, bought: guest.bought_credits, referred: guest.referred_by !== null });
  res.cookies.set(GUEST_COOKIE, guest.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return res;
}
