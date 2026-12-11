// All money, score, tier and ranking maths. Pure functions, no I/O, unit-tested in
// tests/econ.test.ts. Server code calls these; the browser only ever displays results.
import { ECON, MODELS, type ModelId, type Tier } from "@/config/econ";

const EPS = 1e-9;
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const round6 = (n: number) => Math.round((n + Number.EPSILON) * 1e6) / 1e6;

// ---------- Credits ----------

/** Base credits per run = model list price per output / model cost per credit, rounded UP to 0.1. */
export function baseCredits(listPriceUsd: number, costPerCredit = ECON.MODEL_COST_PER_CREDIT): number {
  if (!(listPriceUsd > 0)) return 0;
  return Math.ceil(listPriceUsd / costPerCredit * 10 - EPS) / 10;
}

export function baseCreditsForModel(model: ModelId): number {
  return baseCredits(MODELS[model].listPriceUsd);
}

export function tierByName(name: string): Tier {
  return ECON.TIERS.find((t) => t.name === name) ?? ECON.TIERS[0];
}

/** The fee % a Space actually charges: the creator's choice, capped by their tier; 0 if not monetised. */
export function effectiveFeePct(chosenPct: number, tier: Tier, monetised = true): number {
  if (!monetised) return 0;
  return Math.max(0, Math.min(chosenPct, tier.feeCap));
}

/** Fee credits per run, to 0.01 credit. */
export function feeCredits(base: number, feePct: number): number {
  return round2(base * feePct);
}

export function runPrice(base: number, feePct: number) {
  const fee = feeCredits(base, feePct);
  return { base, fee, total: round2(base + fee) };
}

/** Sloosh's share of the creator fee: the tier's cut, or 0 in the founding phase. */
export function slooshCutOfFee(tier: Tier, founding = ECON.FOUNDING_PHASE): number {
  return founding ? 0 : tier.slooshCut;
}

/** Dollars a creator earns per fee credit (before any lineage share). 0.85 x 0.078 = 0.0663 at a 15% cut. */
export function creatorValuePerFeeCredit(cut: number): number {
  return round6(ECON.LOWEST_CREDIT_VALUE * (1 - cut));
}

// ---------- Qualified runs ----------

export type RunFacts = {
  succeeded: boolean;
  paidWithCredits: boolean;
  isCreatorRun: boolean;
  runnerFlagged: boolean;
};

export function qualify(f: RunFacts): { qualified: boolean; reason: string | null } {
  if (!f.succeeded) return { qualified: false, reason: "Failed: not charged" };
  if (!f.paidWithCredits) return { qualified: false, reason: "Not paid with credits" };
  if (f.isCreatorRun) return { qualified: false, reason: "Your own run: not counted" };
  if (f.runnerFlagged) return { qualified: false, reason: "Runner flagged" };
  return { qualified: true, reason: null };
}

// ---------- One run's money ----------

export type RunMoneyInput = {
  base: number;
  fee: number;
  creditType: "free" | "bought";
  qualified: boolean;
  tier: Tier;
  founding?: boolean;
  /** true when the Space is in the middle similarity band and owes lineage to an original. */
  owesLineage?: boolean;
};

export type RunMoney = {
  modelCostUsd: number;
  revenueUsd: number;
  creatorEarningUsd: number;
  lineageEarningUsd: number;
  slooshMarginUsd: number;
  slooshFeeCutUsd: number; // what Sloosh keeps of the fee value (0 when waived)
  waivedFeeCutUsd: number; // what the founding waiver gave up
};

