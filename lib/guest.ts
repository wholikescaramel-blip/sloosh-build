import "server-only";
import { cookies } from "next/headers";
import { sql, toGuest, type GuestRow } from "@/lib/db";

export const GUEST_COOKIE = "sg_guest";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function guestById(id: string | null | undefined): Promise<GuestRow | null> {
  if (!id || !UUID.test(id)) return null;
  const rows = await sql`select * from guests where id = ${id}`;
  return rows[0] ? toGuest(rows[0]) : null;
}

export async function currentGuest(): Promise<GuestRow | null> {
  const store = await cookies();
  return guestById(store.get(GUEST_COOKIE)?.value);
}

/** Creates a runner with the starter free credits. A ?ref=CODE on first arrival tags them as referred. */
export async function createGuest(refCode: string | null): Promise<GuestRow> {
  let referredBy: number | null = null;
  if (refCode) {
    const c = await sql`select id from creators where referral_code = ${refCode.slice(0, 40)}`;
    referredBy = (c[0]?.id as number) ?? null;
  }
  const rows = await sql`insert into guests (referred_by) values (${referredBy}) returning *`;
  return toGuest(rows[0]);
}

/** Ties a browser's guest identity to the signed-in creator, so their runs stay "own runs" even after sign-out. */
export async function linkGuestToCreator(guestId: string, creatorId: number) {
  await sql`update guests set linked_creator_id = ${creatorId} where id = ${guestId} and linked_creator_id is null`;
}
