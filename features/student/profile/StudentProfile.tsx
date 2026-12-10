"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Edit3, IdCard, Printer, Save, Upload, UserRound, X } from "lucide-react";
import { EmptyState, LoadingBlock, PageHeader, Panel, SectionError } from "@/components/dashboard/ui";
import { FormAlert } from "@/components/form/FormAlert";
import { BrandMark } from "@/components/brand/BrandMark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { compressImageForUpload } from "@/lib/application/compress-image";
import { categoryOptions, COUNTRIES, NETWORKS, NIGERIAN_STATES, STATE_LABELS } from "@/lib/application/fields";
import { formatPhone } from "@/lib/application/phone";
import type { EnrollmentData } from "@/lib/services/enrollment.service";
import { shortDate, studentNumber } from "@/lib/student/format";
import { printElement } from "@/lib/student/print";
import { useStudentPayments } from "../payments/useStudentPayments";
import { useEnrollment } from "../useStudentBasics";
import { useProfile, type ProfileForm } from "./useProfile";

export function StudentProfile({ email }: { email: string }) {
  const { enrollment, state, reload } = useEnrollment();

  if (state === "loading") return <Shell><Panel><LoadingBlock label="Loading your profile…" /></Panel></Shell>;
  if (state === "error") return <Shell><Panel><SectionError message="We couldn't load your profile. Check your connection and try again." onRetry={reload} /></Panel></Shell>;
  if (!enrollment)
    return (
      <Shell>
        <Panel>
          <EmptyState
            icon={UserRound}
            title="No application yet"
            text="Your profile is created when you submit your application."
            action={
              <Button asChild>
                <Link href="/onboarding">
                  Start application <ArrowRight />
                </Link>
              </Button>
            }
          />
        </Panel>
      </Shell>
    );

  return <ProfileBody key={enrollment.updatedAt} enrollment={enrollment} email={email} onSaved={reload} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <PageHeader title="Profile" />
      {children}
    </div>
  );
}

function Row({ label, value, children, error, full }: { label: string; value?: React.ReactNode; children?: React.ReactNode; error?: string; full?: boolean }) {
  return (
    <div className={full ? "sm:col-span-2" : undefined} data-state={error ? "error" : undefined}>
      <dt className="mb-1 text-[11px] font-bold uppercase tracking-[.5px] text-ink-3">{label}</dt>
      <dd className="text-sm font-semibold text-ink [overflow-wrap:anywhere]">{children ?? (value || <span className="font-normal text-ink-3">Not provided</span>)}</dd>
      {error && <p role="alert" className="mt-1 text-xs font-medium text-accent-red">{error}</p>}
    </div>
  );
}

