import "server-only";
import { ECON, type Tier } from "@/config/econ";
import { sql, num, toSpace, type SpaceRow } from "@/lib/db";
import {
  nextTier,
  passesGate,
  payoutBalances,
  rankSpaces,
  repeatStats,
  score as scoreOf,
  tierFor,
  type Ranked,

} from "@/lib/econ";

const DAY = 86_400_000;
const since = (days: number) => new Date(Date.now() - days * DAY);

type QRun = { space_id: number; guest_id: string; created_at: Date; referred_bonus: boolean };

async function qualifiedRuns(fromDate: Date | null): Promise<QRun[]> {
  const rows = fromDate
    ? await sql`select space_id, guest_id, created_at, referred_bonus from runs where qualified and created_at >= ${fromDate.toISOString()}`
    : await sql`select space_id, guest_id, created_at, referred_bonus from runs where qualified`;
  return rows.map((r) => ({ ...(r as QRun), created_at: new Date(r.created_at as string) }));
}

export type CreatorStats = {
  score30: number;
  distinct30: number;
  tier: Tier;
  next: Tier | null;
  referredRunners: number;
  referredPaying: number;
};

export async function creatorStats(creatorId: number): Promise<CreatorStats> {
  const rows = await sql`
    select r.guest_id, r.referred_bonus from runs r join spaces s on s.id = r.space_id
    where s.creator_id = ${creatorId} and r.qualified and r.created_at >= ${since(ECON.WINDOW_DAYS).toISOString()}`;
  const score30 = scoreOf(rows.map((r) => ({ qualified: true, referredBonus: r.referred_bonus as boolean })));
  const distinct30 = new Set(rows.map((r) => r.guest_id as string)).size;
  const tier = tierFor(score30, distinct30);
  const ref = await sql`
    select count(*)::int as n,
      count(*) filter (where exists (select 1 from runs r where r.guest_id = g.id and r.credit_type = 'bought'))::int as paying
    from guests g where g.referred_by = ${creatorId}`;
  return { score30, distinct30, tier, next: nextTier(tier), referredRunners: ref[0].n as number, referredPaying: ref[0].paying as number };
}

export async function creatorTier(creatorId: number): Promise<Tier> {
  return (await creatorStats(creatorId)).tier;
}

export type Money = { lifetime: number; pending: number; available: number; paidOut: number };

export async function creatorMoney(creatorId: number): Promise<Money> {
  const earn = await sql`
    select r.creator_earning_usd as amt, r.created_at from runs r join spaces s on s.id = r.space_id
      where s.creator_id = ${creatorId} and r.creator_earning_usd > 0
    union all
    select r.lineage_earning_usd as amt, r.created_at from runs r
      where r.lineage_creator_id = ${creatorId} and r.lineage_earning_usd > 0`;
  const paid = await sql`select coalesce(sum(amount_usd),0) as s from payouts where creator_id = ${creatorId}`;
  return payoutBalances(
    earn.map((e) => ({ amountUsd: num(e.amt), at: new Date(e.created_at as string) })),
    num(paid[0].s),
  );
}

export type SpaceStats = {
  runs: number; // all successful runs (raw, shown on cards)
  qualified: number;
  distinct: number;
  repeaters: number;
  repeatRate: number;
  thumbsUp: number;
  ratings: number;
  ranked: boolean;
  rankPosition: number | null;
  earnings: number;
};

export async function allSpaces(): Promise<SpaceRow[]> {
  const rows = await sql`select * from spaces order by published_at desc`;
  return rows.map(toSpace);
}

export async function spaceStatsMap(): Promise<Map<number, SpaceStats>> {
  const raw = await sql`
    select s.id,
      (select count(*) from runs r where r.space_id = s.id)::int as runs,
      (select coalesce(sum(creator_earning_usd),0) from runs r where r.space_id = s.id) as earnings,
      (select count(*) filter (where up) from ratings t where t.space_id = s.id)::int as ups,
      (select count(*) from ratings t where t.space_id = s.id)::int as nratings
    from spaces s`;
  const q30 = await qualifiedRuns(since(ECON.WINDOW_DAYS));
  const all = await qualifiedRuns(null);
  const ranked = (await allBoards([])).all.All;
  const pos = new Map(ranked.map((r) => [r.id, r.position]));
  const map = new Map<number, SpaceStats>();
  for (const r of raw) {
    const id = r.id as number;
    const mine = all.filter((x) => x.space_id === id);
    const rs = repeatStats(mine.map((x) => ({ runner: x.guest_id, at: x.created_at })));
    const mine30 = q30.filter((x) => x.space_id === id);
    const gate = passesGate(mine30.length, new Set(mine30.map((x) => x.guest_id)).size);
    map.set(id, {
      runs: r.runs as number,
      qualified: mine.length,
      distinct: rs.distinct,
      repeaters: rs.repeaters,
      repeatRate: rs.rate,
      thumbsUp: r.ups as number,
      ratings: r.nratings as number,
      ranked: gate,
      rankPosition: pos.get(id) ?? null,
      earnings: num(r.earnings),
    });
  }
  return map;
}

/**
 * Leaderboard of Spaces. "trending" counts the last 7 days, "all" every run; both apply the
 * 30-day entry gate. Inputs are plain qualified runs: the referral bonus never touches rank.
 */
