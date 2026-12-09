"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { adminCreateEnrolleeAction, adminUpdateEnrolleeAction } from "@/actions/enrollment/admin-enrollee.actions";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import { DocumentsStep, EducationStep, PersonalStep } from "@/features/application/steps";
import type { AddEnrolleeResult, EnrolleeProfile } from "@/lib/application/admin-enrollee";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import { SEMESTERS } from "@/lib/semester/semesters";
import { Select } from "@/components/ui/select";
import { MockBadge } from "@/components/dashboard/ui";
import { useEnrolleeForm } from "./useEnrolleeForm";

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="mt-5 border-t border-line pt-4 text-base font-bold text-ink first:mt-0 first:border-0 first:pt-0">{children}</h3>;
}

/** Add a student (office / phone sign-up) or edit one: the application form's three sections on one page. */
export function EnrolleeForm(
  props:
    | { mode: "add"; onAdded: (r: AddEnrolleeResult, recordPayment: boolean) => void; onCancel: () => void }
    | { mode: "edit"; profile: EnrolleeProfile; onSaved: (p: EnrolleeProfile) => void; onCancel: () => void }
) {
  const edit = props.mode === "edit" ? props.profile : null;
  const f = useEnrolleeForm({ mode: props.mode, initial: edit?.form ?? null, initialEmail: edit?.email ?? "" });
  const [payNext, setPayNext] = useState(true);
  const [startingSemester, setStartingSemester] = useState(1);
  const root = useRef<HTMLDivElement>(null);

  // Bring the first problem into view
  useEffect(() => {
    if (!f.focusTick) return;
    const el = root.current?.querySelector<HTMLElement>('[data-state="error"] input:not([type=file]), [data-state="error"] select, [data-state="error"] button, [role="alert"]');
    el?.scrollIntoView({ block: "center" });
    if (el && el.tagName !== "SPAN" && el.tagName !== "DIV") el.focus({ preventScroll: true });
  }, [f.focusTick]);

  const save = () =>
    f.submit(async (fd) => {
      if (props.mode === "add") {
        if (NEW_FEATURES_ENABLED) fd.append("startingSemester", String(startingSemester));
        const r = await adminCreateEnrolleeAction(fd);
        if (!r.ok) return r.message;
        props.onAdded(r.data, payNext);
        return null;
      }
      const r = await adminUpdateEnrolleeAction(props.profile.documentId, fd);
      if (!r.ok) return r.message;
      props.onSaved(r.data);
      return null;
    });

  return (
    <div ref={root} className="pb-1">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Heading>Personal information</Heading>
        <PersonalStep
          flush
          api={f.api}
          email={f.email}
          emailInput={props.mode === "add" ? { onChange: f.setEmail, onBlur: f.touchEmail, error: f.emailError } : undefined}
          emailHint={edit ? (edit.hasAccount ? "Their login email. It can't be changed here." : "No portal account") : undefined}
        />
        <Heading>Education and free data</Heading>
        <EducationStep flush api={f.api} email={f.email} />
        <Heading>Documents</Heading>
        <DocumentsStep flush api={f.api} email={f.email} keepFiles={props.mode === "edit"} />

        {props.mode === "add" && NEW_FEATURES_ENABLED && (
          <>
            <Heading>
              <span className="flex items-center gap-2">Semester <MockBadge /></span>
            </Heading>
            <label className="mt-2 flex max-w-sm flex-col gap-1.5 text-[12.5px] font-semibold text-ink-2">
              Starting semester
              <Select value={startingSemester} onChange={(e) => setStartingSemester(Number(e.target.value))}>
                {Array.from({ length: SEMESTERS }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    Semester {i + 1}
                    {i ? " (transfer)" : ""}
                  </option>
                ))}
              </Select>
              <span className="text-xs font-normal text-ink-3">Transfer students can start in a later semester.</span>
            </label>
          </>
        )}

        {props.mode === "add" && (
          <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-ink-2">
            <input type="checkbox" checked={payNext} onChange={(e) => setPayNext(e.target.checked)} className="size-5 accent-[var(--brand)]" />
            Record their first payment next
          </label>
        )}

        {f.formError && <div className="mt-4"><FormAlert>{f.formError}</FormAlert></div>}

        <div className="sticky -bottom-4 -mx-6 -mb-4 mt-4 flex flex-wrap-reverse justify-end gap-2 border-t border-line bg-surface px-6 pt-3 pb-4 max-sm:-mx-5 max-sm:px-5 max-sm:[&>*]:flex-1">
          <Button type="button" variant="outline" onClick={props.onCancel} disabled={f.isPending}>Cancel</Button>
          <Button type="submit" loading={f.isPending}>
            {!f.isPending && <Check />} {props.mode === "add" ? "Add enrollee" : "Save changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}
