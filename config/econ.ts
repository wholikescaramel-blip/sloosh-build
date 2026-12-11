// Every number the economics depend on lives here. Change a value here and the
// whole app (generation, ledger, Hub, Rules page, tests) follows.

export type TierName = "Starter" | "Rising" | "Established" | "Top";

export type Tier = {
  name: TierName;
  minScore: number;
  minRunners: number;
  feeCap: number; // max creator fee, as a share of base credits
  slooshCut: number; // Sloosh's share of the fee value
};

export const ECON = {
  // Sloosh's prices imply this much model cost per credit (deck slide 6).
  MODEL_COST_PER_CREDIT: 0.0665,
  // Revenue per credit used for the ledger: Max monthly plan ($99 / 1,135 credits).
  REVENUE_PER_CREDIT: 0.087,
  REVENUE_PLAN_LABEL: "Max monthly ($99 / 1,135 credits)",
  // Lowest price a credit sells for (Max yearly). Creator pay is valued at this.
  LOWEST_CREDIT_VALUE: 0.078,

  // Founding-creator phase: Sloosh waives its cut of the creator fee.
  FOUNDING_PHASE: true,

  // Originality: a "middle band" Space sends this share of its fee earnings to the original.
  LINEAGE_SHARE: 0.2,
  SIMILARITY_HIGH: 0.8,
  SIMILARITY_MID: 0.5,

  // Wallet.
  STARTER_FREE_CREDITS: 20,
  TOPUP_CREDITS: 100,

  // Payouts.
  PAYOUT_HOLD_MINUTES: 10,
  // Demo setting: payouts open at $0.05 so a first payout is reachable in a demo
  // (about 8 paid images at a 10% fee). The real launch minimum is LAUNCH_MIN_PAYOUT_USD.
  MIN_PAYOUT_USD: 0.05,
  LAUNCH_MIN_PAYOUT_USD: 1,

  // Abuse limits.
  RUNS_PER_GUEST_PER_HOUR: 30,
  STARTER_PUBLISHES_PER_DAY: 5,

  // Ranking.
  WINDOW_DAYS: 30,
  TRENDING_DAYS: 7,
  GATE_RUNS: 10,
  GATE_RUNNERS: 5,
  WILSON_Z: 1.96,
  NEW_BOOST_SHARE: 0.5, // of the median rank score
  NEW_BOOST_DAYS: 14,
  // "calendar": a repeat runner came back on a later calendar day (India time).
  // "demo": came back at least REPEAT_DEMO_MINUTES after their first run.
  REPEAT_MODE: "demo" as "demo" | "calendar",
  REPEAT_DEMO_MINUTES: 10,

  // About 1 in 10 runs shows a thumbs up/down prompt.
  RATING_PROMPT_EVERY: 10,

  TIERS: [
    { name: "Starter", minScore: 0, minRunners: 0, feeCap: 0.1, slooshCut: 0.15 },
    { name: "Rising", minScore: 10, minRunners: 5, feeCap: 0.15, slooshCut: 0.15 },
    { name: "Established", minScore: 250, minRunners: 50, feeCap: 0.2, slooshCut: 0.1 },
    { name: "Top", minScore: 1000, minRunners: 200, feeCap: 0.25, slooshCut: 0 },
  ] as Tier[],
};

// Models a creator can price a Space on. listPriceUsd is the provider list price per
// output that Sloosh pays; base credits are derived from it.
export const MODELS = {
  "nano-banana-2.1": {
    label: "Nano Banana 2.1 (2K image)",
    listPriceUsd: 0.0504,
  },
} as const;

export type ModelId = keyof typeof MODELS;
export const DEFAULT_MODEL: ModelId = "nano-banana-2.1";

// What actually draws the pictures in this prototype (free, no billing).
export const RENDERER_NOTE =
  "Priced as Nano Banana 2.1 on Sloosh. This prototype draws images with a free model, so no real model cost is incurred.";

export const CATEGORIES = ["Ads", "Film", "Characters"] as const;
export type Category = (typeof CATEGORIES)[number];