export async function leaderboard(board: "trending" | "all", category: string | null): Promise<Ranked[]> {
  const spaces = (await allSpaces()).filter((s) => !category || s.category === category);
  const window = await qualifiedRuns(board === "trending" ? since(ECON.TRENDING_DAYS) : null);
  const gateRuns = await qualifiedRuns(since(ECON.WINDOW_DAYS));
  const inputs = spaces
    .filter((s) => {
      const g = gateRuns.filter((x) => x.space_id === s.id);
      return passesGate(g.length, new Set(g.map((x) => x.guest_id)).size);
    })
    .map((s) => {
      const mine = window.filter((x) => x.space_id === s.id);
      const rs = repeatStats(mine.map((x) => ({ runner: x.guest_id, at: x.created_at })));
      return { id: s.id, qualifiedRuns: mine.length, repeaters: rs.repeaters, distinct: rs.distinct, ageDays: (Date.now() - s.published_at.getTime()) / DAY };
    });
  // The gate was applied on 30 days above; rank on the board's own window.
  return rankSpaces(inputs, { applyGate: false });
}

export async function topCreators() {
  const rows = await sql`
    select c.id, c.name, c.handle, c.avatar_url, r.guest_id, r.referred_bonus
    from runs r join spaces s on s.id = r.space_id join creators c on c.id = s.creator_id
    where r.qualified and r.created_at >= ${since(ECON.WINDOW_DAYS).toISOString()}`;
  const by = new Map<number, { id: number; name: string; handle: string; avatar: string | null; score: number; runners: Set<string> }>();
  for (const r of rows) {
    const id = r.id as number;
    const e = by.get(id) ?? { id, name: (r.name as string) ?? "Creator", handle: (r.handle as string) ?? "", avatar: r.avatar_url as string | null, score: 0, runners: new Set<string>() };
    e.score += scoreOf([{ qualified: true, referredBonus: r.referred_bonus as boolean }]);
    e.runners.add(r.guest_id as string);
    by.set(id, e);
  }
  return [...by.values()]
    .map((e) => ({ ...e, runners: e.runners.size, tier: tierFor(e.score, e.runners.size).name }))
    .sort((a, b) => b.score - a.score);
}

export async function raceTotal(): Promise<number> {
  const r = await sql`select count(*)::int as n from runs where qualified`;
  return r[0].n as number;
}

export async function recentOutputs(limit = 24) {
  const rows = await sql`
    select r.output_image_id, s.name, s.slug from runs r join spaces s on s.id = r.space_id
    where r.output_image_id is not null order by r.created_at desc limit ${limit}`;
  return rows.map((r) => ({ image: `/api/img/${r.output_image_id}`, name: r.name as string, slug: r.slug as string }));
}

/** Qualified runs per day for the creator's Spaces, last 14 days (India time). */
export async function runsByDay(creatorId: number) {
  const rows = await sql`
    select to_char((r.created_at at time zone 'Asia/Kolkata')::date, 'YYYY-MM-DD') as d,
      count(*) filter (where r.qualified)::int as q, count(*)::int as n
    from runs r join spaces s on s.id = r.space_id
    where s.creator_id = ${creatorId} and r.created_at >= now() - interval '14 days'
    group by 1`;
  const map = new Map(rows.map((r) => [r.d as string, { q: r.q as number, n: r.n as number }]));
  const out: { day: string; label: string; qualified: number; all: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() + 330 * 60_000 - i * DAY).toISOString().slice(0, 10);
    const v = map.get(d) ?? { q: 0, n: 0 };
    out.push({ day: d, label: new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }), qualified: v.q, all: v.n });
  }
  return out;
}

export type BoardRow = { id: number; position: number; score: number; qualifiedRuns: number; repeatRate: number; distinct: number };
export type Boards = Record<"trending" | "all", Record<string, BoardRow[]>>;

/** Every leaderboard (Trending / All-time x All / each category) from one read of the runs. */
export async function allBoards(categories: readonly string[]): Promise<Boards> {
  const spaces = await allSpaces();
  const all = await qualifiedRuns(null);
  const gateFrom = since(ECON.WINDOW_DAYS).getTime();
  const trendFrom = since(ECON.TRENDING_DAYS).getTime();
  const gated = spaces.filter((s) => {
    const g = all.filter((x) => x.space_id === s.id && x.created_at.getTime() >= gateFrom);
    return passesGate(g.length, new Set(g.map((x) => x.guest_id)).size);
  });
  const build = (board: "trending" | "all", cat: string | null): BoardRow[] => {
    const inputs = gated
      .filter((s) => !cat || s.category === cat)
      .map((s) => {
        const mine = all.filter((x) => x.space_id === s.id && (board === "all" || x.created_at.getTime() >= trendFrom));
        const rs = repeatStats(mine.map((x) => ({ runner: x.guest_id, at: x.created_at })));
        return { id: s.id, qualifiedRuns: mine.length, repeaters: rs.repeaters, distinct: rs.distinct, ageDays: (Date.now() - s.published_at.getTime()) / DAY, rate: rs.rate };
      });
    return rankSpaces(inputs, { applyGate: false }).map((r) => ({
      id: r.id,
      position: r.position,
      score: r.score,
      qualifiedRuns: r.qualifiedRuns,
      distinct: r.distinct,
      repeatRate: inputs.find((i) => i.id === r.id)!.rate,
    }));
  };
  const out: Boards = { trending: {}, all: {} };
  for (const b of ["trending", "all"] as const) for (const c of ["All", ...categories]) out[b][c] = build(b, c === "All" ? null : c);
  return out;
}

export async function creatorsById() {
  const rows = await sql`select id, name, handle, avatar_url from creators`;
  return new Map(rows.map((r) => [r.id as number, { name: (r.name as string) ?? "Creator", handle: (r.handle as string) ?? "", avatar: r.avatar_url as string | null }]));
}
