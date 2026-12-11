"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CATEGORIES, ECON, MODELS, type ModelId } from "@/config/econ";
import { drawImage, parseDataUrl } from "@/lib/ai";
import { checkPassword, CREATOR_COOKIE, creatorExists, currentCreator, hashPassword, makeToken } from "@/lib/auth";
import { sql, type InputField } from "@/lib/db";
import { baseCreditsForModel, canRequestPayout, effectiveFeePct, jaccardTrigrams, similarityBand, type Band } from "@/lib/econ";
import { currentGuest } from "@/lib/guest";
import { creatorMoney, creatorStats } from "@/lib/stats";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

// ---------------- Creator account ----------------

export async function signUp(_: unknown, form: FormData): Promise<Result> {
  if (await creatorExists()) return { ok: false, error: "The creator account already exists. Sign in instead." };
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "Enter a valid email." };
  if (password.length < 8) return { ok: false, error: "Use at least 8 characters for the password." };
  const code = randomBytes(4).toString("hex");
  const rows = await sql`insert into creators (email, password_hash, referral_code) values (${email}, ${hashPassword(password)}, ${code}) returning id`;
  await setSession(rows[0].id as number);
  redirect("/onboarding");
}

export async function signIn(_: unknown, form: FormData): Promise<Result> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const rows = await sql`select id, password_hash, onboarded from creators where email = ${email}`;
  if (!rows[0] || !checkPassword(password, rows[0].password_hash as string)) return { ok: false, error: "Email or password is wrong." };
  await setSession(rows[0].id as number);
  redirect(rows[0].onboarded ? "/hub" : "/onboarding");
}

export async function signOut() {
  (await cookies()).delete(CREATOR_COOKIE);
  redirect("/");
}

