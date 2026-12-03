"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, CloudCheck, FileUp, GraduationCap, Lock, LogOut, UserRound } from "lucide-react";
import { logoutFromClient } from "@/lib/auth/client-logout";
import { BrandMark } from "@/components/brand/BrandMark";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Modal } from "@/components/ui/modal";
import { site } from "@/lib/config/site";
import type { PlanIntent } from "@/lib/plan-intent";
import { cn } from "@/lib/utils";
import { StepCard } from "./parts";
import { Review } from "./Review";
import { DocumentsStep, EducationStep, PersonalStep, STEP_META } from "./steps";
import { useApplicationForm, type StepNumber } from "./useApplicationForm";

type Props = {
  userKey: string;
  email: string;
  username: string;
  planIntent: PlanIntent;
};

function SavedNote({ savedAt }: { savedAt: number | null }) {
  return (
    <span className="flex items-center gap-1.5 text-[12.5px] text-ink-3" aria-live="polite">
      <CloudCheck aria-hidden className="size-4" />
      {savedAt ? "Progress saved on this device" : "Progress saves automatically"}
    </span>
  );
}

export function ApplicationWizard({ userKey, email, username, planIntent }: Props) {
  const api = useApplicationForm({ userKey, planIntent });
  const { step, completed, goTo, next, back, submit, isPending, formError, savedAt } = api;
  const router = useRouter();
  const [loggingOut, startLogout] = useTransition();
  const top = useRef<HTMLDivElement>(null);

  // Bring the new step into view when it changes (not on first load)
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [step]);

  const meta = STEP_META[step - 1];
  const backButton =
    step > 1 ? (
      <Button type="button" variant="outline" onClick={back}>
        <ArrowLeft /> Back
      </Button>
    ) : null;

  const icons = { 1: UserRound, 2: GraduationCap, 3: FileUp, 4: Check } as const;

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <header className="sticky top-0 z-30 flex h-[70px] items-center gap-4 border-b border-line bg-glass px-4 backdrop-blur-md sm:px-8">
        <BrandMark subtitle="Student Portal" />
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-sm text-ink-2 sm:block">
            Signed in as <b className="text-ink">{username}</b>
          </span>
          <Button
            variant="outline"
            size="sm"
            loading={loggingOut}
            onClick={() =>
              startLogout(async () => {
                await logoutFromClient();
                router.push("/login");
                router.refresh();
              })
            }
          >
            {!loggingOut && <LogOut />} Log out
          </Button>
        </div>
      </header>

      <div ref={top} className="mx-auto grid max-w-[1180px] scroll-mt-24 items-start gap-6 px-4 py-6 sm:px-8 sm:py-8 lg:grid-cols-[290px_1fr]">
        {/* Sidebar */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-[94px]">
          <nav aria-label="Application steps" className="rounded-card border border-line bg-surface p-[18px] shadow-soft">
            <h4 className="mx-1.5 mb-3 mt-0.5 text-[11px] font-bold uppercase tracking-[1px] text-ink-3">Your application</h4>
            <ol>
              {STEP_META.map((s, i) => {
                const n = s.n as StepNumber;
                const done = completed.has(n) && n !== step;
                const cur = n === step;
                const reachable = n <= step || completed.has(n - 1);
                const Icon = icons[n];
                return (
                  <li key={n} className="relative">
                    {i < STEP_META.length - 1 && (
                      <span
                        aria-hidden
                        className={cn("absolute bottom-[-6px] left-6 top-[46px] w-0.5", completed.has(n) ? "bg-brand" : "bg-line")}
                      />
                    )}
                    <button
                      type="button"
                      disabled={!reachable}
                      onClick={() => goTo(n)}
                      aria-current={cur ? "step" : undefined}
                      className="flex w-full gap-3 rounded-[10px] px-2 py-2.5 text-left transition enabled:hover:bg-hover disabled:cursor-not-allowed"
                    >
                      <span
                        className={cn(
                          "relative z-10 grid size-[34px] shrink-0 place-items-center rounded-full text-[13px] font-extrabold",
                          done && "bg-brand text-white",
                          cur && "border-2 border-brand bg-surface text-brand shadow-[0_0_0_5px_rgba(26,92,99,.12)]",
                          !done && !cur && "bg-line-2 text-ink-3"
                        )}
                      >
                        {done ? <Check className="size-4" strokeWidth={3} /> : cur ? <Icon className="size-4" /> : n}
                      </span>
                      <span>
                        <b className={cn("mt-0.5 block text-[13.5px] font-semibold", cur ? "text-brand-dark" : "text-ink")}>{s.short}</b>
                        <small className="text-xs text-ink-3">{done ? "Completed" : cur ? "In progress" : reachable ? "Ready" : "Locked"}</small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
          <div className="relative hidden overflow-hidden rounded-card bg-gradient-to-br from-brand to-brand-dark p-[18px] text-white lg:block">
            <b className="mb-1 block">Need help?</b>
            <p className="mb-3 text-[12.5px] leading-normal opacity-85">
              Our admissions team responds within a few hours on weekdays.
            </p>
            <a href={site.whatsapp.askUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold underline">
              Ask on WhatsApp
            </a>
            <span aria-hidden className="absolute -bottom-10 -right-[30px] size-[120px] rounded-full border-[22px] border-white/[.08]" />
          </div>
        </aside>

        {/* Step */}
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (step === 4) submit();
            else next();
          }}
          className="flex min-w-0 flex-col gap-4"
        >
          {formError && <FormAlert>{formError}</FormAlert>}

          <StepCard
            icon={meta.icon}
            step={step}
            title={meta.title}
            sub={
              step === 1 ? (
                <>
                  Tell us who you are. Fields marked <span className="text-accent-red">*</span> are required.
                </>
              ) : step === 2 ? (
                "Your academic background helps us place you in the right track."
              ) : step === 3 ? (
                "Clear photos in JPG or PNG, max 1MB each."
              ) : (
                "Check your details, then submit and choose a plan to complete enrolment."
              )
            }
            footer={
              step < 4 ? (
                <>
                  {step === 3 ? (
                    <span className="flex items-center gap-1.5 text-[12.5px] text-ink-3">
                      <Lock aria-hidden className="size-4" />
                      Files are encrypted in transit
                    </span>
                  ) : (
                    <SavedNote savedAt={savedAt} />
                  )}
                  <div className="ml-auto flex gap-2.5">
                    {backButton}
                    <Button type="submit">
                      Save &amp; continue <ArrowRight />
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <label className="flex cursor-pointer items-start gap-2.5 text-[13.5px] text-ink-2">
                    <Checkbox
                      className="mt-0.5"
                      checked={api.confirmed}
                      onCheckedChange={(v) => api.setConfirmed(v === true)}
                    />
                    <span>I confirm the information provided is accurate.</span>
                  </label>
                  <div className="ml-auto flex gap-2.5">
                    {backButton}
                    <Button type="submit" loading={isPending}>
                      {isPending ? "Submitting…" : "Submit & choose a plan"}
                      {!isPending && <ArrowRight />}
                    </Button>
                  </div>
                </>
              )
            }
          >
            {step === 1 && <PersonalStep api={api} email={email} />}
            {step === 2 && <EducationStep api={api} email={email} />}
            {step === 3 && <DocumentsStep api={api} email={email} />}
            {step === 4 && <Review api={api} email={email} />}
          </StepCard>
        </form>
      </div>

      {/* Referral code confirmation (same logic as before) */}
      <Modal isOpen={api.showReferralModal} onClose={api.closeReferralModal} title="Submit without a referral code?" size="sm">
        <div className="space-y-4 pb-2">
          <p className="text-ink-2">
            You haven&apos;t added a referral code. If someone referred you, go back and add their code before submitting.
          </p>
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              variant="outline"
              onClick={() => {
                api.closeReferralModal();
                goTo(2);
              }}
            >
              Add a code
            </Button>
            <Button onClick={api.confirmWithoutReferral}>Yes, continue</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
