"use client";

import { ClipboardCheck, Pencil } from "lucide-react";
import { CLASS_MODES, NETWORKS, PREFERRED_TIMES, STATE_LABELS } from "@/lib/application/fields";
import { formatPhone } from "@/lib/application/phone";
import { needsPlacementLetter } from "@/lib/application/validation";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import type { ApplicationFormApi, StepNumber } from "./useApplicationForm";

function formatDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

type Row = [label: string, value: string | undefined | null];

function Block({ title, step, rows, onEdit }: { title: string; step: StepNumber; rows: Row[]; onEdit: (s: StepNumber) => void }) {
  return (
    <div className="border-b border-line-2 py-4 last:border-0">
      <div className="mb-2.5 flex items-center gap-2.5">
        <b className="text-sm text-ink">{title}</b>
        <button
          type="button"
          onClick={() => onEdit(step)}
          className="ml-auto inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand hover:underline pointer-coarse:-my-3 pointer-coarse:min-h-11 pointer-coarse:px-2"
          aria-label={`Edit ${title.toLowerCase()}`}
        >
          <Pencil aria-hidden className="size-3.5" />
          Edit
        </button>
      </div>
      <dl className="grid grid-cols-2 gap-x-[18px] gap-y-2.5 md:grid-cols-3">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-[11px] font-bold uppercase tracking-[.5px] text-ink-3">{label}</dt>
            <dd className="break-words text-[13.5px] font-semibold text-ink">{value || <span className="font-normal text-ink-3">Not provided</span>}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function Review({ api, email }: { api: ApplicationFormApi; email: string }) {
  const { form, files, goTo } = api;
  const time = PREFERRED_TIMES.find((t) => t.value === form.preferredTime);

  const personal: Row[] = [
    ["Category", form.currentEducationLevel],
    ...(NEW_FEATURES_ENABLED
      ? ([
          ["Class mode", CLASS_MODES.find((m) => m.value === form.classMode)?.label],
          ["Preferred time", time ? `${time.label} · ${time.hours}` : ""],
          ["Preferred days", form.preferredDays.join(", ")],
          ["Start date", formatDate(form.preferredStartDate)],
        ] as Row[])
      : []),
    ["Name", `${form.firstName} ${form.lastName}`.trim()],
    ...(NEW_FEATURES_ENABLED ? ([["Date of birth", formatDate(form.dateOfBirth)]] as Row[]) : []),
    ["Language", form.preferredLanguage],
    ["WhatsApp", form.phoneNumber && formatPhone(form.phoneNumber)],
    ["Email", email],
    ["Address", form.address],
    ["State", STATE_LABELS[form.state] ?? form.state],
    ["Country", form.country],
  ];

  const education: Row[] = [
    ...(NEW_FEATURES_ENABLED ? ([["Highest qualification", form.highestQualification]] as Row[]) : []),
    ["Institution", form.universityAttending],
    ["Year", form.yearOfStudy],
    ["Previous certification", form.previousCertification],
    ["NetAcad account", form.hasNetacadAccount ? `Yes${form.netacadId ? ` · ${form.netacadId}` : ""}` : "No"],
    ["Data network", NETWORKS.find((n) => n.value === form.preferredNetwork)?.label],
    ["Data number", form.numberForData && formatPhone(form.numberForData)],
    ["Referral code", form.referralCode],
  ];

  const docs: Row[] = [
    ["Passport", files.passport?.name],
    ["School ID", files.schoolIdCard?.name],
    ...(needsPlacementLetter(form) ? ([["Placement letter", files.placementLetter?.name]] as Row[]) : []),
  ];

  return (
    <div className="px-5 pb-1 pt-2 sm:px-7">
      <Block title="Personal information" step={1} rows={personal} onEdit={goTo} />
      <Block title="Education & free data" step={2} rows={education} onEdit={goTo} />
      <Block title="Documents" step={3} rows={docs} onEdit={goTo} />
      <p className="flex items-center gap-2 pb-4 text-[13px] text-ink-3">
        <ClipboardCheck aria-hidden className="size-4 text-brand" />
        After you submit, you&apos;ll choose a payment plan to complete your enrolment.
      </p>
    </div>
  );
}
