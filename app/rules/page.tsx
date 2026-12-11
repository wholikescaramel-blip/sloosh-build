import { DEFAULT_MODEL, ECON, MODELS } from "@/config/econ";
import { baseCredits } from "@/lib/econ";

export const metadata = { title: "Rules · Sloosh Creators (prototype)" };

const pct = (n: number) => `${Math.round(n * 100)}%`;

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="card p-5 md:p-6">
      <div className="flex items-baseline gap-3">
        <span className="num text-sm text-accent">{String(n).padStart(2, "0")}</span>
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      </div>
      <div className="mt-3 space-y-2 text-sm leading-relaxed text-muted [&_b]:text-text">{children}</div>
    </section>
  );
}

export default function Rules() {
  const m = MODELS[DEFAULT_MODEL];
  const base = baseCredits(m.listPriceUsd);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="display text-4xl md:text-5xl">Rules</h1>
      <p className="pb-2 text-muted">Every number below is read from the same config the app runs on.</p>

      <Section n={1} title="What a run costs">
        <p>
          <b>Base credits</b> = the model&apos;s list price per output ÷ ${ECON.MODEL_COST_PER_CREDIT} (model cost per credit), rounded up to 0.1. For {m.label}: ${m.listPriceUsd} ÷ ${ECON.MODEL_COST_PER_CREDIT} → <b>{base} credits</b>.
        </p>
        <p>
          The creator adds a <b>fee</b> as a % of base, capped by their tier. The Generate button always shows the full price and the fee inside it. A failed image is never charged.
        </p>
        <p>
          New runners get <b>{ECON.STARTER_FREE_CREDITS} free credits</b>. Top-ups add {ECON.TOPUP_CREDITS} bought credits (demo top-up, no payment). Bought credits are spent first when they cover a whole image.
        </p>
      </Section>

      <Section n={2} title="What counts as a qualified run">
        <p>A run is qualified when it succeeded, was paid with credits, was not made by the Space&apos;s creator, and the runner is not flagged.</p>
        <p>
          Your own runs show <b>“Your own run: not counted”</b>. Free-credit runs count for score and rank but <b>pay $0</b>. Only bought-credit runs pay the creator.
        </p>
        <p>Each runner can generate at most {ECON.RUNS_PER_GUEST_PER_HOUR} images an hour.</p>
      </Section>

      <Section n={3} title="How creators earn">
        <p>
          Each fee credit is valued at <b>${ECON.LOWEST_CREDIT_VALUE}</b>, the lowest price a Sloosh credit sells for. The creator gets {pct(1 - ECON.TIERS[0].slooshCut)} (<b>${(ECON.LOWEST_CREDIT_VALUE * (1 - ECON.TIERS[0].slooshCut)).toFixed(4)}</b>) and Sloosh keeps {pct(ECON.TIERS[0].slooshCut)} at Starter and Rising.
        </p>
        {ECON.FOUNDING_PHASE && (
          <p>
            <b>Founding creators: 0% platform cut.</b> While the founding phase is on, Sloosh waives its share of the fee, so creators get the full ${ECON.LOWEST_CREDIT_VALUE} per fee credit. Sloosh still keeps its margin on base credits.
          </p>
        )}
        <p>
          Sloosh&apos;s margin per base credit is ${ECON.REVENUE_PER_CREDIT} − ${ECON.MODEL_COST_PER_CREDIT} = <b>${(ECON.REVENUE_PER_CREDIT - ECON.MODEL_COST_PER_CREDIT).toFixed(4)}</b>. ${ECON.REVENUE_PER_CREDIT} is the revenue per credit on the {ECON.REVENUE_PLAN_LABEL}.
        </p>
        <p>
          Earnings stay <b>Pending for {ECON.PAYOUT_HOLD_MINUTES} minutes</b>, then become Available. Payouts open at <b>${ECON.MIN_PAYOUT_USD.toFixed(2)}</b>
          {ECON.MIN_PAYOUT_USD < ECON.LAUNCH_MIN_PAYOUT_USD && <> (demo setting, so a first payout is reachable in a demo; the launch minimum is ${ECON.LAUNCH_MIN_PAYOUT_USD.toFixed(2)})</>}.
        </p>
      </Section>

      <Section n={4} title="Score and referrals">
        <p>
          <b>1 point</b> per qualified run on your Spaces. Share your link (<code>?ref=CODE</code>): when a runner you referred runs one of your Spaces on <b>bought credits</b>, that run is worth <b>2 points</b>.
        </p>
        <p>The referral bonus counts toward score and tiers. It never changes a Space&apos;s rank.</p>
      </Section>

      <Section n={5} title="Tiers (rolling 30 days)">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <thead className="text-left text-xs">
              <tr>
                <th className="pb-2 font-normal">Tier</th>
                <th className="pb-2 text-right font-normal">Score</th>
                <th className="pb-2 text-right font-normal">Different runners</th>
                <th className="pb-2 text-right font-normal">Fee cap</th>
                <th className="pb-2 text-right font-normal">Sloosh cut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-text">
              {ECON.TIERS.map((t) => (
                <tr key={t.name}>
                  <td className="py-2 font-medium">{t.name}</td>
                  <td className="num py-2 text-right">{t.minScore || "any"}</td>
                  <td className="num py-2 text-right">{t.minRunners || "any"}</td>
                  <td className="num py-2 text-right">{pct(t.feeCap)}</td>
                  <td className="num py-2 text-right">{pct(t.slooshCut)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section n={6} title="How Spaces are ranked">
        <p>
          <b>Entry gate:</b> {ECON.GATE_RUNS} qualified runs from {ECON.GATE_RUNNERS} different runners in the last {ECON.WINDOW_DAYS} days. Below that, a Space shows “New, not yet ranked”.
        </p>
        <p>
          <b>Rank score</b> = qualified runs × the Wilson lower bound (z = {ECON.WILSON_Z}) of the repeat-runner rate, plus a new-Space boost of {pct(ECON.NEW_BOOST_SHARE)} of the median score that fades to zero over {ECON.NEW_BOOST_DAYS} days.
        </p>
        <p>
          A <b>repeat runner</b> is someone who came back.{" "}
          {ECON.REPEAT_MODE === "demo" ? <>Demo setting: a run {ECON.REPEAT_DEMO_MINUTES}+ minutes after their first run counts as coming back.</> : <>They ran it again on a later day.</>}
        </p>
        <p>Trending uses the last {ECON.TRENDING_DAYS} days; All-time uses every run. Raw runs show on cards but do not decide rank. Thumbs up and down are shown but do not affect rank.</p>
      </Section>

      <Section n={7} title="Originality and remixes">
        <p>When you publish, your prompt is compared with every earlier Space (word-trigram similarity). The first to publish is the original.</p>
        <p>
          <b>{ECON.SIMILARITY_HIGH} or more:</b> derivative. It links to the original and earns no fee. <b>{ECON.SIMILARITY_MID}–{ECON.SIMILARITY_HIGH}:</b> monetised, but {pct(ECON.LINEAGE_SHARE)} of its fee earnings go to the original. <b>Below {ECON.SIMILARITY_MID}:</b> original.
        </p>
        <p>You can appeal a result. Appeals are recorded as “Under review”.</p>
        <p>Remix copies a Space into the builder and records “Remixed from …”. Starter creators can publish {ECON.STARTER_PUBLISHES_PER_DAY} public Spaces a day.</p>
      </Section>

      <Section n={8} title="About this prototype">
        <p>
          Credits, top-ups and payouts are simulated: no real money moves. Images are drawn by a free Pollinations image model after Gemini describes your upload, so outputs are restyled re-drawings rather than edits of your photo. Video Spaces return a stylised frame sequence.
        </p>
      </Section>
    </div>
  );
}
