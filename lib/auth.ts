import "server-only";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sql, type CreatorRow } from "@/lib/db";

// One creator account in this build. Email + password, hashed with scrypt; session is a signed cookie.
export const CREATOR_COOKIE = "sc_creator";
const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET is not set");
  return s;
};
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("hex");

export function hashPassword(pw: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pw, salt, 64).toString("hex")}`;
}

export function checkPassword(pw: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, "hex");
  const b = scryptSync(pw, salt, 64);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const makeToken = (id: number) => `${id}.${sign(String(id))}`;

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
