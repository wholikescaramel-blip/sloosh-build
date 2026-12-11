import { CATEGORIES, ECON } from "@/config/econ";
import { LiveHero } from "@/components/LiveHero";
import { Leaderboards } from "@/components/Leaderboards";
import { SpaceCard } from "@/components/SpaceCard";
import { imgUrl } from "@/lib/db";
import { allBoards, allSpaces, creatorsById, raceTotal, recentOutputs, spaceStatsMap, topCreators } from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function Discover() {
  const [spaces, stats, creators, total, recent, boards, top] = await Promise.all([
    allSpaces(),
    spaceStatsMap(),
    creatorsById(),
    raceTotal(),
    recentOutputs(20),
    allBoards(CATEGORIES),
    topCreators(),
  ]);
  const repeatLabel =
    ECON.REPEAT_MODE === "demo"
      ? `Demo setting: a repeat runner is someone who runs a Space again ${ECON.REPEAT_DEMO_MINUTES}+ minutes after their first run`
      : "A repeat runner came back on a later calendar day";
  return (
    <div className="space-y-8">
      <LiveHero initialTotal={total} initialRecent={recent} />

      <Leaderboards
        boards={boards}
        categories={[...CATEGORIES]}
        repeatLabel={repeatLabel}
        creators={top}
        spaces={spaces.map((s) => ({ id: s.id, slug: s.slug, name: s.name, category: s.category, cover: imgUrl(s.cover_image_id), creator: creators.get(s.creator_id)?.name ?? "Creator" }))}
      />

      <section id="spaces" className="scroll-mt-20">
        <div className="mb-4 flex items-end justify-between">
          <h2 className="display text-3xl">Spaces</h2>
          <span className="text-sm text-muted">{spaces.length} published</span>
        </div>
        {spaces.length ? (
          <div className="masonry">
            {spaces.map((s) => {
              const st = stats.get(s.id);
              return (
                <SpaceCard
                  key={s.id}
                  s={{
                    slug: s.slug,
                    name: s.name,
                    category: s.category,
                    cover: imgUrl(s.cover_image_id),
                    aspect: s.aspect,
                    creator: creators.get(s.creator_id)?.name ?? "Creator",
                    runs: st?.runs ?? 0,
                    ranked: st?.ranked ?? false,
                    position: st?.rankPosition ?? null,
                    base: s.base_credits,
                    feePct: s.monetised ? s.fee_pct : 0,
                    kind: s.kind,
                    outputs: s.output_count,
                  }}
                />
              );
            })}
          </div>
        ) : (
          <div className="card p-10 text-center text-muted">No Spaces yet. The creator publishes the first one from the Creator Hub.</div>
        )}
      </section>
    </div>
  );
}
