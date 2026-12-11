import { NextResponse } from "next/server";
import { CREATOR_COOKIE, makeToken, readLinkKey } from "@/lib/auth";
import { sql } from "@/lib/db";

// The private creator link: signs this device in as the creator, then opens the Hub.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const id = readLinkKey(url.searchParams.get("key"));
  const found = id === null ? [] : await sql`select onboarded from creators where id = ${id}`;
  if (id === null || !found[0]) return NextResponse.redirect(new URL("/creator", url));
  const res = NextResponse.redirect(new URL(found[0].onboarded ? "/hub" : "/onboarding", url));
  res.cookies.set(CREATOR_COOKIE, makeToken(id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
