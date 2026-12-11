import "server-only";
import { ECON } from "@/config/econ";
import { describeImages, drawImage, parseDataUrl, type InlineImage } from "@/lib/ai";
import { sql, num, toSpace, type GuestRow, type SpaceRow } from "@/lib/db";
import { effectiveFeePct, qualify, referredBonus, runMoney, runPrice } from "@/lib/econ";
import { creatorTier } from "@/lib/stats";

export class RunError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export type RunInputs = { texts: Record<string, string>; images: Record<string, string>; frames: string[] };

export type RunOutput = {
  runId: string;
  image: string;
  frame: number;
  qualified: boolean;
  reason: string | null;
  creditType: "free" | "bought";
  creditsBase: number;
  creditsFee: number;
  creatorEarningUsd: number;
};

export type Prepared = { batchId: string; count: number; perImage: number };

export type DrawResult = { output: RunOutput; balance: { free: number; bought: number }; askRating: boolean };

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => (values[k] ?? "").trim()).replace(/\s+\./g, ".").replace(/\.{2,}/g, ".").replace(/\s{2,}/g, " ").trim();

async function spaceBySlug(slug: string): Promise<SpaceRow> {
  const rows = await sql`select * from spaces where slug = ${slug}`;
  if (!rows[0]) throw new RunError("This Space does not exist", 404);
  return toSpace(rows[0]);
}

async function debit(guestId: string, credits: number): Promise<"free" | "bought" | null> {
  // Bought credits are spent first when the wallet has them; otherwise free credits. Never a mix within one run.
  const b = await sql`update guests set bought_credits = bought_credits - ${credits} where id = ${guestId} and bought_credits >= ${credits} returning id`;
  if (b.length) return "bought";
  const f = await sql`update guests set free_credits = free_credits - ${credits} where id = ${guestId} and free_credits >= ${credits} returning id`;
  if (f.length) return "free";
  return null;
}

async function refund(guestId: string, credits: number, type: "free" | "bought") {
  if (type === "bought") await sql`update guests set bought_credits = bought_credits + ${credits} where id = ${guestId}`;
  else await sql`update guests set free_credits = free_credits + ${credits} where id = ${guestId}`;
}

/** Step 1: check inputs, limits and credits, read the upload, and store the prompts. Charges nothing. */
export async function prepareRun(opts: { slug: string; guest: GuestRow; inputs: RunInputs }): Promise<Prepared> {
  const { guest } = opts;
  const space = await spaceBySlug(opts.slug);

  // ---- Validate inputs (nothing is charged yet) ----
  const texts: Record<string, string> = {};
  const pictures: { key: string; img: InlineImage }[] = [];
  let frames: InlineImage[] = [];
  for (const f of space.inputs_json) {
    if (f.type === "text") {
      const v = (opts.inputs.texts[f.key] ?? "").slice(0, 300).trim();
      if (!v && !f.optional) throw new RunError(`Please fill in "${f.label}"`);
      texts[f.key] = v;
    } else if (f.type === "image") {
      const img = parseDataUrl(opts.inputs.images[f.key] ?? "");
      if (!img) throw new RunError(`Please add "${f.label}"`);
      if (img.b64.length > 6_000_000) throw new RunError("That photo is too large");
      pictures.push({ key: f.key, img });
    } else if (f.type === "video") {
      frames = opts.inputs.frames.map(parseDataUrl).filter((x): x is InlineImage => !!x).slice(0, space.output_count);
      if (frames.length < 2) throw new RunError("Please add a video (we need at least 2 frames)");
    }
  }
  const outputs = space.kind === "video" ? frames.length : space.output_count;

  // ---- Rate limit: 30 generations per guest per hour ----
  const recent = await sql`select count(*)::int as n from attempts where guest_id = ${guest.id} and created_at > now() - interval '1 hour'`;
  if ((recent[0].n as number) + outputs > ECON.RUNS_PER_GUEST_PER_HOUR)
    throw new RunError(`Limit reached: ${ECON.RUNS_PER_GUEST_PER_HOUR} generations per hour. Try again a little later.`, 429);

  // ---- Price ----
  const creatorId = space.creator_id;
  const tier = await creatorTier(creatorId);
  const feePct = effectiveFeePct(space.fee_pct, tier, space.monetised);
  const price = runPrice(space.base_credits, feePct);
  if (guest.free_credits + guest.bought_credits < price.total)
    throw new RunError(`You need ${price.total.toFixed(2)} credits for one run. Top up in your wallet.`, 402);

  // ---- Read the pictures (free Gemini vision) ----
  let prompts: string[];
  try {
    if (space.kind === "video") {
      const desc = await describeImages(frames, "a frame from a short video; describe the people, action and setting");
      prompts = desc.map((d) => fill(space.prompt_template, { ...texts, video: d }));
    } else {
      const values: Record<string, string> = { ...texts };
      for (const p of pictures) values[p.key] = (await describeImages([p.img], "the main subject"))[0];
      const base = fill(space.prompt_template, values);
      prompts = Array.from({ length: outputs }, (_, i) => (space.shot_list[i] ? `${base} ${space.shot_list[i]}` : base));
    }
  } catch (e) {
    console.error("describe failed", e);
    throw new RunError("We could not read your upload just now. Nothing was charged; please try again.", 503);
  }

  await sql`insert into attempts (guest_id) select ${guest.id} from generate_series(1, ${outputs})`;
  const seed = Math.floor(Math.random() * 1_000_000);
  const b = await sql`insert into batches (space_id, guest_id, prompts, seed) values (${space.id}, ${guest.id}, ${JSON.stringify(prompts)}, ${seed}) returning id`;
  return { batchId: b[0].id as string, count: prompts.length, perImage: price.total };
}

