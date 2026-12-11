import Link from "next/link";
import { ECON } from "@/config/econ";
import { FlowDiagram } from "@/components/ledger/FlowDiagram";
import { FlagButton } from "@/components/ledger/FlagButton";
import { LiveRefresh } from "@/components/ledger/LiveRefresh";
import { currentCreator } from "@/lib/auth";
import { num, sql } from "@/lib/db";

export const dynamic = "force-dynamic";

const usd = (n: number, d = 4) => `$${n.toFixed(d)}`;

export default async function Ledger() {
  const me = await currentCreator();
  const [totRows, payRows, rows] = await Promise.all([
    sql`select count(*)::int as runs,
        count(*) filter (where qualified)::int as qualified,
        count(*) filter (where credit_type = 'bought')::int as bought_runs,
        coalesce(sum(credits_base + credits_fee) filter (where credit_type = 'free'),0) as free_credits,
        coalesce(sum(credits_base + credits_fee) filter (where credit_type = 'bought'),0) as bought_credits,
        coalesce(sum(revenue_usd),0) as revenue, coalesce(sum(model_cost_usd),0) as model,
        coalesce(sum(creator_earning_usd),0) as creator, coalesce(sum(lineage_earning_usd),0) as lineage,
        coalesce(sum(sloosh_margin_usd),0) as margin, coalesce(sum(waived_fee_cut_usd),0) as waived
      from runs`,
    sql`select coalesce(sum(amount_usd),0) as s, count(*)::int as n from payouts`,
    sql`select r.id, r.created_at, r.guest_id, r.is_creator_run, r.credits_base, r.credits_fee, r.credit_type, r.revenue_usd, r.model_cost_usd,
        r.creator_earning_usd, r.lineage_earning_usd, r.sloosh_margin_usd, r.qualified, r.not_qualified_reason, r.referred_bonus,
        s.name, s.slug, g.flagged
      from runs r join spaces s on s.id = r.space_id join guests g on g.id = r.guest_id
      order by r.created_at desc limit 100`,
  ]);
  const t = totRows[0];
  const T = {
    revenue: num(t.revenue),
    model: num(t.model),
    creator: num(t.creator),
    lineage: num(t.lineage),
    margin: num(t.margin),
    waived: num(t.waived),
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-4xl md:text-5xl">How the money moves</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Every run is recorded with its full split. The Creator Hub, the leaderboards and this page all read the same records.
          </p>
        </div>
        <LiveRefresh />
      </div>

      <section className="card p-4 md:p-6">
        <FlowDiagram t={T} />
        <div className="mt-4 grid gap-3 text-xs text-muted md:grid-cols-3">
          <p>
            <b className="text-text">Revenue</b> is valued at <span className="num">${ECON.REVENUE_PER_CREDIT}</span> per credit: Sloosh&apos;s {ECON.REVENUE_PLAN_LABEL}. Only bought credits bring revenue.
          </p>
          <p>
            <b className="text-text">Sloosh margin per base credit</b> is <span className="num">${ECON.REVENUE_PER_CREDIT} − ${ECON.MODEL_COST_PER_CREDIT} = ${(ECON.REVENUE_PER_CREDIT - ECON.MODEL_COST_PER_CREDIT).toFixed(4)}</span>. Free-credit runs cost Sloosh the model price and bring nothing in.
          </p>
          <p>
            <b className="text-text">Creator pay</b> per fee credit is <span className="num">${ECON.LOWEST_CREDIT_VALUE}</span> (the lowest credit price) × 85% = <span className="num">${(ECON.LOWEST_CREDIT_VALUE * 0.85).toFixed(4)}</span>
            {ECON.FOUNDING_PHASE ? `, or the full $${ECON.LOWEST_CREDIT_VALUE} while the founding waiver is on.` : "."}
          </p>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-[18px] border border-line bg-line md:grid-cols-5">
        {[
          ["Runs", (t.runs as number).toLocaleString()],
          ["Qualified", (t.qualified as number).toLocaleString()],
          ["Free credits spent", num(t.free_credits).toFixed(2)],
          ["Bought credits spent", num(t.bought_credits).toFixed(2)],
          ["Revenue", usd(T.revenue, 2)],
          ["Model cost", usd(T.model)],
          ["Creators earned", usd(T.creator)],
          ["Lineage earned", usd(T.lineage)],
          ["Sloosh margin", usd(T.margin)],
          ["Paid out", `${usd(num(payRows[0].s), 2)} · ${payRows[0].n}`],
        ].map(([k, v]) => (
          <div key={k} className="bg-panel p-4">
            <div className="text-xs text-muted">{k}</div>
            <div className="num mt-1 text-lg font-semibold">{v}</div>
          </div>
        ))}
      </section>

      <section className="card p-4 md:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Live ledger · latest 100 runs</h2>
          {me && <span className="text-xs text-muted">Flag a runner to stop their future runs counting</span>}
        </div>
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-xs [&_td]:px-1.5 [&_th]:px-1.5">
              <thead className="text-left text-muted">
                <tr>
                  <th className="pb-2 font-normal">When</th>
                  <th className="pb-2 font-normal">Space</th>
                  <th className="pb-2 font-normal">Runner</th>
                  <th className="pb-2 text-right font-normal">Credits</th>
                  <th className="pb-2 font-normal">Type</th>
                  <th className="pb-2 text-right font-normal">Revenue</th>
                  <th className="pb-2 text-right font-normal">Model</th>
                  <th className="pb-2 text-right font-normal">Creator</th>
                  <th className="pb-2 text-right font-normal">Lineage</th>
                  <th className="pb-2 text-right font-normal">Sloosh</th>
                  <th className="pb-2 font-normal">Counted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.id as string}>
                    <td className="py-2 text-muted">{new Date(r.created_at as string).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                    <td className="py-2"><Link className="hover:text-accent" href={`/s/${r.slug}`}>{r.name as string}</Link></td>
                    <td className="py-2">
                      <div className="flex items-center gap-2">
                        <span className="num text-muted">{(r.guest_id as string).slice(0, 8)}</span>
                        {r.flagged && <span className="chip chip-danger">flagged</span>}
                        {me && !r.is_creator_run && <FlagButton guestId={r.guest_id as string} flagged={r.flagged as boolean} />}
                      </div>
                    </td>
                    <td className="num py-2 text-right">{num(r.credits_base).toFixed(1)} + {num(r.credits_fee).toFixed(2)}</td>
                    <td className="py-2 capitalize">{r.credit_type as string}</td>
                    <td className="num py-2 text-right">{usd(num(r.revenue_usd))}</td>
                    <td className="num py-2 text-right">{usd(num(r.model_cost_usd))}</td>
                    <td className="num py-2 text-right text-accent">{usd(num(r.creator_earning_usd))}</td>
                    <td className="num py-2 text-right">{usd(num(r.lineage_earning_usd))}</td>
                    <td className={`num py-2 text-right ${num(r.sloosh_margin_usd) < 0 ? "text-danger" : ""}`}>{usd(num(r.sloosh_margin_usd))}</td>
                    <td className="py-2">
                      {r.qualified ? (
                        <span className="chip chip-accent">{r.referred_bonus ? "Qualified · +1 referral" : "Qualified"}</span>
                      ) : (
                        <span className="chip chip-warn">{r.not_qualified_reason as string}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-line-2 p-8 text-center text-sm text-muted">No runs recorded yet.</div>
        )}
      </section>
    </div>
  );
}
