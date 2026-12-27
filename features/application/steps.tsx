"use client";

import { NAME_MAX_LENGTH } from "@/lib/application/name-rule";
import {
  AlertTriangle,
  BookOpen,
  Building2,
  CalendarClock,
  CalendarDays,
  FileUp,
  Gift,
  Globe,
  GraduationCap,
  Hash,
  Languages,
  Mail,
  MapPin,
  Network,
  Phone,
  ShieldCheck,
  User,
  UserRound,
  Wifi,
} from "lucide-react";
import {
  categoryOptions,
  CLASS_MODES,
  COUNTRIES,
  FILE_RULES,
  LANGUAGES,
  QUALIFICATIONS,
  NETWORKS,
  NIGERIAN_STATES,
  PREFERRED_TIMES,
  STATE_LABELS,
  WEEK_DAYS,
} from "@/lib/application/fields";
import { maxDateOfBirth, minStartDate, needsPlacementLetter } from "@/lib/application/validation";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import type { WeekDay } from "@/lib/types/application.types";
import { cn } from "@/lib/utils";
import { ChoiceCards, Field, FileDrop, IconInput, IconSelect, Section } from "./parts";
import type { ApplicationFormApi } from "./useApplicationForm";

/** What the steps need from a form hook (the applicant's wizard, or the admin's enrollee form). */
export type StepApi = Pick<
  ApplicationFormApi,
  "form" | "setField" | "touch" | "errorFor" | "toggleDay" | "setHasNetacad" | "files" | "setFile" | "processing"
>;

type StepProps = {
  api: StepApi;
  email: string;
  /** Admin "Add enrollee": the email is typed in instead of coming from the account. */
  emailInput?: { onChange: (v: string) => void; onBlur: () => void; error?: string };
  /** Hint under a read-only email (default: the applicant's wording). */
  emailHint?: string;
  /** Admin edit: documents already on file, so new uploads are optional. */
  keepFiles?: boolean;
  /** Inside a modal: no outer padding. */
  flush?: boolean;
};

const bodyClass = (flush?: boolean) =>
  cn("grid gap-x-[18px] gap-y-4 sm:grid-cols-2", flush ? "py-2" : "px-5 py-6 sm:px-7");

