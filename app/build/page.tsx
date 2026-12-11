import { redirect } from "next/navigation";
import { CATEGORIES, ECON } from "@/config/econ";
import { SpaceBuilder, type BuilderInitial } from "@/components/SpaceBuilder";
import { currentCreator } from "@/lib/auth";
import { sql, toSpace } from "@/lib/db";
import { builderModels } from "@/lib/templates";
import { creatorTier } from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function Build({ searchParams }: PageProps<"/build">) {
  const me = await currentCreator();
  if (!me) redirect("/creator");
  const { remix } = await searchParams;
  const tier = await creatorTier(me.id);
  let initial: BuilderInitial = {
    name: "",
    category: "Ads",
    description: "",
    kind: "image",
    inputs: [
      { key: "photo", label: "Photo", type: "image" },
      { key: "brief", label: "Brief", type: "text" },
    ],
    promptTemplate: "",
    shotList: [],
    outputCount: 1,
    aspect: "square",
    parentSpaceId: null,
  };
  if (typeof remix === "string" && /^\d+$/.test(remix)) {
    const r = await sql`select * from spaces where id = ${Number(remix)}`;
    if (r[0]) {
      const p = toSpace(r[0]);
      initial = {
        name: `${p.name} (remix)`,
        category: p.category,
        description: p.description,
        kind: p.kind,
        inputs: p.inputs_json,
        promptTemplate: p.prompt_template,
        shotList: p.shot_list,
        outputCount: p.output_count,
        aspect: p.aspect,
        parentSpaceId: p.id,
        parentName: p.name,
      };
    }
  }
  return (
    <div className="space-y-6">
      <div>
        <h1 className="display text-4xl">{initial.parentSpaceId ? "Remix a Space" : "Build a Space"}</h1>
        <p className="mt-2 text-muted">A Space is a prompt behind a simple form. Runners fill the inputs and pay base credits plus your fee on every image.</p>
      </div>
      <SpaceBuilder initial={initial} categories={[...CATEGORIES]} models={builderModels()} feeCap={tier.feeCap} tierName={tier.name} costPerCredit={ECON.MODEL_COST_PER_CREDIT} />
    </div>
  );
}
