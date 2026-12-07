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
  const formRef = useRef<HTMLFormElement>(null);
  const stripRef = useRef<HTMLOListElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  // On a step change, go to the top of the new step. When the step was blocked by errors
  // (or Submit sent you back to one), bring the first error into view and focus it instead,
  // so it isn't hidden below the fold or behind the phone keyboard.
  const firstRender = useRef(true);
  const seenTick = useRef(api.focusErrorTick);
  useEffect(() => {
    const wantsFocus = api.focusErrorTick !== seenTick.current;
    seenTick.current = api.focusErrorTick;
    if (firstRender.current) {
      firstRender.current = false;
      if (!wantsFocus) return;
    }
    if (!wantsFocus) {
      top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const raf = requestAnimationFrame(() => {
      const field = formRef.current?.querySelector<HTMLElement>('[data-state="error"]');
      if (!field) return;
      const control =
        field.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea") ??
        field.querySelector<HTMLElement>('button, [role="checkbox"]');
      field.scrollIntoView({ behavior: "smooth", block: "center" });
      control?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [step, api.focusErrorTick]);

  // A message with no field to point at (e.g. the server rejected the submission): show it
  useEffect(() => {
    if (formError && !formRef.current?.querySelector('[data-state="error"]')) {
      alertRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [formError]);

  // Below 1024px the steps are a horizontal strip: keep the current step in view
  useEffect(() => {
    const strip = stripRef.current;
    const current = strip?.querySelector<HTMLElement>('[aria-current="step"]')?.closest("li");
    if (!strip || !current || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollTo({ left: current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2, behavior: "smooth" });
  }, [step]);

  const meta = STEP_META[step - 1];
  // Below 640px the footer buttons share the full width (design .fc-foot .right .btn{flex:1}).
  // If they don't fit side by side, they wrap with the main action on top.
  const footerButtons = "flex gap-2.5 max-sm:w-full max-sm:flex-wrap-reverse max-sm:[&>*]:flex-1 sm:ml-auto";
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
      <header className="sticky top-0 z-30 flex h-[70px] items-center gap-4 border-b border-line bg-glass backdrop-blur-md gutter-x [--gx:1rem] sm:[--gx:2rem]">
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

      <div ref={top} className="mx-auto grid max-w-[1180px] scroll-mt-24 items-start gap-6 pb-[max(1.5rem,calc(env(safe-area-inset-bottom)+1rem))] pt-6 gutter-x [--gx:1rem] sm:pt-8 sm:[--gx:2rem] lg:grid-cols-[290px_1fr]">
        {/* Sidebar */}
        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-[94px]">
          <nav aria-label="Application steps" className="rounded-card border border-line bg-surface p-[18px] shadow-soft max-lg:p-1.5">
            <h4 className="mx-1.5 mb-3 mt-0.5 text-[11px] font-bold uppercase tracking-[1px] text-ink-3 max-lg:sr-only">Your application</h4>
            <ol
              ref={stripRef}
              className="relative max-lg:flex max-lg:snap-x max-lg:gap-1 max-lg:overflow-x-auto max-lg:p-1 max-lg:[scrollbar-width:none] max-lg:[&::-webkit-scrollbar]:hidden"
            >
              {STEP_META.map((s, i) => {
                const n = s.n as StepNumber;
                const done = completed.has(n) && n !== step;
                const cur = n === step;
                const reachable = n <= step || completed.has(n - 1);
                const Icon = icons[n];
                return (
                  <li key={n} className="relative max-lg:min-w-[150px] max-lg:flex-1 max-lg:snap-start">
                    {i < STEP_META.length - 1 && (
                      <span
                        aria-hidden
                        className={cn("absolute bottom-[-6px] left-6 top-[46px] w-0.5 max-lg:hidden", completed.has(n) ? "bg-brand" : "bg-line")}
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
          ref={formRef}
          className="flex min-w-0 flex-col gap-4"
        >
          {formError && (
            <div ref={alertRef} className="scroll-mt-24">
              <FormAlert>{formError}</FormAlert>
            </div>
          )}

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
                  <div className={footerButtons}>
                    {backButton}
                    <Button type="submit">
                      Save &amp; continue <ArrowRight />
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex flex-col gap-1" data-state={api.confirmMissing ? "error" : undefined}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[13.5px] text-ink-2">
                      <Checkbox
                        checked={api.confirmed}
                        aria-invalid={api.confirmMissing ? true : undefined}
                        onCheckedChange={(v) => api.setConfirmed(v === true)}
                      />
                      <span>I confirm the information provided is accurate.</span>
                    </label>
                    {api.confirmMissing && (
                      <span role="alert" className="text-xs font-medium text-accent-red">
                        Tick this box to confirm your details before submitting.
                      </span>
                    )}
                  </div>
                  <div className={footerButtons}>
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
