import { describe, expect, it } from "vitest";
import { ECON } from "@/config/econ";
import {
  baseCredits,
  baseCreditsForModel,
  canRequestPayout,
  creatorValuePerFeeCredit,
  effectiveFeePct,
  jaccardTrigrams,
  nextTier,
  passesGate,
  payoutBalances,
  qualify,
  rankSpaces,
  referredBonus,
  repeatStats,
  runMoney,
  runPrice,
  score,
  similarityBand,
  tierByName,
  tierFor,
  wilsonLower,
  newSpaceBoost,
} from "@/lib/econ";

const starter = tierByName("Starter");
const top = tierByName("Top");

describe("base credits", () => {
  it("Gemini image at $0.0504 per image is 0.8 credits", () => {
    expect(baseCredits(0.0504)).toBe(0.8);
    expect(baseCreditsForModel("nano-banana-2.1")).toBe(0.8);
  });
  it("rounds up to the next 0.1", () => {
    expect(baseCredits(0.134)).toBe(2.1); // 2.015 -> 2.1
    expect(baseCredits(0.0665)).toBe(1); // exact stays exact
    expect(baseCredits(0.0666)).toBe(1.1);
  });
});

describe("fee cap by tier", () => {
  it("caps the creator's chosen fee at the tier cap", () => {
    expect(effectiveFeePct(0.25, starter)).toBe(0.1);
    expect(effectiveFeePct(0.12, tierByName("Rising"))).toBe(0.12);
    expect(effectiveFeePct(0.3, top)).toBe(0.25);
  });
  it("a Space blocked from monetisation charges no fee", () => {
    expect(effectiveFeePct(0.1, starter, false)).toBe(0);
  });
  it("prices a run as base + fee", () => {
    expect(runPrice(0.8, 0.1)).toEqual({ base: 0.8, fee: 0.08, total: 0.88 });
  });
});

describe("creator earning", () => {
  it("is fee x $0.0663 when Sloosh takes its 15% cut", () => {
    expect(creatorValuePerFeeCredit(0.15)).toBeCloseTo(0.0663, 6);
    const m = runMoney({ base: 0.8, fee: 0.08, creditType: "bought", qualified: true, tier: starter, founding: false });
    expect(m.creatorEarningUsd).toBeCloseTo(0.08 * 0.0663, 6);
    expect(m.slooshFeeCutUsd).toBeCloseTo(0.08 * 0.078 * 0.15, 6);
  });
  it("is fee x $0.078 in the founding phase, and the waived cut is recorded", () => {
    const m = runMoney({ base: 0.8, fee: 0.08, creditType: "bought", qualified: true, tier: starter, founding: true });
    expect(m.creatorEarningUsd).toBeCloseTo(0.08 * 0.078, 6);
    expect(m.slooshFeeCutUsd).toBe(0);
    expect(m.waivedFeeCutUsd).toBeCloseTo(0.08 * 0.078 * 0.15, 6);
  });
  it("a free-credit run pays $0 and Sloosh carries the model cost", () => {
    const m = runMoney({ base: 0.8, fee: 0.08, creditType: "free", qualified: true, tier: starter });
    expect(m.creatorEarningUsd).toBe(0);
    expect(m.revenueUsd).toBe(0);
    expect(m.slooshMarginUsd).toBeCloseTo(-0.8 * ECON.MODEL_COST_PER_CREDIT, 6);
  });
  it("an unqualified (own) run pays the creator nothing", () => {
    const m = runMoney({ base: 0.8, fee: 0.08, creditType: "bought", qualified: false, tier: starter });
    expect(m.creatorEarningUsd).toBe(0);
  });
  it("Sloosh margin per base credit is $0.087 - $0.0665", () => {
    const m = runMoney({ base: 1, fee: 0, creditType: "bought", qualified: true, tier: starter });
    expect(m.slooshMarginUsd).toBeCloseTo(0.087 - 0.0665, 6);
  });
  it("money columns add up to the revenue", () => {
    const m = runMoney({ base: 0.8, fee: 0.08, creditType: "bought", qualified: true, tier: starter, owesLineage: true });
    expect(m.modelCostUsd + m.slooshMarginUsd + m.creatorEarningUsd + m.lineageEarningUsd).toBeCloseTo(m.revenueUsd, 6);
  });
  it("a middle-band Space sends 20% of its fee earnings to the original", () => {
    const m = runMoney({ base: 0.8, fee: 0.08, creditType: "bought", qualified: true, tier: starter, founding: true, owesLineage: true });
    const total = 0.08 * 0.078;
    expect(m.lineageEarningUsd).toBeCloseTo(total * 0.2, 6);
    expect(m.creatorEarningUsd).toBeCloseTo(total * 0.8, 6);
  });
});