/* ================= Step 1: Personal information ================= */
export function PersonalStep({ api, email, emailInput, emailHint, flush }: StepProps) {
  const { form, setField, touch, errorFor, toggleDay } = api;

  return (
    <div className={bodyClass(flush)}>
      <Section first icon={GraduationCap} title="Programme" sub="Choose the category that describes you" />
      <Field label="Category" required full htmlFor="currentEducationLevel" error={errorFor("currentEducationLevel")}>
        <IconSelect
          icon={GraduationCap}
          id="currentEducationLevel"
          value={form.currentEducationLevel}
          onChange={(e) => setField("currentEducationLevel", e.target.value)}
          onBlur={() => touch("currentEducationLevel")}
        >
          <option value="">Select your category</option>
          {categoryOptions(form.currentEducationLevel).map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </IconSelect>
      </Field>

      {NEW_FEATURES_ENABLED && (
        <>
          <Field label="Class mode" required full error={errorFor("classMode")}>
            <ChoiceCards
              name="classMode"
              columns={3}
              value={form.classMode}
              options={CLASS_MODES.map((m) => ({ value: m.value, label: m.label, hint: m.hint }))}
              onChange={(v) => {
                setField("classMode", v);
                touch("classMode");
              }}
              invalid={!!errorFor("classMode")}
            />
          </Field>

          <Section icon={CalendarClock} title="Preferred class schedule" sub="Tell us when suits you. Admissions confirms your final batch" />
          <Field label="Preferred time" required full error={errorFor("preferredTime")}>
            <ChoiceCards
              name="preferredTime"
              columns={3}
              value={form.preferredTime}
              options={PREFERRED_TIMES.map((t) => ({ value: t.value, label: t.label, hint: t.hours }))}
              onChange={(v) => {
                setField("preferredTime", v);
                touch("preferredTime");
              }}
              invalid={!!errorFor("preferredTime")}
            />
          </Field>
          <Field
            label="Preferred days"
            required
            full
            error={errorFor("preferredDays")}
            hint={`${form.preferredDays.length} selected · pick at least two`}
          >
            <div className="flex flex-wrap gap-2" role="group" aria-label="Preferred days">
              {WEEK_DAYS.map((d) => {
                const on = form.preferredDays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      toggleDay(d);
                      touch("preferredDays");
                    }}
                    className={cn(
                      "h-10 min-w-[58px] rounded-[11px] border-[1.5px] px-3.5 text-[13.5px] pointer-coarse:h-11 font-semibold transition",
                      on
                        ? "border-brand bg-brand text-white shadow-[0_4px_10px_rgba(26,92,99,.25)]"
                        : errorFor("preferredDays")
                          ? "border-accent-red bg-surface text-ink-2"
                          : "border-line bg-surface text-ink-2 hover:border-brand"
                    )}
                  >
                    {d}
                  </button>
                );
              })}
              {(
                [
                  ["Weekdays", ["Mon", "Tue", "Wed", "Thu", "Fri"]],
                  ["All 6 days", WEEK_DAYS],
                ] as [string, WeekDay[]][]
              ).map(([label, days], i) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setField("preferredDays", days);
                    touch("preferredDays");
                  }}
                  className={cn(
                    "h-10 rounded-[11px] border-[1.5px] border-dashed border-line px-3.5 text-[12.5px] pointer-coarse:h-11 font-semibold text-brand hover:border-brand",
                    i === 0 && "sm:ml-auto"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Preferred start date" required htmlFor="preferredStartDate" error={errorFor("preferredStartDate")}>
            <IconInput
              icon={CalendarDays}
              id="preferredStartDate"
              type="date"
              min={minStartDate()}
              value={form.preferredStartDate}
              onChange={(e) => setField("preferredStartDate", e.target.value)}
              onBlur={() => touch("preferredStartDate")}
            />
          </Field>
          <div className="hidden sm:block" />
        </>
      )}

      <Section icon={UserRound} title="About you" sub="As it appears on your ID" />
      <Field label="First name" required htmlFor="firstName" error={errorFor("firstName")}>
        <IconInput
          icon={User}
          id="firstName"
          autoComplete="given-name"
          placeholder="e.g. Bola"
          maxLength={NAME_MAX_LENGTH}
          value={form.firstName}
          onChange={(e) => setField("firstName", e.target.value)}
          onBlur={() => touch("firstName")}
        />
      </Field>
      <Field label="Last name" required htmlFor="lastName" error={errorFor("lastName")}>
        <IconInput
          icon={User}
          id="lastName"
          autoComplete="family-name"
          placeholder="e.g. Kale"
          maxLength={NAME_MAX_LENGTH}
          value={form.lastName}
          onChange={(e) => setField("lastName", e.target.value)}
          onBlur={() => touch("lastName")}
        />
      </Field>
      {NEW_FEATURES_ENABLED && (
        <Field label="Date of birth" optional htmlFor="dateOfBirth" error={errorFor("dateOfBirth")}>
          <IconInput
            icon={CalendarDays}
            id="dateOfBirth"
            type="date"
            max={maxDateOfBirth()}
            autoComplete="bday"
            value={form.dateOfBirth}
            onChange={(e) => setField("dateOfBirth", e.target.value)}
            onBlur={() => touch("dateOfBirth")}
          />
        </Field>
      )}
      <Field label="Preferred language" optional htmlFor="preferredLanguage">
        <IconSelect
          icon={Languages}
          id="preferredLanguage"
          value={form.preferredLanguage}
          onChange={(e) => setField("preferredLanguage", e.target.value)}
        >
          <option value="">Select language</option>
          {LANGUAGES.map((l) => (
            <option key={l}>{l}</option>
          ))}
          {/* Keep a free-text value from an older draft selectable */}
          {form.preferredLanguage && !(LANGUAGES as readonly string[]).includes(form.preferredLanguage) && (
            <option>{form.preferredLanguage}</option>
          )}
        </IconSelect>
      </Field>

      <Section icon={Phone} title="Contact details" sub="How we'll reach you about classes and payments" />
      <Field label="WhatsApp number" required htmlFor="phoneNumber" error={errorFor("phoneNumber")}>
        <IconInput
          icon={Phone}
          id="phoneNumber"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0803 123 4567"
          maxLength={18}
          value={form.phoneNumber}
          onChange={(e) => setField("phoneNumber", e.target.value)}
          onBlur={() => touch("phoneNumber")}
        />
      </Field>
      {emailInput ? (
        <Field label="Email address" required htmlFor="email" error={emailInput.error} hint="Their login email. We'll send a link to set a password.">
          <IconInput
            icon={Mail}
            id="email"
            type="email"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="name@example.com"
            maxLength={120}
            value={email}
            onChange={(e) => emailInput.onChange(e.target.value)}
            onBlur={emailInput.onBlur}
          />
        </Field>
      ) : (
        <Field label="Email address" htmlFor="email" hint={emailHint ?? "From your account. Contact support to change it."}>
          <IconInput icon={Mail} id="email" type="email" value={email} readOnly className="bg-surface-2 text-ink-2" />
        </Field>
      )}

      <Section icon={MapPin} title="Address" sub="Where you live" />
      <Field label="Residential address" required full htmlFor="address" error={errorFor("address")}>
        <IconInput
          icon={MapPin}
          id="address"
          autoComplete="street-address"
          placeholder="House number, street, city"
          value={form.address}
          onChange={(e) => setField("address", e.target.value)}
          onBlur={() => touch("address")}
        />
      </Field>
      <Field label="Country" required htmlFor="country" error={errorFor("country")}>
        <IconSelect
          icon={Globe}
          id="country"
          value={form.country}
          onChange={(e) => setField("country", e.target.value)}
          onBlur={() => touch("country")}
        >
          <option value="">Select country</option>
          {COUNTRIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </IconSelect>
      </Field>
      <Field label="State" required htmlFor="state" error={errorFor("state")}>
        <IconSelect
          icon={Building2}
          id="state"
          value={form.state}
          onChange={(e) => setField("state", e.target.value)}
          onBlur={() => touch("state")}
        >
          <option value="">Select state</option>
          {NIGERIAN_STATES.map((s) => (
            <option key={s} value={s}>
              {STATE_LABELS[s] ?? s}
            </option>
          ))}
        </IconSelect>
      </Field>
    </div>
  );
}

/* ================= Step 2: Education details ================= */
export function EducationStep({ api, flush }: StepProps) {
  const { form, setField, touch, errorFor, setHasNetacad } = api;

  return (
    <div className={bodyClass(flush)}>
      <Section first icon={BookOpen} title="Academic background" sub="Your highest qualification and where you studied" />
      {NEW_FEATURES_ENABLED && (
        <Field label="Highest academic qualification" required full htmlFor="highestQualification" error={errorFor("highestQualification")}>
          <IconSelect
            icon={GraduationCap}
            id="highestQualification"
            value={form.highestQualification}
            onChange={(e) => setField("highestQualification", e.target.value)}
            onBlur={() => touch("highestQualification")}
          >
            <option value="">Select qualification</option>
            {QUALIFICATIONS.map((q) => (
              <option key={q}>{q}</option>
            ))}
          </IconSelect>
        </Field>
      )}
      <Field label="University / Institution" optional htmlFor="universityAttending">
        <IconInput
          icon={Building2}
          id="universityAttending"
          placeholder="e.g. University of Ilorin"
          value={form.universityAttending}
          onChange={(e) => setField("universityAttending", e.target.value)}
        />
      </Field>
      <Field label="Year of study / graduation" optional htmlFor="yearOfStudy" error={errorFor("yearOfStudy")}>
        <IconInput
          icon={CalendarDays}
          id="yearOfStudy"
          inputMode="numeric"
          maxLength={4}
          placeholder="e.g. 2024"
          value={form.yearOfStudy}
          onChange={(e) => setField("yearOfStudy", e.target.value)}
          onBlur={() => touch("yearOfStudy")}
        />
      </Field>
      <Field label="Previous certification" optional full htmlFor="previousCertification">
        <IconInput
          icon={ShieldCheck}
          id="previousCertification"
          placeholder="e.g. CompTIA A+, or None"
          value={form.previousCertification}
          onChange={(e) => setField("previousCertification", e.target.value)}
        />
      </Field>

      <Section icon={Network} title="Cisco NetAcad" sub="Your Cisco Networking Academy account for course access" />
      <Field label="Do you have a Cisco NetAcad account?" full>
        <ChoiceCards
          name="hasNetacadAccount"
          value={form.hasNetacadAccount ? "yes" : "no"}
          options={[
            { value: "yes", label: "Yes, I have one", hint: "We'll link it to your class" },
            { value: "no", label: "No, not yet", hint: "We'll create one for you" },
          ]}
          onChange={(v) => setHasNetacad(v === "yes")}
        />
      </Field>
      {form.hasNetacadAccount && (
        <Field label="NetAcad email or ID" optional full htmlFor="netacadId">
          <IconInput
            icon={Mail}
            id="netacadId"
            placeholder="Enter your NetAcad email or ID"
            value={form.netacadId}
            onChange={(e) => setField("netacadId", e.target.value)}
          />
        </Field>
      )}

      <Section icon={Wifi} title="5GB free data monthly for 12 months" sub="Choose the line we'll send your monthly data bundle to" />
      <Field label="Network" required full error={errorFor("preferredNetwork")}>
        <div role="radiogroup" aria-label="Network" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {NETWORKS.map((n) => {
            const on = form.preferredNetwork === n.value;
            return (
              <label key={n.value} className="cursor-pointer">
                <input
                  type="radio"
                  name="preferredNetwork"
                  value={n.value}
                  checked={on}
                  onChange={() => {
                    setField("preferredNetwork", n.value);
                    touch("preferredNetwork");
                  }}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    "relative flex min-h-[58px] items-center gap-2.5 rounded-xl border-[1.5px] px-3.5 py-3 text-[13.5px] font-bold transition peer-focus-visible:ring-[3px] peer-focus-visible:ring-brand/25",
                    on
                      ? "border-brand bg-brand-soft text-brand-dark shadow-[0_0_0_3px_rgba(26,92,99,.1)] dark:text-brand-ink"
                      : errorFor("preferredNetwork")
                        ? "border-accent-red text-ink-2"
                        : "border-line text-ink-2"
                  )}
                >
                  <i
                    aria-hidden
                    className="grid size-[34px] shrink-0 place-items-center rounded-[10px] text-[11px] font-extrabold not-italic"
                    style={{ background: n.bg, color: n.fg }}
                  >
                    {n.badge}
                  </i>
                  {n.label}
                </span>
              </label>
            );
          })}
        </div>
      </Field>
      <Field
        label="Number for free data"
        required
        htmlFor="numberForData"
        error={errorFor("numberForData")}
        extra={
          <button
            type="button"
            // Larger hit area on touch screens without moving the label row
            className="text-xs font-semibold text-brand hover:underline dark:text-brand-ink pointer-coarse:-my-3.5 pointer-coarse:py-3.5"
            onClick={() => {
              setField("numberForData", form.phoneNumber);
              touch("numberForData");
            }}
          >
            Same as WhatsApp
          </button>
        }
      >
        <IconInput
          icon={Phone}
          id="numberForData"
          type="tel"
          inputMode="tel"
          placeholder="0803 123 4567"
          maxLength={18}
          value={form.numberForData}
          onChange={(e) => setField("numberForData", e.target.value)}
          onBlur={() => touch("numberForData")}
        />
      </Field>
      <Field label="Referral code" optional htmlFor="referralCode">
        <IconInput
          icon={Gift}
          id="referralCode"
          autoComplete="off"
          placeholder="e.g. SNC-AB12"
          value={form.referralCode}
          onChange={(e) => setField("referralCode", e.target.value)}
        />
      </Field>
    </div>
  );
}

