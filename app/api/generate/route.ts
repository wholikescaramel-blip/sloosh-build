import { NextResponse } from "next/server";
import { currentCreator } from "@/lib/auth";
import { currentGuest, linkGuestToCreator } from "@/lib/guest";
import { drawOne, prepareRun, RunError } from "@/lib/generate";

export const maxDuration = 300;

type Body = { slug?: string; texts?: Record<string, string>; images?: Record<string, string>; frames?: string[]; batchId?: string; index?: number };

// Two steps: {slug, inputs} prepares a run (reads the upload, charges nothing);
// {batchId, index} then makes, charges and records one image at a time.
export async function POST(req: Request) {
  const guest = await currentGuest();
  if (!guest) return NextResponse.json({ error: "Your runner identity is missing. Reload the page." }, { status: 401 });
  const creator = await currentCreator();
  if (creator) await linkGuestToCreator(guest.id, creator.id);
  const g = creator ? { ...guest, linked_creator_id: guest.linked_creator_id ?? creator.id } : guest;
  const body = (await req.json().catch(() => null)) as Body | null;
  try {
    if (body?.batchId) {
      return NextResponse.json(await drawOne({ batchId: body.batchId, index: Number(body.index), guest: g, signedInCreatorId: creator?.id ?? null }));
    }
    if (!body?.slug) return NextResponse.json({ error: "Missing Space" }, { status: 400 });
    return NextResponse.json(
      await prepareRun({
        slug: body.slug,
        guest: g,
        inputs: { texts: body.texts ?? {}, images: body.images ?? {}, frames: Array.isArray(body.frames) ? body.frames : [] },
      }),
    );
  } catch (e) {
    if (e instanceof RunError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Something went wrong. Images that did not appear were not charged." }, { status: 500 });
  }
}
