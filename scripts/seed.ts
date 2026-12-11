// Seeds the founding Spaces for the existing creator account. Adds NO runs, ratings or
// payouts: every number in the app starts at zero and only real runs move it.
//
//   npm run seed            -> adds Blocky World Video and Brick Mini Me
//   npm run seed -- --all   -> also adds Catalogue Pack (normally published during onboarding)
import { neon } from "@neondatabase/serverless";
import { DEFAULT_MODEL, ECON } from "../config/econ";
import { baseCreditsForModel, jaccardTrigrams, similarityBand } from "../lib/econ";
import { TEMPLATES, type SpaceTemplate } from "../lib/templates";

const sql = neon(process.env.DATABASE_URL!);

async function drawCover(prompt: string, wide: boolean): Promise<{ mime: string; b64: string }> {
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?model=flux&width=${wide ? 960 : 768}&height=${wide ? 544 : 768}&seed=7&nologo=true&private=true`;
  for (let i = 0; i < 5; i++) {
    let wait = 4000 * (i + 1);
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(90_000) });
      if (r.ok && (r.headers.get("content-type") ?? "").startsWith("image/")) {
        const buf = Buffer.from(await r.arrayBuffer());
        return { mime: (r.headers.get("content-type") ?? "image/jpeg").split(";")[0], b64: buf.toString("base64") };
      }
      const m = (await r.text()).match(/retry after (\d+)\s*s/i);
      if (m) wait = (Number(m[1]) + 1) * 1000;
      console.log(`  cover attempt ${i + 1}: HTTP ${r.status}, waiting ${Math.round(wait / 1000)}s`);
    } catch (e) {
      console.log(`  cover attempt ${i + 1}: ${(e as Error).message}`);
    }
    await new Promise((res) => setTimeout(res, wait));
  }
  throw new Error("Could not draw the cover image");
}

async function main() {
  const creators = await sql`select id, onboarded from creators order by id limit 1`;
  if (!creators[0]) {
    console.error("No creator account yet. Open /login in the app, create the account, then run the seed again.");
    process.exit(1);
  }
  const creatorId = creators[0].id as number;
  const keys: (keyof typeof TEMPLATES)[] = process.argv.includes("--all") ? ["catalogue", "blockworld", "brickmini"] : ["blockworld", "brickmini"];
  for (const k of keys) {
    const t: SpaceTemplate = TEMPLATES[k];
    const exists = await sql`select id from spaces where slug = ${t.slug}`;
    if (exists.length) {
      console.log(`- ${t.name}: already there, skipped`);
      continue;
    }
    // Same originality check the app runs on publish.
    const earlier = await sql`select id, prompt_template, shot_list from spaces order by published_at asc`;
    let best = { score: 0, id: null as number | null };
    for (const e of earlier) {
      const s = jaccardTrigrams([t.promptTemplate, ...t.shotList].join(" "), [e.prompt_template as string, ...((e.shot_list as string[]) ?? [])].join(" "));
      if (s > best.score) best = { score: s, id: e.id as number };
    }
    const band = similarityBand(best.score);
    console.log(`- ${t.name}: drawing cover…`);
    const img = await drawCover(t.coverPrompt, t.aspect === "wide");
    const imgRow = await sql`insert into images (mime, b64) values (${img.mime}, ${img.b64}) returning id`;
    await sql`
      insert into spaces (slug, creator_id, name, category, description, cover_image_id, kind, inputs_json, prompt_template, shot_list,
        output_count, aspect, model_id, base_credits, fee_pct, similarity_score, similarity_band, original_space_id, monetised)
      values (${t.slug}, ${creatorId}, ${t.name}, ${t.category}, ${t.description}, ${imgRow[0].id}, ${t.kind}, ${JSON.stringify(t.inputs)},
        ${t.promptTemplate}, ${JSON.stringify(t.shotList)}, ${t.outputCount}, ${t.aspect}, ${DEFAULT_MODEL}, ${baseCreditsForModel(DEFAULT_MODEL)},
        ${ECON.TIERS[0].feeCap}, ${Math.round(best.score * 1000) / 1000}, ${band}, ${band === "original" ? null : best.id}, ${band !== "derivative"})`;
    console.log(`  published (${band}, similarity ${best.score.toFixed(2)})`);
  }
  console.log("Done. No runs were created.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
