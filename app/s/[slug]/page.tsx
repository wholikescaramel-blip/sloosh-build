import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { ECON, MODELS, RENDERER_NOTE, type ModelId } from "@/config/econ";
import { RunPanel } from "@/components/RunPanel";
import { CopyLink, SpaceTabs, type Gen } from "@/components/SpaceTabs";
import { Avatar } from "@/components/Leaderboards";
import { currentCreator } from "@/lib/auth";
import { imgUrl, num, sql, toSpace } from "@/lib/db";
import { effectiveFeePct, runPrice } from "@/lib/econ";
import { currentGuest } from "@/lib/guest";
import { creatorTier, spaceStatsMap } from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function SpacePage({ params }: PageProps<"/s/[slug]">) {
  const { slug } = await params;
  const rows = await sql`select * from spaces where slug = ${slug}`;
  if (!rows[0]) notFound();
  const space = toSpace(rows[0]);
  const [creatorRows, me, guest, statsMap, tier, h] = await Promise.all([
    sql`select id, name, handle, avatar_url, niche, referral_code from creators where id = ${space.creator_id}`,
    currentCreator(),
    currentGuest(),
    spaceStatsMap(),
    creatorTier(space.creator_id),
    headers(),
  ]);
  const creator = creatorRows[0];
  const st = statsMap.get(space.id)!;
  const isOwner = me?.id === space.creator_id;
  const feePct = effectiveFeePct(space.fee_pct, tier, space.monetised);
  const price = runPrice(space.base_credits, feePct);
  const model = MODELS[space.model_id as ModelId] ?? MODELS["nano-banana-2.1"];

  const related = await sql`select id, name, slug from spaces where id = any(${[space.parent_space_id ?? 0, space.original_space_id ?? 0]})`;
  const parent = related.find((r) => r.id === space.parent_space_id);
  const original = related.find((r) => r.id === space.original_space_id);

  let gens: Gen[] = [];
  if (guest) {
    const g = await sql`select id, batch_id, output_image_id, qualified, not_qualified_reason, credit_type, creator_earning_usd, created_at, frame_index
      from runs where space_id = ${space.id} and guest_id = ${guest.id} order by created_at desc, frame_index asc limit 60`;
    const byBatch = new Map<string, Gen>();
    for (const r of g) {
      const b = byBatch.get(r.batch_id as string) ?? { batchId: r.batch_id as string, at: String(r.created_at), outputs: [] };
      b.outputs.push({
        runId: r.id as string,
        image: `/api/img/${r.output_image_id}`,
        qualified: r.qualified as boolean,
        reason: (r.not_qualified_reason as string) ?? null,
        creditType: r.credit_type as "free" | "bought",
        creatorEarningUsd: num(r.creator_earning_usd),
      });
      byBatch.set(b.batchId, b);
    }
    gens = [...byBatch.values()].map((b) => ({ ...b, outputs: b.outputs }));
  }

  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const shareUrl = `${proto}://${host}/s/${space.slug}${isOwner ? `?ref=${creator.referral_code}` : ""}`;
  const thumbs = st.ratings ? Math.round((st.thumbsUp / st.ratings) * 100) : null;

  const overview = (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="card space-y-3 p-5">
        <p className="text-sm leading-relaxed text-muted">{space.description}</p>
        <div className="flex items-center gap-3 pt-2">
          <Avatar src={creator.avatar_url as string | null} name={(creator.name as string) ?? "C"} />
          <div>
            <div className="font-medium">{(creator.name as string) ?? "Creator"}</div>
            <div className="text-xs text-muted">@{creator.handle as string} · {tier.name} creator</div>
          </div>
          {ECON.FOUNDING_PHASE && <span className="chip chip-accent ml-auto">Founding creator: 0% platform cut</span>}
        </div>
        {(parent || original) && (
          <div className="space-y-1 border-t border-line pt-3 text-sm">
            {parent && (
              <div>
                Remixed from <Link className="text-accent underline" href={`/s/${parent.slug}`}>{parent.name as string}</Link>
              </div>
            )}
            {original && space.similarity_band === "derivative" && (
              <div className="text-warn">
                Derivative of <Link className="underline" href={`/s/${original.slug}`}>{original.name as string}</Link>: not monetised
              </div>
            )}
            {original && space.similarity_band === "lineage" && (
              <div>
                Shares {ECON.LINEAGE_SHARE * 100}% of its fee with <Link className="text-accent underline" href={`/s/${original.slug}`}>{original.name as string}</Link>
              </div>
            )}
          </div>
        )}
      </div>
      <div className="card grid grid-cols-2 gap-px overflow-hidden bg-line p-0">
        {[
          ["Runs", st.runs.toLocaleString()],
          ["Qualified runs", st.qualified.toLocaleString()],
          ["Distinct runners", st.distinct.toLocaleString()],
          ["Repeat rate", `${Math.round(st.repeatRate * 100)}%`],
          ["Thumbs up", thumbs === null ? "No ratings yet" : `${thumbs}% of ${st.ratings}`],
          ["Category", space.category],
          ["Rank", st.ranked && st.rankPosition ? `#${st.rankPosition} all-time` : "New, not yet ranked"],
          ["Per image", `${price.total.toFixed(2)} credits`],
        ].map(([k, v]) => (
          <div key={k} className="bg-panel p-4">
            <div className="text-xs text-muted">{k}</div>
            <div className="num mt-1 font-semibold">{v}</div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-4">
          <div className={`overflow-hidden rounded-[20px] border border-line bg-panel-2 ${space.aspect === "wide" ? "aspect-video" : "aspect-square"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {space.cover_image_id && <img src={imgUrl(space.cover_image_id)!} alt={`Sample output of ${space.name}`} className="h-full w-full object-cover" />}
          </div>
          <p className="text-xs text-muted">{RENDERER_NOTE}</p>
        </div>
        <div className="space-y-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip">{space.category}</span>
              {!st.ranked && <span className="chip">New, not yet ranked</span>}
              {space.similarity_band === "derivative" && <span className="chip chip-warn">Not monetised</span>}
            </div>
            <h1 className="display mt-3 text-4xl md:text-5xl">{space.name}</h1>
            <p className="mt-2 text-muted">
              by {(creator.name as string) ?? "Creator"} · <span className="num">{st.runs.toLocaleString()} runs</span>
            </p>
          </div>
          <RunPanel
            slug={space.slug}
            kind={space.kind}
            aspect={space.aspect}
            fields={space.inputs_json}
            outputs={space.output_count}
            base={price.base}
            fee={price.fee}
            feePct={feePct}
            monetised={space.monetised}
            listPrice={model.listPriceUsd}
            costPerCredit={ECON.MODEL_COST_PER_CREDIT}
            modelLabel={model.label}
            isOwner={isOwner}
          />
          <div className="card space-y-2 p-4">
            <div className="text-sm font-medium">{isOwner ? "Your referral link for this Space" : "Share this Space"}</div>
            <CopyLink url={shareUrl} label="Share link" />
            {isOwner && <p className="text-xs text-muted">New runners who arrive through this link are tagged as referred. Their bought-credit runs count double for your score.</p>}
            {me && (
              <Link href={`/build?remix=${space.id}`} className="btn mt-2 w-full">
                Remix this Space
              </Link>
            )}
          </div>
        </div>
      </div>
      <SpaceTabs gens={gens} overview={overview} video={space.kind === "video"} wide={space.aspect === "wide"} />
    </div>
  );
}
