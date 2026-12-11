import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ECON } from "@/config/econ";
import { PayoutCard } from "@/components/hub/Payout";
import { RunsChart } from "@/components/hub/RunsChart";
import { AppealButton, FeeEditor } from "@/components/hub/SpaceRowActions";
import { CopyLink } from "@/components/SpaceTabs";
import { NumberTicker } from "@/components/magic/NumberTicker";
import { currentCreator, linkKey } from "@/lib/auth";
import { DeviceLink } from "@/components/hub/DeviceLink";
import { imgUrl, num, sql, toSpace } from "@/lib/db";
import { creatorMoney, creatorStats, runsByDay, spaceStatsMap } from "@/lib/stats";

export const dynamic = "force-dynamic";

function Bar({ label, value, target }: { label: string; value: number; target: number }) {
  const pct = target ? Math.min(100, (value / target) * 100) : 100;
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className="text-muted">{label}</span>
        <span className="num">
          {value.toLocaleString()} / {target.toLocaleString()}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-panel-2">
        <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default async function Hub() {
  const me = await currentCreator();
  if (!me) redirect("/creator");
  if (!me.onboarded) redirect("/onboarding");
  const [stats, money, chart, statMap, spaceRows, appeals, lineage, h] = await Promise.all([
    creatorStats(me.id),
    creatorMoney(me.id),
    runsByDay(me.id),
    spaceStatsMap(),
    sql`select * from spaces where creator_id = ${me.id} order by published_at desc`,
    sql`select space_id, status from appeals where creator_id = ${me.id}`,
    sql`select coalesce(sum(lineage_earning_usd),0) as s from runs where lineage_creator_id = ${me.id}`,
    headers(),
  ]);
  const spaces = spaceRows.map(toSpace);
  const appealBy = new Map(appeals.map((a) => [a.space_id as number, a.status as string]));
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const refUrl = `${proto}://${host}/?ref=${me.referral_code}`;
  const { tier, next } = stats;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip chip-accent">{tier.name} creator</span>
            {ECON.FOUNDING_PHASE && <span className="chip chip-accent">Founding creator: 0% platform cut</span>}
          </div>
          <h1 className="display mt-3 text-4xl md:text-5xl">Hi, {me.name ?? "creator"}</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/build" className="btn btn-primary">New Space</Link>
          <DeviceLink url={`${proto}://${host}/creator/open?key=${linkKey(me.id)}`} />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-6">
        <div className="md:col-span-3">
          <PayoutCard available={money.available} pending={money.pending} lifetime={money.lifetime} min={ECON.MIN_PAYOUT_USD} name={me.name ?? "Creator"} handle={me.handle ?? ""} />
        </div>

        <div className="card space-y-4 p-5 md:col-span-3 md:p-6">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-sm text-muted">Tier · rolling 30 days</div>
              <div className="display mt-1 text-4xl">{tier.name}</div>
            </div>
            <div className="text-right text-xs text-muted">
              <div>Fee cap <span className="num text-text">{Math.round(tier.feeCap * 100)}%</span></div>
              <div>Sloosh cut <span className="num text-text">{ECON.FOUNDING_PHASE ? "0% (founding)" : `${Math.round(tier.slooshCut * 100)}%`}</span></div>
            </div>
          </div>
          {next ? (
            <>
              <div className="text-sm">
                Next: <b>{next.name}</b> · fee cap {Math.round(next.feeCap * 100)}%
              </div>
              <Bar label="Score" value={stats.score30} target={next.minScore} />
              <Bar label="Different runners" value={stats.distinct30} target={next.minRunners} />
            </>
          ) : (
            <p className="text-sm text-muted">You are at the top tier.</p>
          )}
        </div>

        <div className="card space-y-3 p-5 md:col-span-2">
          <div className="text-sm text-muted">Score · 30 days</div>
          <div className="display text-5xl">
            <NumberTicker value={stats.score30} />
          </div>
          <p className="text-xs text-muted">1 point per qualified run. +1 more when a runner you referred runs on bought credits.</p>
          <div className="num text-sm">
            {stats.referredRunners} referred · {stats.referredPaying} paying
          </div>
          <CopyLink url={refUrl} label="Referral link" />
        </div>

        <div className="card p-5 md:col-span-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-sm text-muted">Runs on your Spaces · last 14 days</div>
            <div className="flex gap-3 text-xs text-muted">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-accent" />Qualified</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-muted" />All</span>
            </div>
          </div>
          <RunsChart data={chart} />
        </div>

        <div className="card p-4 md:col-span-6 md:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Your Spaces</h2>
            {num(lineage[0].s) > 0 && <span className="chip num">Lineage earnings ${num(lineage[0].s).toFixed(4)}</span>}
          </div>
          {spaces.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm [&_td]:px-2 [&_th]:px-2">
                <thead className="text-left text-xs text-muted">
                  <tr>
                    <th className="pb-2 font-normal">Space</th>
                    <th className="pb-2 text-right font-normal">Runs</th>
                    <th className="pb-2 text-right font-normal">Qualified</th>
                    <th className="pb-2 text-right font-normal">Repeat</th>
                    <th className="pb-2 font-normal">Rank</th>
                    <th className="pb-2 font-normal">Fee</th>
                    <th className="pb-2 text-right font-normal">Earned</th>
                    <th className="pb-2 font-normal">Originality</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {spaces.map((s) => {
                    const st = statMap.get(s.id)!;
                    return (
                      <tr key={s.id}>
                        <td className="py-2.5">
                          <Link href={`/s/${s.slug}`} className="flex items-center gap-2 hover:text-accent">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {s.cover_image_id && <img src={imgUrl(s.cover_image_id)!} alt="" className="h-9 w-9 rounded-md object-cover" />}
                            <span className="font-medium">{s.name}</span>
                          </Link>
                        </td>
                        <td className="num py-2.5 text-right">{st.runs}</td>
                        <td className="num py-2.5 text-right">{st.qualified}</td>
                        <td className="num py-2.5 text-right">{Math.round(st.repeatRate * 100)}%</td>
                        <td className="py-2.5">{st.ranked && st.rankPosition ? <span className="chip chip-accent">#{st.rankPosition}</span> : <span className="text-xs text-muted">New, not yet ranked</span>}</td>
                        <td className="py-2.5"><FeeEditor spaceId={s.id} fee={s.fee_pct} cap={tier.feeCap} disabled={!s.monetised} /></td>
                        <td className="num py-2.5 text-right">${st.earnings.toFixed(4)}</td>
                        <td className="py-2.5">
                          <div className="flex items-center gap-2">
                            <span className={`chip ${s.similarity_band === "original" ? "chip-accent" : s.similarity_band === "lineage" ? "chip-warn" : "chip-danger"}`}>
                              {s.similarity_band === "original" ? "Original" : s.similarity_band === "lineage" ? "Lineage 20%" : "Derivative"}
                            </span>
                            {s.similarity_band !== "original" && <AppealButton spaceId={s.id} status={appealBy.get(s.id) ?? null} />}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-line-2 p-8 text-center text-sm text-muted">
              No Spaces yet. <Link href="/build" className="text-accent underline">Build your first one</Link>.
            </div>
          )}
          <p className="mt-3 text-xs text-muted">
            Every number here comes from the same run records as the <Link href="/ledger" className="underline">money ledger</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