export function runMoney(i: RunMoneyInput): RunMoney {
  const founding = i.founding ?? ECON.FOUNDING_PHASE;
  const modelCostUsd = round6(i.base * ECON.MODEL_COST_PER_CREDIT);
  const bought = i.creditType === "bought";
  const revenueUsd = bought ? round6((i.base + i.fee) * ECON.REVENUE_PER_CREDIT) : 0;

  const pays = bought && i.qualified && i.fee > 0;
  const cut = slooshCutOfFee(i.tier, founding);
  const feeValueToCreators = pays ? i.fee * creatorValuePerFeeCredit(cut) : 0;
  const lineageEarningUsd = pays && i.owesLineage ? round6(feeValueToCreators * ECON.LINEAGE_SHARE) : 0;
  const creatorEarningUsd = pays ? round6(feeValueToCreators - lineageEarningUsd) : 0;
  const slooshFeeCutUsd = pays ? round6(i.fee * ECON.LOWEST_CREDIT_VALUE * cut) : 0;
  const waivedFeeCutUsd = pays && founding ? round6(i.fee * ECON.LOWEST_CREDIT_VALUE * i.tier.slooshCut) : 0;

  // Whatever the runner's credits brought in, minus model cost and what goes to creators.
  const slooshMarginUsd = round6(revenueUsd - modelCostUsd - creatorEarningUsd - lineageEarningUsd);
  return { modelCostUsd, revenueUsd, creatorEarningUsd, lineageEarningUsd, slooshMarginUsd, slooshFeeCutUsd, waivedFeeCutUsd };
}

// ---------- Score and tiers ----------

export type ScoreRun = { qualified: boolean; referredBonus: boolean };

/** 1 point per qualified run, +1 for each qualified run carrying the referral bonus. */
export function score(runs: ScoreRun[]): number {
  let s = 0;
  for (const r of runs) if (r.qualified) s += r.referredBonus ? 2 : 1;
  return s;
}

/** A referred guest's run earns the bonus only when paid with bought credits, on the referring creator's Space. */
export function referredBonus(opts: { guestReferredBy: number | null; spaceCreatorId: number; creditType: "free" | "bought"; qualified: boolean }): boolean {
  return opts.qualified && opts.creditType === "bought" && opts.guestReferredBy !== null && opts.guestReferredBy === opts.spaceCreatorId;
}

export function tierFor(scoreValue: number, distinctRunners: number): Tier {
  let best = ECON.TIERS[0];
  for (const t of ECON.TIERS) if (scoreValue >= t.minScore && distinctRunners >= t.minRunners) best = t;
  return best;
}

export function nextTier(current: Tier): Tier | null {
  const i = ECON.TIERS.findIndex((t) => t.name === current.name);
  return ECON.TIERS[i + 1] ?? null;
}

// ---------- Ranking ----------

/** Wilson score interval lower bound for k successes out of n, z = 1.96 (95%). */
export function wilsonLower(k: number, n: number, z = ECON.WILSON_Z): number {
  if (n <= 0) return 0;
  const p = k / n;
  const z2 = z * z;
  const centre = p + z2 / (2 * n);
  const margin = z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n));
  return Math.max(0, (centre - margin) / (1 + z2 / n));
}

export type TimedRun = { runner: string; at: Date };

const IST_OFFSET_MS = 330 * 60 * 1000;
const istDay = (d: Date) => new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);

/** Distinct runners, and how many ran again on a later day (or, in demo mode, after N minutes). */
export function repeatStats(runs: TimedRun[], mode = ECON.REPEAT_MODE, demoMinutes = ECON.REPEAT_DEMO_MINUTES) {
  const byRunner = new Map<string, Date[]>();
  for (const r of runs) {
    const list = byRunner.get(r.runner) ?? [];
    list.push(r.at);
    byRunner.set(r.runner, list);
  }
  let repeaters = 0;
  for (const times of byRunner.values()) {
    if (mode === "calendar") {
      if (new Set(times.map(istDay)).size > 1) repeaters++;
    } else {
      const ms = times.map((t) => t.getTime());
      if (Math.max(...ms) - Math.min(...ms) >= demoMinutes * 60_000) repeaters++;
    }
  }
  const distinct = byRunner.size;
  return { distinct, repeaters, rate: distinct ? repeaters / distinct : 0 };
}

