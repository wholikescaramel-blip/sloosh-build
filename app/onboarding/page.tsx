import { redirect } from "next/navigation";
import { CATEGORIES, DEFAULT_MODEL, ECON, MODELS } from "@/config/econ";
import { Onboarding } from "@/components/Onboarding";
import { currentCreator } from "@/lib/auth";
import { sql } from "@/lib/db";
import { baseCredits } from "@/lib/econ";
import { creatorTier } from "@/lib/stats";
import { builderModels, TEMPLATES } from "@/lib/templates";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const me = await currentCreator();
  if (!me) redirect("/creator");
  const tier = await creatorTier(me.id);
  const count = await sql`select count(*)::int as n from spaces where creator_id = ${me.id}`;
  const t = TEMPLATES.catalogue;
  return (
    <div className="space-y-2">
      <h1 className="display text-4xl md:text-5xl">Welcome, creator</h1>
      <p className="pb-4 text-muted">Three quick steps and your first Space is live.</p>
      <Onboarding
        profile={{ name: me.name ?? "", handle: me.handle ?? "", niche: me.niche ?? "", avatar: me.avatar_url }}
        hasSpaces={(count[0].n as number) > 0}
        explainer={{
          base: baseCredits(MODELS[DEFAULT_MODEL].listPriceUsd),
          lowestCreditValue: ECON.LOWEST_CREDIT_VALUE,
          tiers: ECON.TIERS,
          founding: ECON.FOUNDING_PHASE,
          minPayout: ECON.MIN_PAYOUT_USD,
        }}
        builder={{
          initial: {
            name: t.name,
            category: t.category,
            description: t.description,
            kind: t.kind,
            inputs: t.inputs,
            promptTemplate: t.promptTemplate,
            shotList: t.shotList,
            outputCount: t.outputCount,
            aspect: t.aspect,
            coverPrompt: t.coverPrompt,
            parentSpaceId: null,
          },
          categories: [...CATEGORIES],
          models: builderModels(),
          feeCap: tier.feeCap,
          tierName: tier.name,
          costPerCredit: ECON.MODEL_COST_PER_CREDIT,
        }}
      />
    </div>
  );
}