describe("qualified runs", () => {
  const ok = { succeeded: true, paidWithCredits: true, isCreatorRun: false, runnerFlagged: false };
  it("qualifies a normal run", () => expect(qualify(ok)).toEqual({ qualified: true, reason: null }));
  it("rejects failures, own runs and flagged runners", () => {
    expect(qualify({ ...ok, succeeded: false }).qualified).toBe(false);
    expect(qualify({ ...ok, isCreatorRun: true }).reason).toBe("Your own run: not counted");
    expect(qualify({ ...ok, runnerFlagged: true }).reason).toBe("Runner flagged");
    expect(qualify({ ...ok, paidWithCredits: false }).qualified).toBe(false);
  });
});

describe("score with referral bonus", () => {
  it("a referred guest's bought-credit run counts double", () => {
    expect(referredBonus({ guestReferredBy: 1, spaceCreatorId: 1, creditType: "bought", qualified: true })).toBe(true);
    expect(referredBonus({ guestReferredBy: 1, spaceCreatorId: 1, creditType: "free", qualified: true })).toBe(false);
    expect(referredBonus({ guestReferredBy: null, spaceCreatorId: 1, creditType: "bought", qualified: true })).toBe(false);
    expect(referredBonus({ guestReferredBy: 2, spaceCreatorId: 1, creditType: "bought", qualified: true })).toBe(false);
  });
  it("sums 1 per qualified run plus 1 per bonus run", () => {
    expect(
      score([
        { qualified: true, referredBonus: false },
        { qualified: true, referredBonus: true },
        { qualified: false, referredBonus: false },
      ]),
    ).toBe(3);
  });
});

describe("tiers", () => {
  it("needs both score and distinct runners", () => {
    expect(tierFor(0, 0).name).toBe("Starter");
    expect(tierFor(10, 4).name).toBe("Starter");
    expect(tierFor(10, 5).name).toBe("Rising");
    expect(tierFor(300, 49).name).toBe("Rising");
    expect(tierFor(250, 50).name).toBe("Established");
    expect(tierFor(1000, 200).name).toBe("Top");
  });
  it("knows the next tier", () => {
    expect(nextTier(starter)?.name).toBe("Rising");
    expect(nextTier(top)).toBeNull();
  });
});

describe("Wilson lower bound", () => {
  it("matches the standard formula", () => {
    expect(wilsonLower(0, 0)).toBe(0);
    expect(wilsonLower(2, 2)).toBeCloseTo(0.3424, 3);
    expect(wilsonLower(70, 100)).toBeCloseTo(0.6041, 3);
  });
  it("2 out of 2 does not beat 70 out of 100", () => {
    expect(wilsonLower(2, 2)).toBeLessThan(wilsonLower(70, 100));
  });
});

describe("repeat runners", () => {
  const t0 = new Date("2026-12-12T10:00:00+05:30");
  const plus = (m: number) => new Date(t0.getTime() + m * 60_000);
  it("demo mode counts a return after 10 minutes", () => {
    const s = repeatStats([{ runner: "a", at: t0 }, { runner: "a", at: plus(11) }, { runner: "b", at: t0 }, { runner: "b", at: plus(5) }], "demo", 10);
    expect(s).toEqual({ distinct: 2, repeaters: 1, rate: 0.5 });
  });
  it("calendar mode needs a later day", () => {
    const s = repeatStats([{ runner: "a", at: t0 }, { runner: "a", at: plus(60 * 20) }, { runner: "b", at: t0 }, { runner: "b", at: plus(60) }], "calendar");
    expect(s.repeaters).toBe(1);
  });
});