function ProfileBody({ enrollment, email, onSaved }: { enrollment: EnrollmentData; email: string; onSaved: () => void }) {
  const p = useProfile(enrollment, onSaved);
  const { form, set, errors, editing } = p;

  const text = (key: keyof ProfileForm, label: string, opts: { type?: string; inputMode?: "tel" | "numeric"; maxLength?: number; display?: string } = {}) => (
    <Row label={label} value={opts.display ?? String(form[key] ?? "")} error={editing ? errors[key] : undefined}>
      {editing ? (
        <Input
          aria-label={label}
          className="h-10 pointer-coarse:h-11"
          type={opts.type}
          inputMode={opts.inputMode}
          maxLength={opts.maxLength}
          value={String(form[key] ?? "")}
          aria-invalid={errors[key] ? true : undefined}
          onChange={(e) => set(key, e.target.value as never)}
        />
      ) : undefined}
    </Row>
  );

  const select = (key: keyof ProfileForm, label: string, options: readonly { value: string; label: string }[], display?: string) => (
    <Row label={label} value={display ?? String(form[key] ?? "")}>
      {editing ? (
        <Select aria-label={label} className="h-10 pointer-coarse:h-11" value={String(form[key] ?? "")} onChange={(e) => set(key, e.target.value as never)}>
          <option value="">Select…</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      ) : undefined}
    </Row>
  );

  return (
    <div>
      <PageHeader
        title="Profile"
        sub="Your enrolment details and student ID card."
        actions={
          editing ? (
            <>
              <Button variant="outline" size="sm" onClick={p.cancel} disabled={p.isPending}>
                <X /> Cancel
              </Button>
              <Button size="sm" onClick={p.save} loading={p.isPending}>
                {!p.isPending && <Save />} Save changes
              </Button>
            </>
          ) : (
            <Button variant="outline" size="sm" onClick={() => p.setEditing(true)}>
              <Edit3 /> Edit profile
            </Button>
          )
        }
      />
      {p.formError && (
        <div className="mb-4">
          <FormAlert>{p.formError}</FormAlert>
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Panel title="Personal information">
            <dl className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2">
              {text("firstName", "First name", { maxLength: 20 })}
              {text("lastName", "Last name", { maxLength: 20 })}
              {text("phoneNumber", "WhatsApp number", { type: "tel", inputMode: "tel", maxLength: 18, display: formatPhone(form.phoneNumber) })}
              <Row label="Email" value={email} />
              {text("preferredLanguage", "Preferred language")}
            </dl>
          </Panel>
          <Panel title="Contact & address">
            <dl className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2">
              {text("address", "Residential address")}
              {select("state", "State", NIGERIAN_STATES.map((s) => ({ value: s, label: STATE_LABELS[s] ?? s })), STATE_LABELS[form.state] ?? form.state)}
              {select("country", "Country", COUNTRIES.map((c) => ({ value: c, label: c })))}
            </dl>
          </Panel>
          <Panel title="Education">
            <dl className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2">
              {select("currentEducationLevel", "Category", categoryOptions(enrollment.currentEducationLevel))}
              {text("yearOfStudy", "Year of study", { inputMode: "numeric", maxLength: 4 })}
              {text("universityAttending", "Institution")}
              {text("previousCertification", "Previous certification")}
              <Row label="NetAcad account">
                {editing ? (
                  <Select
                    aria-label="NetAcad account"
                    className="h-10 pointer-coarse:h-11"
                    value={form.hasNetacadAccount ? "yes" : "no"}
                    onChange={(e) => {
                      set("hasNetacadAccount", e.target.value === "yes");
                      set("netacadId", "");
                    }}
                  >
                    <option value="no">No</option>
                    <option value="yes">Yes</option>
                  </Select>
                ) : form.hasNetacadAccount ? (
                  "Yes"
                ) : (
                  "No"
                )}
              </Row>
              {form.hasNetacadAccount && text("netacadId", "NetAcad email or ID")}
            </dl>
          </Panel>
          <Panel title="Free data & referral">
            <dl className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2">
              {select("preferredNetwork", "Data network", NETWORKS.map((n) => ({ value: n.value, label: n.label })), NETWORKS.find((n) => n.value === form.preferredNetwork)?.label)}
              {text("numberForData", "Number for free data", { type: "tel", inputMode: "tel", maxLength: 18, display: formatPhone(form.numberForData) })}
              {text("referralCode", "Referral code")}
            </dl>
          </Panel>
          <Panel title="Documents">
            <div className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2">
              <DocumentTile label="Passport photograph" url={enrollment.passport?.url} file={p.passport} onFile={p.setPassport} editing={editing} error={editing ? errors.passport : undefined} />
              <DocumentTile label="School ID card" url={enrollment.schoolIdCard?.url} file={p.schoolId} onFile={p.setSchoolId} editing={editing} error={editing ? errors.schoolIdCard : undefined} />
            </div>
          </Panel>
        </div>

        <IdCardPanel enrollment={enrollment} email={email} />
      </div>
    </div>
  );
}

function DocumentTile({ label, url, file, onFile, editing, error }: { label: string; url?: string; file: File | null; onFile: (f: File | null) => void; editing: boolean; error?: string }) {
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null); // eslint-disable-line react-hooks/set-state-in-effect -- derived from the file prop
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const shown = preview ?? url;

  return (
    <div>
      <p className="mb-2 text-[11px] font-bold uppercase tracking-[.5px] text-ink-3">{label}</p>
      <div className="grid h-40 place-items-center overflow-hidden rounded-xl border border-line bg-surface-2">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element -- Strapi media URL or local preview (host not configured for next/image)
          <img src={shown} alt={preview ? `${label} (new)` : label} className="max-h-full max-w-full object-contain" />
        ) : (
          <span className="text-sm text-ink-3">Not uploaded</span>
        )}
      </div>
      {editing && (
        <div className="mt-2">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink-2 transition focus-within:ring-[3px] focus-within:ring-brand/25 hover:border-brand">
            <input
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              onChange={async (e) => {
                const picked = e.target.files?.[0] ?? null;
                e.target.value = "";
                if (!picked) return;
                // Large phone photos are resized first; the 1MB check runs on the result
                setBusy(true);
                const prepared = await compressImageForUpload(picked);
                setBusy(false);
                onFile(prepared);
              }}
            />
            {busy ? (
              <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
            ) : (
              <Upload aria-hidden className="size-4" />
            )}
            {busy ? "Preparing photo…" : file ? "Choose another photo" : `Replace ${label.toLowerCase()}`}
          </label>
          {file && !error && <span className="mt-1 block text-xs text-brand-ink [overflow-wrap:anywhere]">Will replace on save: {file.name}</span>}
          {error && <span role="alert" className="mt-1 block text-xs font-medium text-accent-red">{error}</span>}
        </div>
      )}
    </div>
  );
}

