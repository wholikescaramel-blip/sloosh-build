import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sql, type CreatorRow } from "@/lib/db";

// One creator account in this build, with no password. The first visitor to tap "Start as the creator"
// becomes the creator (a signed cookie); other devices get in with a private, signed creator link.
export const CREATOR_COOKIE = "sc_creator";
const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET is not set");
  return s;
};
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("hex");

export const makeToken = (id: number) => `${id}.${sign(String(id))}`;

/** Key for the private "open the Hub on another device" link. Different from the cookie value. */
export const linkKey = (id: number) => `${id}.${sign(`link:${id}`)}`;

export function readLinkKey(k?: string | null): number | null {
  if (!k) return null;
  const [v] = k.split(".");
  const id = Number(v);
  if (!Number.isInteger(id)) return null;
  const good = Buffer.from(linkKey(id));
  const got = Buffer.from(k);
  return good.length === got.length && timingSafeEqual(good, got) ? id : null;
}

function readToken(t?: string): number | null {
  if (!t) return null;
  const [v, sig] = t.split(".");
  if (!v || !sig) return null;
  const good = Buffer.from(sign(v));
  const got = Buffer.from(sig);
  if (good.length !== got.length || !timingSafeEqual(good, got)) return null;
  const id = Number(v);
  return Number.isInteger(id) ? id : null;
}

export async function currentCreator(): Promise<CreatorRow | null> {
  const store = await cookies();
  const id = readToken(store.get(CREATOR_COOKIE)?.value);
  if (id === null) return null;
  const rows = await sql`select id, email, name, handle, avatar_url, niche, referral_code, onboarded, created_at from creators where id = ${id}`;
  return (rows[0] as CreatorRow) ?? null;
}

export async function creatorExists() {
  const rows = await sql`select count(*)::int as n from creators`;
  return (rows[0].n as number) > 0;
}