/** Step 2: charge one image, draw it, and record the run. A failed image is refunded and is not a run. */
export async function drawOne(opts: { batchId: string; index: number; guest: GuestRow; signedInCreatorId: number | null }): Promise<DrawResult> {
  const { guest } = opts;
  const rows = await sql`select * from batches where id = ${opts.batchId} and guest_id = ${guest.id} and created_at > now() - interval '1 hour'`;
  if (!rows[0]) throw new RunError("This run has expired. Press Generate again.", 404);
  const batch = rows[0];
  const prompts = batch.prompts as string[];
  const i = opts.index;
  if (!Number.isInteger(i) || i < 0 || i >= prompts.length) throw new RunError("Bad image number");
  const done = await sql`select 1 from runs where batch_id = ${opts.batchId} and frame_index = ${i}`;
  if (done.length) throw new RunError("This image was already made", 409);

  const sr = await sql`select * from spaces where id = ${batch.space_id}`;
  const space = toSpace(sr[0]);
  const creatorId = space.creator_id;
  const tier = await creatorTier(creatorId);
  const price = runPrice(space.base_credits, effectiveFeePct(space.fee_pct, tier, space.monetised));

  const isCreatorRun = guest.linked_creator_id === creatorId || opts.signedInCreatorId === creatorId;
  let lineageCreatorId: number | null = null;
  if (space.similarity_band === "lineage" && space.original_space_id) {
    const o = await sql`select creator_id from spaces where id = ${space.original_space_id}`;
    lineageCreatorId = (o[0]?.creator_id as number) ?? null;
  }
  const owesLineage = lineageCreatorId !== null && lineageCreatorId !== creatorId;

  const creditType = await debit(guest.id, price.total);
  if (!creditType) throw new RunError(`Not enough credits for the next image (${price.total.toFixed(2)}). Top up in your wallet.`, 402);

  const [w, h] = space.aspect === "wide" ? [960, 544] : [768, 768];
  const seed = batch.seed as number;
  let img;
  try {
    img = await drawImage(prompts[i], { width: w, height: h, seed: space.kind === "video" ? seed : seed + i * 7919 });
  } catch (e) {
    console.error("draw failed", e);
    await refund(guest.id, price.total, creditType);
    throw new RunError("The image service is busy. This image was not charged; try again in a minute.", 503);
  }
  const q = qualify({ succeeded: true, paidWithCredits: true, isCreatorRun, runnerFlagged: guest.flagged });
  const bonus = referredBonus({ guestReferredBy: guest.referred_by, spaceCreatorId: creatorId, creditType, qualified: q.qualified });
  const money = runMoney({ base: price.base, fee: price.fee, creditType, qualified: q.qualified, tier, owesLineage });
  const im = await sql`insert into images (mime, b64) values (${img.mime}, ${img.b64}) returning id`;
  const imageId = im[0].id as string;
  const run = await sql`
    insert into runs (batch_id, space_id, guest_id, is_creator_run, credits_base, credits_fee, credit_type,
      model_cost_usd, revenue_usd, sloosh_margin_usd, creator_earning_usd, lineage_earning_usd, lineage_creator_id,
      waived_fee_cut_usd, qualified, not_qualified_reason, referred_bonus, output_image_id, frame_index)
    values (${opts.batchId}, ${space.id}, ${guest.id}, ${isCreatorRun}, ${price.base}, ${price.fee}, ${creditType},
      ${money.modelCostUsd}, ${money.revenueUsd}, ${money.slooshMarginUsd}, ${money.creatorEarningUsd}, ${money.lineageEarningUsd},
      ${owesLineage ? lineageCreatorId : null}, ${money.waivedFeeCutUsd}, ${q.qualified}, ${q.reason}, ${bonus}, ${imageId}, ${i})
    returning id`;

  const bal = await sql`select free_credits, bought_credits from guests where id = ${guest.id}`;
  const total = await sql`select count(*)::int as n from runs where guest_id = ${guest.id}`;
  const after = total[0].n as number;
  // About 1 run in 10 asks for a thumbs up or down.
  const askRating = after % ECON.RATING_PROMPT_EVERY === 0;
  return {
    output: {
      runId: run[0].id as string,
      image: `/api/img/${imageId}`,
      frame: i,
      qualified: q.qualified,
      reason: q.reason,
      creditType,
      creditsBase: price.base,
      creditsFee: price.fee,
      creatorEarningUsd: money.creatorEarningUsd,
    },
    balance: { free: num(bal[0].free_credits), bought: num(bal[0].bought_credits) },
    askRating,
  };
}