describe("rank with boost", () => {
  it("only Spaces past the gate are ranked", () => {
    expect(passesGate(10, 5)).toBe(true);
    expect(passesGate(9, 5)).toBe(false);
    expect(passesGate(10, 4)).toBe(false);
    const r = rankSpaces([
      { id: 1, qualifiedRuns: 9, repeaters: 5, distinct: 5, ageDays: 30 },
      { id: 2, qualifiedRuns: 10, repeaters: 0, distinct: 5, ageDays: 30 },
    ]);
    expect(r.map((x) => x.id)).toEqual([2]);
  });
  it("boost starts at half the median and fades over 14 days", () => {
    expect(newSpaceBoost(10, 0)).toBe(5);
    expect(newSpaceBoost(10, 7)).toBe(2.5);
    expect(newSpaceBoost(10, 14)).toBe(0);
    expect(newSpaceBoost(10, 20)).toBe(0);
  });
  it("ranks on runs x repeat rate, with the boost lifting a new Space", () => {
    const r = rankSpaces([
      { id: 1, qualifiedRuns: 40, repeaters: 6, distinct: 10, ageDays: 30 },
      { id: 2, qualifiedRuns: 40, repeaters: 1, distinct: 10, ageDays: 30 },
      { id: 3, qualifiedRuns: 30, repeaters: 6, distinct: 10, ageDays: 0 },
    ]);
    expect(r[0].id).toBe(3); // newest, boosted
    expect(r.find((x) => x.id === 1)!.position).toBeLessThan(r.find((x) => x.id === 2)!.position);
  });
});

describe("similarity bands", () => {
  it("maps scores to bands", () => {
    expect(similarityBand(0.85)).toBe("derivative");
    expect(similarityBand(0.8)).toBe("derivative");
    expect(similarityBand(0.6)).toBe("lineage");
    expect(similarityBand(0.49)).toBe("original");
  });
  it("trigram Jaccard spots a near-copy", () => {
    const a = "Turn {photo} into a clean catalogue shot on a pure white background with soft studio light";
    expect(jaccardTrigrams(a, a)).toBe(1);
    expect(jaccardTrigrams(a, a + " please")).toBeGreaterThanOrEqual(0.8);
    expect(jaccardTrigrams(a, "A blocky voxel world animation frame of {video}")).toBeLessThan(0.5);
  });
});

describe("payouts", () => {
  it("holds earnings as pending for 10 minutes", () => {
    const now = new Date("2026-12-12T12:00:00Z");
    const b = payoutBalances(
      [
        { amountUsd: 0.5, at: new Date(now.getTime() - 20 * 60_000) },
        { amountUsd: 0.7, at: new Date(now.getTime() - 15 * 60_000) },
        { amountUsd: 0.3, at: new Date(now.getTime() - 2 * 60_000) },
      ],
      0.2,
      now,
      10,
    );
    expect(b.lifetime).toBeCloseTo(1.5);
    expect(b.pending).toBeCloseTo(0.3);
    expect(b.available).toBeCloseTo(1.0);
    expect(canRequestPayout(b.available, 1)).toBe(true);
    expect(canRequestPayout(0.99, 1)).toBe(false);
  });

  it("uses the demo payout minimum by default, below the $1 launch minimum", () => {
    expect(ECON.MIN_PAYOUT_USD).toBeLessThan(ECON.LAUNCH_MIN_PAYOUT_USD);
    expect(canRequestPayout(ECON.MIN_PAYOUT_USD)).toBe(true);
    expect(canRequestPayout(ECON.MIN_PAYOUT_USD - 0.0001)).toBe(false);
  });
});
