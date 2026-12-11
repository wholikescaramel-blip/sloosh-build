import Link from "next/link";
import { ECON } from "@/config/econ";
import { TopUpButton } from "@/components/TopUpButton";
import { NumberTicker } from "@/components/magic/NumberTicker";
import { num, sql } from "@/lib/db";
import { currentGuest } from "@/lib/guest";

export const dynamic = "force-dynamic";

export default async function Wallet() {
  const guest = await currentGuest();
  if (!guest) {
    return <div className="card shimmer h-64" aria-label="Loading your wallet" />;
  }
  const runs = await sql`
    select r.id, r.created_at, r.credits_base, r.credits_fee, r.credit_type, r.qualified, r.not_qualified_reason, r.output_image_id, s.name, s.slug
    from runs r join spaces s on s.id = r.space_id where r.guest_id = ${guest.id} order by r.created_at desc limit 100`;
  const topups = await sql`select credits, created_at from topups where guest_id = ${guest.id} order by created_at desc`;
  const total = guest.free_credits + guest.bought_credits;
  return (
    <div className="space-y-6">
      <h1 className="display text-4xl">Wallet</h1>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-6 md:col-span-1">
          <div className="text-sm text-muted">Balance</div>
          <div className="display mt-2 text-6xl text-accent">
            <NumberTicker value={total} decimals={2} />
          </div>
          <div className="mt-1 text-sm text-muted">credits</div>
        </div>
        <div className="card grid grid-cols-2 gap-px overflow-hidden bg-line p-0 md:col-span-2">
          <div className="bg-panel p-6">
            <div className="text-sm text-muted">Free credits</div>
            <div className="num mt-2 text-3xl font-bold">{guest.free_credits.toFixed(2)}</div>
            <p className="mt-2 text-xs text-muted">Every new runner starts with {ECON.STARTER_FREE_CREDITS}. Runs paid with free credits count for ranking but pay the creator $0.</p>
          </div>
          <div className="bg-panel p-6">
            <div className="text-sm text-muted">Bought credits</div>
            <div className="num mt-2 text-3xl font-bold">{guest.bought_credits.toFixed(2)}</div>
            <p className="mt-2 text-xs text-muted">Spent first. Runs paid with bought credits pay the creator.</p>
          </div>
        </div>
      </div>

      <div className="card flex flex-wrap items-center gap-4 p-5">
        <div className="flex-1">
          <div className="font-medium">Need more credits?</div>
          <p className="text-sm text-muted">Adds {ECON.TOPUP_CREDITS} bought credits. Demo top-up, no payment.</p>
        </div>
        <TopUpButton />
      </div>

      {guest.referred_by && <p className="chip chip-accent">You arrived through a creator&apos;s referral link</p>}

      <section className="card p-4 md:p-5">
        <h2 className="mb-3 text-lg font-semibold">Run history</h2>
        {runs.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm [&_td]:px-2 [&_th]:px-2">
              <thead className="text-left text-xs text-muted">
                <tr>
                  <th className="pb-2 font-normal">Output</th>
                  <th className="pb-2 font-normal">Space</th>
                  <th className="pb-2 font-normal">When</th>
                  <th className="pb-2 text-right font-normal">Credits</th>
                  <th className="pb-2 font-normal">Paid with</th>
                  <th className="pb-2 font-normal">Counted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {runs.map((r) => (
                  <tr key={r.id as string}>
                    <td className="py-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/img/${r.output_image_id}`} alt="" className="h-10 w-10 rounded-md object-cover" loading="lazy" />
                    </td>
                    <td className="py-2">
                      <Link className="hover:text-accent" href={`/s/${r.slug}`}>{r.name as string}</Link>
                    </td>
                    <td className="py-2 text-muted">{new Date(r.created_at as string).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}</td>
                    <td className="num py-2 text-right">{(num(r.credits_base) + num(r.credits_fee)).toFixed(2)}</td>
                    <td className="py-2 capitalize">{r.credit_type as string}</td>
                    <td className="py-2">{r.qualified ? <span className="chip chip-accent">Qualified</span> : <span className="chip chip-warn">{r.not_qualified_reason as string}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-line-2 p-8 text-center text-sm text-muted">
            No runs yet. <Link href="/#spaces" className="text-accent underline">Pick a Space</Link> to start.
          </div>
        )}
        {topups.length > 0 && (
          <p className="mt-4 text-xs text-muted">
            Top-ups: {topups.length} × {ECON.TOPUP_CREDITS} demo credits
          </p>
        )}
      </section>
    </div>
  );
}