/* ================= Step 3: Documents ================= */
export function DocumentsStep({ api, keepFiles, flush }: StepProps) {
  const { files, setFile, processing, errorFor, form } = api;
  const placement = needsPlacementLetter(form);

  return (
    <div className={bodyClass(flush)}>
      <Field label="Passport photograph" required={!keepFiles} optional={keepFiles} error={errorFor("passport")}>
        <FileDrop
          label="passport photograph"
          file={files.passport}
          accept={FILE_RULES.passport.types.join(",")}
          hint={`Recent, plain background · JPG/PNG · max 1MB${keepFiles ? " · leave empty to keep the current one" : ""}`}
          invalid={!!errorFor("passport")}
          onFile={(f) => setFile("passport", f)}
          busy={processing.passport}
        />
      </Field>
      <Field label="School ID card / Valid ID" required={!keepFiles} optional={keepFiles} error={errorFor("schoolIdCard")}>
        <FileDrop
          label="school ID card"
          file={files.schoolIdCard}
          accept={FILE_RULES.schoolIdCard.types.join(",")}
          hint={`Front side, all text readable · JPG/PNG · max 1MB${keepFiles ? " · leave empty to keep the current one" : ""}`}
          invalid={!!errorFor("schoolIdCard")}
          onFile={(f) => setFile("schoolIdCard", f)}
          busy={processing.schoolIdCard}
        />
      </Field>
      {placement && (
        <Field label="SIWES / IT placement letter" required={!keepFiles} optional={keepFiles} error={errorFor("placementLetter")}>
          <FileDrop
            label="placement letter"
            file={files.placementLetter}
            accept={FILE_RULES.placementLetter.types.join(",")}
            hint="Letter from your school or employer · PDF/JPG/PNG · max 2MB"
            invalid={!!errorFor("placementLetter")}
            onFile={(f) => setFile("placementLetter", f)}
          busy={processing.placementLetter}
          />
        </Field>
      )}
      <div className="flex gap-3 rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-3.5 text-[13px] leading-normal text-[#92400e] dark:border-warn/40 dark:bg-warn-soft dark:text-warn sm:col-span-2">
        <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          Use good lighting and avoid glare. Blurry or cropped documents slow down your review.
          {!flush && " Files aren't saved in your draft, so re-select them if you refresh the page."}
        </span>
      </div>
    </div>
  );
}

export const STEP_META = [
  { n: 1, title: "Personal information", short: "Personal details", icon: UserRound },
  { n: 2, title: "Education details", short: "Education & data", icon: GraduationCap },
  { n: 3, title: "Document upload", short: "Documents", icon: FileUp },
  { n: 4, title: "Review your application", short: "Review & submit", icon: Hash },
] as const;
