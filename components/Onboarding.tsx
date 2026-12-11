"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { EarnExplainer } from "@/components/EarnExplainer";
import { SpaceBuilder, type BuilderInitial } from "@/components/SpaceBuilder";
import { fileToJpeg } from "@/components/media";
import { finishOnboarding, saveProfile } from "@/lib/actions";

type Props = {
  profile: { name: string; handle: string; niche: string; avatar: string | null };
  explainer: React.ComponentProps<typeof EarnExplainer>;
  builder: Omit<React.ComponentProps<typeof SpaceBuilder>, "afterPublish" | "initial"> & { initial: BuilderInitial };
  hasSpaces: boolean;
};

const STEPS = ["Your profile", "How you earn", "Publish your first Space"];

export function Onboarding(p: Props) {
  const router = useRouter();
  const [step, setStep] = useState(p.profile.name && p.profile.handle ? 1 : 0);
  const [name, setName] = useState(p.profile.name);
  const [handle, setHandle] = useState(p.profile.handle);
  const [niche, setNiche] = useState(p.profile.niche);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const done = () =>
    start(async () => {
      await finishOnboarding();
      router.push("/hub");
    });

  return (
    <div className="space-y-6">
      <ol className="grid grid-cols-3 gap-2">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button disabled={i > step} onClick={() => setStep(i)} className="w-full text-left disabled:cursor-default">
              <div className={`h-1 rounded-full ${i <= step ? "bg-accent" : "bg-panel-2"}`} />
              <div className={`mt-2 text-xs ${i === step ? "text-text" : "text-muted"}`}>
                {i + 1}. {s}
              </div>
            </button>
          </li>
        ))}
      </ol>
      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
          {step === 0 && (
            <div className="card mx-auto max-w-lg space-y-4 p-6">
              <h2 className="display text-3xl">Set up your profile</h2>
              <label className="flex cursor-pointer items-center gap-4">
                <div className="h-16 w-16 overflow-hidden rounded-full bg-panel-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {(avatar ?? p.profile.avatar) && <img src={avatar ?? p.profile.avatar!} alt="Avatar" className="h-full w-full object-cover" />}
                </div>
                <span className="text-sm text-muted">Add a profile photo (optional)</span>
                <input type="file" accept="image/*" className="sr-only" onChange={async (e) => e.target.files?.[0] && setAvatar(await fileToJpeg(e.target.files[0], 256))} />
              </label>
              <div>
                <label className="label" htmlFor="o-name">Display name</label>
                <input id="o-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
              </div>
              <div>
                <label className="label" htmlFor="o-handle">Handle</label>
                <input id="o-handle" className="input" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="yourname" maxLength={24} />
              </div>
              <div>
                <label className="label" htmlFor="o-niche">What you make</label>
                <input id="o-niche" className="input" value={niche} onChange={(e) => setNiche(e.target.value)} placeholder="e.g. product ads, stylised video" maxLength={40} />
              </div>
              {error && <p className="text-sm text-danger">{error}</p>}
              <button
                className="btn btn-primary w-full"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    setError(null);
                    const r = await saveProfile({ name, handle, niche, avatar });
                    if (!r.ok) return setError(r.error);
                    setStep(1);
                  })
                }
              >
                {pending ? "Saving…" : "Continue"}
              </button>
            </div>
          )}
          {step === 1 && (
            <div className="card mx-auto max-w-2xl space-y-4 p-6">
              <h2 className="display text-3xl">How you earn</h2>
              <p className="text-muted">Runners pay base credits for the model plus your fee on top. The fee is what pays you.</p>
              <EarnExplainer {...p.explainer} />
              <button className="btn btn-primary w-full" onClick={() => setStep(2)}>
                Continue
              </button>
            </div>
          )}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="display text-3xl">Publish your first Space</h2>
                  <p className="text-muted">We filled in Catalogue Pack to start. Change anything, then publish.</p>
                </div>
                {p.hasSpaces && (
                  <button className="btn" onClick={done} disabled={pending}>
                    I already have a Space · finish
                  </button>
                )}
              </div>
              <SpaceBuilder
                {...p.builder}
                submitLabel="Publish and finish"
                afterPublish={(slug) =>
                  start(async () => {
                    await finishOnboarding();
                    router.push(`/s/${slug}`);
                  })
                }
              />
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
