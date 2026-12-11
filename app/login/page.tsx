import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { creatorExists, currentCreator } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Login() {
  const me = await currentCreator();
  if (me) redirect(me.onboarded ? "/hub" : "/onboarding");
  const exists = await creatorExists();
  return (
    <div className="mx-auto max-w-sm py-10">
      <h1 className="display text-4xl">{exists ? "Creator sign in" : "Create the creator account"}</h1>
      <p className="mt-2 text-sm text-muted">
        {exists
          ? "This prototype has one creator account. Runners don't need one: anyone who opens the app can run Spaces."
          : "This prototype has one creator account. Set it up once with an email and password."}
      </p>
      <AuthForm mode={exists ? "signin" : "signup"} />
    </div>
  );
}
