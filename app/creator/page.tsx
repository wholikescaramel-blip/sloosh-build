import Link from "next/link";
import { redirect } from "next/navigation";
import { StartCreator } from "@/components/StartCreator";
import { creatorExists, currentCreator } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Creator() {
  const me = await currentCreator();
  if (me) redirect(me.onboarded ? "/hub" : "/onboarding");
  const exists = await creatorExists();
  return (
    <div className="mx-auto max-w-md py-10">
      <h1 className="display text-4xl">For creators</h1>
      {exists ? (
        <div className="card mt-6 space-y-3 p-5 text-sm text-muted">
          <p className="text-text">This prototype&apos;s creator is already set up.</p>
          <p>To open the Creator Hub on this device, use the private creator link from the Hub (&ldquo;Use on another device&rdquo;) on the device where the creator started.</p>
          <p>
            Anyone can still run Spaces without an account. <Link href="/#spaces" className="text-accent underline">Browse Spaces</Link>
          </p>
        </div>
      ) : (
        <div className="card mt-6 space-y-4 p-5">
          <p className="text-sm text-muted">
            This prototype has one creator, and no password. Tap below and this device becomes the creator: you set up a profile and publish your first Space.
          </p>
          <p className="text-sm text-muted">Runners never need an account: anyone who opens the app can run Spaces.</p>
          <StartCreator />
        </div>
      )}
    </div>
  );
}