async function setSession(id: number) {
  (await cookies()).set(CREATOR_COOKIE, makeToken(id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

async function storeImage(dataUrl: string | null | undefined): Promise<string | null> {
  const img = parseDataUrl(dataUrl ?? "");
  if (!img) return null;
  if (img.b64.length > 4_000_000) throw new Error("Image too large");
  const rows = await sql`insert into images (mime, b64) values (${img.mime}, ${img.b64}) returning id`;
  return rows[0].id as string;
}

export async function saveProfile(input: { name: string; handle: string; niche: string; avatar: string | null }): Promise<Result> {
  const me = await currentCreator();
  if (!me) return { ok: false, error: "Please sign in." };
  const name = input.name.trim().slice(0, 60);
  const handle = input.handle.trim().replace(/^@/, "").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24);
  if (!name || !handle) return { ok: false, error: "Add your name and a handle." };
  const clash = await sql`select id from creators where handle = ${handle} and id <> ${me.id}`;
  if (clash.length) return { ok: false, error: "That handle is taken." };
  const avatarId = await storeImage(input.avatar);
  await sql`update creators set name = ${name}, handle = ${handle}, niche = ${input.niche.slice(0, 40)},
    avatar_url = coalesce(${avatarId ? `/api/img/${avatarId}` : null}, avatar_url) where id = ${me.id}`;
  return { ok: true };
}

export async function finishOnboarding() {
  const me = await currentCreator();
  if (me) await sql`update creators set onboarded = true where id = ${me.id}`;
}

// ---------------- Originality ----------------

export type Originality = { score: number; band: Band; original: { id: number; name: string; slug: string } | null };

async function originalityOf(template: string, shots: string[], excludeId?: number): Promise<Originality> {
  const text = [template, ...shots].join(" ");
  const rows = await sql`select id, name, slug, prompt_template, shot_list, published_at from spaces order by published_at asc`;
  let best: Originality = { score: 0, band: "original", original: null };
  for (const r of rows) {
    if (r.id === excludeId) continue;
    const other = [r.prompt_template as string, ...((r.shot_list as string[]) ?? [])].join(" ");
    const s = jaccardTrigrams(text, other);
    // Earliest publish wins ties: rows are oldest first, so only a strictly higher score replaces.
    if (s > best.score) best = { score: s, band: similarityBand(s), original: { id: r.id as number, name: r.name as string, slug: r.slug as string } };
  }
  if (best.band === "original") best.original = null;
  return { ...best, score: Math.round(best.score * 1000) / 1000 };
}

export async function checkOriginality(template: string, shots: string[]): Promise<Originality> {
  return originalityOf(template, shots);
}

// ---------------- Publishing ----------------

export type PublishInput = {
  name: string;
  category: string;
  description: string;
  kind: "image" | "video";
  inputs: InputField[];
  promptTemplate: string;
  shotList: string[];
  outputCount: number;
  aspect: "square" | "wide";
  model: string;
  feePct: number;
  cover: string | null;
  coverPrompt?: string;
  parentSpaceId: number | null;
  appealReason?: string | null;
};

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "space";

export async function publishSpace(input: PublishInput): Promise<Result<{ slug: string; band: Band }>> {
  const me = await currentCreator();
  if (!me) return { ok: false, error: "Please sign in as the creator." };
  const name = input.name.trim().slice(0, 60);
  if (!name) return { ok: false, error: "Give the Space a name." };
  if (!(CATEGORIES as readonly string[]).includes(input.category)) return { ok: false, error: "Pick a category." };
  if (!(input.model in MODELS)) return { ok: false, error: "Pick a model." };
  const inputs = input.inputs
    .map((f) => ({ ...f, key: f.key.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20), label: f.label.trim().slice(0, 60) }))
    .filter((f) => f.key && f.label);
  if (!inputs.length) return { ok: false, error: "Add at least one input field." };
  if (new Set(inputs.map((f) => f.key)).size !== inputs.length) return { ok: false, error: "Each input needs its own key." };
  const videos = inputs.filter((f) => f.type === "video").length;
  if (videos > 1 || (videos === 1 && input.kind !== "video")) return { ok: false, error: "A video Space has exactly one video input." };
  if (input.kind === "video" && !videos) return { ok: false, error: "A video Space needs a video input." };
  const template = input.promptTemplate.trim().slice(0, 1200);
  for (const f of inputs) if (!f.optional && !template.includes(`{${f.key}}`)) return { ok: false, error: `The prompt template must use {${f.key}}.` };
  const outputCount = Math.max(1, Math.min(input.kind === "video" ? 6 : 4, Math.round(input.outputCount)));
  const shots = input.shotList.map((s) => s.trim().slice(0, 300)).filter(Boolean).slice(0, outputCount);

  // Spam guard: Starter creators publish at most 5 public Spaces a day.
  const stats = await creatorStats(me.id);
  if (stats.tier.name === "Starter") {
    const today = await sql`select count(*)::int as n from spaces where creator_id = ${me.id} and published_at > now() - interval '24 hours'`;
    if ((today[0].n as number) >= ECON.STARTER_PUBLISHES_PER_DAY)
      return { ok: false, error: `Starter creators can publish ${ECON.STARTER_PUBLISHES_PER_DAY} Spaces a day. Try again tomorrow.` };
  }

  const orig = await originalityOf(template, shots);
  const monetised = orig.band !== "derivative";
  const feePct = effectiveFeePct(Math.max(0, input.feePct), stats.tier, true);
  const base = baseCreditsForModel(input.model as ModelId);

  let coverId: string | null = null;
  try {
    coverId = await storeImage(input.cover);
    if (!coverId && input.parentSpaceId) {
      // A remix starts with its original's cover until the creator uploads their own.
      const p = await sql`select cover_image_id from spaces where id = ${input.parentSpaceId}`;
      coverId = (p[0]?.cover_image_id as string) ?? null;
    }
    if (!coverId) {
      const img = await drawImage(input.coverPrompt || `${name}: ${template.replace(/\{\w+\}/g, "a striking example")}`, { width: input.aspect === "wide" ? 960 : 768, height: input.aspect === "wide" ? 544 : 768, seed: 42, maxWaitMs: 100_000 });
      const r = await sql`insert into images (mime, b64) values (${img.mime}, ${img.b64}) returning id`;
      coverId = r[0].id as string;
    }
  } catch {
    return { ok: false, error: "We could not make the cover image. Upload one, or try again." };
  }

  let slug = slugify(name);
  if ((await sql`select 1 from spaces where slug = ${slug}`).length) slug = `${slug}-${randomBytes(2).toString("hex")}`;
  await sql`
    insert into spaces (slug, creator_id, parent_space_id, name, category, description, cover_image_id, kind, inputs_json,
      prompt_template, shot_list, output_count, aspect, model_id, base_credits, fee_pct, similarity_score, similarity_band,
      original_space_id, monetised)
    values (${slug}, ${me.id}, ${input.parentSpaceId}, ${name}, ${input.category}, ${input.description.trim().slice(0, 400)}, ${coverId},
      ${input.kind}, ${JSON.stringify(inputs)}, ${template}, ${JSON.stringify(shots)}, ${outputCount}, ${input.aspect}, ${input.model},
      ${base}, ${feePct}, ${orig.score}, ${orig.band}, ${orig.original?.id ?? null}, ${monetised})`;
  if (input.appealReason && orig.band !== "original") {
    const created = await sql`select id from spaces where slug = ${slug}`;
    await sql`insert into appeals (space_id, creator_id, reason) values (${created[0].id}, ${me.id}, ${input.appealReason.trim().slice(0, 500) || "No reason given"})`;
  }
  revalidatePath("/");
  return { ok: true, slug, band: orig.band };
}

export async function appealOriginality(spaceId: number, reason: string): Promise<Result> {
  const me = await currentCreator();
  if (!me) return { ok: false, error: "Please sign in." };
  const s = await sql`select id from spaces where id = ${spaceId} and creator_id = ${me.id}`;
  if (!s.length) return { ok: false, error: "Not your Space." };
  const existing = await sql`select 1 from appeals where space_id = ${spaceId}`;
  if (!existing.length) await sql`insert into appeals (space_id, creator_id, reason) values (${spaceId}, ${me.id}, ${reason.trim().slice(0, 500) || "No reason given"})`;
  revalidatePath(`/hub`);
  return { ok: true };
}

export async function updateFee(spaceId: number, feePct: number): Promise<Result> {
  const me = await currentCreator();
  if (!me) return { ok: false, error: "Please sign in." };
  const stats = await creatorStats(me.id);
  const fee = effectiveFeePct(feePct, stats.tier, true);
  await sql`update spaces set fee_pct = ${fee} where id = ${spaceId} and creator_id = ${me.id}`;
  revalidatePath("/hub");
  return { ok: true };
}

// ---------------- Payouts ----------------

export async function requestPayout(): Promise<Result<{ amount: number; at: string }>> {
  const me = await currentCreator();
  if (!me) return { ok: false, error: "Please sign in." };
  const money = await creatorMoney(me.id);
  if (!canRequestPayout(money.available)) return { ok: false, error: `Payouts open at $${ECON.MIN_PAYOUT_USD.toFixed(2)} available.` };
  const rows = await sql`insert into payouts (creator_id, amount_usd) values (${me.id}, ${money.available}) returning created_at`;
  revalidatePath("/hub");
  revalidatePath("/ledger");
  return { ok: true, amount: money.available, at: new Date(rows[0].created_at as string).toISOString() };
}

// ---------------- Runner wallet ----------------

export async function topUp(): Promise<Result<{ bought: number }>> {
  const g = await currentGuest();
  if (!g) return { ok: false, error: "Reload the page to get your runner wallet." };
  const today = await sql`select count(*)::int as n from topups where guest_id = ${g.id} and created_at > now() - interval '24 hours'`;
  if ((today[0].n as number) >= 5) return { ok: false, error: "Demo top-ups are limited to 5 a day." };
  await sql`insert into topups (guest_id, credits) values (${g.id}, ${ECON.TOPUP_CREDITS})`;
  const r = await sql`update guests set bought_credits = bought_credits + ${ECON.TOPUP_CREDITS} where id = ${g.id} returning bought_credits`;
  revalidatePath("/wallet");
  return { ok: true, bought: Number(r[0].bought_credits) };
}

export async function rateBatch(batchId: string, up: boolean): Promise<Result> {
  const g = await currentGuest();
  if (!g) return { ok: false, error: "No runner identity." };
  const run = await sql`select space_id from runs where batch_id = ${batchId} and guest_id = ${g.id} limit 1`;
  if (!run.length) return { ok: false, error: "Run not found." };
  await sql`insert into ratings (space_id, guest_id, batch_id, up) values (${run[0].space_id}, ${g.id}, ${batchId}, ${up}) on conflict (guest_id, batch_id) do nothing`;
  return { ok: true };
}

// ---------------- Admin (the one creator account also moderates) ----------------

export async function setRunnerFlag(guestId: string, flagged: boolean): Promise<Result> {
  const me = await currentCreator();
  if (!me) return { ok: false, error: "Only the signed-in creator can flag runners." };
  await sql`update guests set flagged = ${flagged} where id = ${guestId}`;
  revalidatePath("/ledger");
  return { ok: true };
}