function IdCardPanel({ enrollment, email }: { enrollment: EnrollmentData; email: string }) {
  const pay = useStudentPayments();
  const validUntil = pay.planPayment?.expiryDate;

  return (
    <Panel
      title="Student ID card"
      action={
        enrollment.isPaymentDone && (
          <Button variant="outline" size="sm" onClick={() => printElement("id-card")}>
            <Printer /> Print
          </Button>
        )
      }
    >
      {!enrollment.isPaymentDone ? (
        <EmptyState icon={IdCard} title="Available after payment" text="Your ID card is issued once your enrolment is paid." />
      ) : (
        <div id="id-card" className="mx-auto w-full max-w-[320px] overflow-hidden rounded-2xl border border-line bg-surface shadow-pop print:max-w-[86mm]">
          <div className="bg-gradient-to-br from-brand to-brand-dark px-4 py-3 text-white">
            <BrandMark subtitle="Student ID" inverted />
          </div>
          <div className="flex gap-3 p-4">
            <div className="h-[96px] w-[76px] shrink-0 overflow-hidden rounded-lg border border-line bg-surface-2">
              {enrollment.passport?.url && (
                // eslint-disable-next-line @next/next/no-img-element -- Strapi media URL
                <img src={enrollment.passport.url} alt="Passport photograph" className="size-full object-cover" />
              )}
            </div>
            <dl className="min-w-0 text-xs">
              <dt className="sr-only">Name</dt>
              <dd className="text-base font-bold leading-snug text-ink [overflow-wrap:anywhere]">
                {enrollment.firstName} {enrollment.lastName}
              </dd>
              <dt className="mt-1.5 text-[10px] font-bold uppercase tracking-[.5px] text-ink-3">Student no.</dt>
              <dd className="font-mono font-semibold text-ink">{studentNumber(enrollment.id)}</dd>
              <dt className="mt-1.5 text-[10px] font-bold uppercase tracking-[.5px] text-ink-3">Batch</dt>
              <dd className="font-semibold text-ink">{enrollment.batchName ?? "To be assigned"}</dd>
            </dl>
          </div>
          <div className="flex items-center justify-between border-t border-line-2 px-4 py-2.5 text-[11px] text-ink-3">
            <span className="truncate">{email}</span>
            <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand-ink">
              <BadgeCheck className="size-3.5" /> {validUntil ? `Valid to ${shortDate(validUntil)}` : "Enrolled"}
            </span>
          </div>
        </div>
      )}
    </Panel>
  );
}