export function passesGate(qualifiedRuns: number, distinctRunners: number): boolean {
  return qualifiedRuns >= ECON.GATE_RUNS && distinctRunners >= ECON.GATE_RUNNERS;
}

export function median(values: number[]): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Boost for a new Space: starts at 50% of the median rank score, fades to 0 over 14 days. */
export function newSpaceBoost(medianScore: number, ageDays: number): number {
  if (ageDays < 0) ageDays = 0;
  const fade = Math.max(0, 1 - ageDays / ECON.NEW_BOOST_DAYS);
  return ECON.NEW_BOOST_SHARE * medianScore * fade;
}

/** Rank = qualified runs x Wilson lower bound of the repeat-runner rate (+ boost added by rankSpaces). */
export function baseRankScore(qualifiedRuns: number, repeaters: number, distinct: number): number {
  return qualifiedRuns * wilsonLower(repeaters, distinct);
}

export type RankInput = { id: number; qualifiedRuns: number; repeaters: number; distinct: number; ageDays: number };
export type Ranked = RankInput & { base: number; boost: number; score: number; position: number };

/** Ranks the Spaces that pass the gate. Referral bonuses never enter: inputs are plain qualified runs. */
export function rankSpaces(spaces: RankInput[], opts: { applyGate?: boolean } = {}): Ranked[] {
  const applyGate = opts.applyGate ?? true;
  const eligible = applyGate ? spaces.filter((s) => passesGate(s.qualifiedRuns, s.distinct)) : spaces;
  const bases = eligible.map((s) => baseRankScore(s.qualifiedRuns, s.repeaters, s.distinct));
  const med = median(bases);
  return eligible
    .map((s, i) => {
      const boost = newSpaceBoost(med, s.ageDays);
      return { ...s, base: bases[i], boost, score: bases[i] + boost, position: 0 };
    })
    .sort((a, b) => b.score - a.score || b.qualifiedRuns - a.qualifiedRuns || a.id - b.id)
    .map((s, i) => ({ ...s, position: i + 1 }));
}

// ---------- Originality ----------

export type Band = "original" | "lineage" | "derivative";

export function similarityBand(similarity: number): Band {
  if (similarity >= ECON.SIMILARITY_HIGH) return "derivative";
  if (similarity >= ECON.SIMILARITY_MID) return "lineage";
  return "original";
}

const words = (t: string) =>
  t
    .toLowerCase()
    .replace(/\{[^}]*\}/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

export function trigrams(t: string): Set<string> {
  const w = words(t);
  const out = new Set<string>();
  for (let i = 0; i + 2 < w.length; i++) out.add(`${w[i]} ${w[i + 1]} ${w[i + 2]}`);
  return out;
}

/** Jaccard similarity of word trigrams (placeholders like {photo} are ignored). */
export function jaccardTrigrams(a: string, b: string): number {
  const A = trigrams(a);
  const B = trigrams(b);
  if (!A.size && !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

// ---------- Payouts ----------

export type EarningRow = { amountUsd: number; at: Date };

export function payoutBalances(earnings: EarningRow[], paidOutUsd: number, now = new Date(), holdMinutes = ECON.PAYOUT_HOLD_MINUTES) {
  const cutoff = now.getTime() - holdMinutes * 60_000;
  let lifetime = 0;
  let matured = 0;
  for (const e of earnings) {
    lifetime += e.amountUsd;
    if (e.at.getTime() <= cutoff) matured += e.amountUsd;
  }
  const available = Math.max(0, matured - paidOutUsd);
  return { lifetime: round6(lifetime), pending: round6(lifetime - matured), available: round6(available), paidOut: round6(paidOutUsd) };
}

export function canRequestPayout(availableUsd: number, minUsd = ECON.MIN_PAYOUT_USD): boolean {
  return availableUsd >= minUsd;
}
