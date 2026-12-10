"use client";

import { useEffect, useState } from "react";
import { Banknote, Pencil, Printer, UserRound } from "lucide-react";
import { getEnrolleeProfileAction } from "@/actions/enrollment/admin-enrollee.actions";
import { BrandMark } from "@/components/brand/BrandMark";
import { StatusPill } from "@/components/dashboard/ui";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { RecordPaymentBody } from "@/features/admin/payments/RecordPayment";
import type { EnrolleeProfile } from "@/lib/application/admin-enrollee";
import { STATE_LABELS } from "@/lib/application/fields";
import { formatPhone } from "@/lib/application/phone";
import { ADMIN_TOOLS_ENABLED } from "@/lib/config/features";
import { site } from "@/lib/config/site";
import { nairaFromKobo, shortDate, studentNumber } from "@/lib/student/format";
import { printElement } from "@/lib/student/print";
import { cn } from "@/lib/utils";
import { EnrolleeForm } from "./EnrolleeForm";

export type EnrolleeTab = "profile" | "payment";

function Tabs({ tab, onTab }: { tab: EnrolleeTab; onTab: (t: EnrolleeTab) => void }) {
  const items: [EnrolleeTab, string, typeof UserRound][] = [
    ["profile", "Profile", UserRound],
    ["payment", "Payment", Banknote],
  ];
  return (
    <div role="tablist" aria-label="Enrollee" className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
      {items.map(([key, label, Icon]) => (
        <button
          key={key}
          type="button"
          role="tab"
          id={`enrollee-tab-${key}`}
          aria-selected={tab === key}
          aria-controls={`enrollee-panel-${key}`}
          onClick={() => onTab(key)}
          className={cn(
            "flex min-h-10 items-center justify-center gap-2 rounded-[10px] text-sm font-bold transition-colors pointer-coarse:min-h-11",
            tab === key ? "bg-surface text-ink shadow-sm" : "text-ink-2 hover:text-ink"
          )}
        >
          <Icon aria-hidden className="size-4" />
          {label}
        </button>
      ))}
    </div>
  );
}

function ProfileView({ p, onEdit }: { p: EnrolleeProfile; onEdit: () => void }) {
  const f = p.form;
  const rows: [string, string | undefined][] = [
    ["Category", f.currentEducationLevel],
    ["Plan", p.planName ?? undefined],
    ["Address", f.address],
    ["Location", [STATE_LABELS[f.state] ?? f.state, f.country].filter(Boolean).join(", ")],
    ["Institution", f.universityAttending],
    ["Year of study", f.yearOfStudy],
    ["Previous certification", f.previousCertification],
    ["Language", f.preferredLanguage],
    ["NetAcad", f.hasNetacadAccount ? `Yes${f.netacadId ? ` · ${f.netacadId}` : ""}` : "No"],
    ["Free data", [f.preferredNetwork, f.numberForData].filter(Boolean).join(" · ")],
    ["Referral code", f.referralCode],
    ["Applied", shortDate(p.createdAt)],
  ];
  return (
    <div>
      <div id="enrollee-print" className="rounded-xl border border-line p-5">
        <div className="flex items-start justify-between gap-3">
          <BrandMark subtitle={site.partnerLine} document />
          <span className="font-mono text-xs text-ink-3">{studentNumber(p.id)}</span>
        </div>
        <div className="mt-4 flex gap-4">
          {p.passportUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- Strapi media URL
            <img src={p.passportUrl} alt="Passport photograph" className="h-28 w-24 shrink-0 rounded-lg border border-line object-cover" />
          )}
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <h3 className="text-xl font-bold text-ink">{f.firstName} {f.lastName}</h3>
            <p className="text-sm text-ink-2">{p.email || "No portal account"} · {formatPhone(f.phoneNumber)}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <StatusPill tone={p.isPaymentDone ? "ok" : "warn"}>{p.isPaymentDone ? "Paid" : "Awaiting payment"}</StatusPill>
              <StatusPill tone="neutral">{p.batchName ?? "No batch"}</StatusPill>
            </div>
          </div>
        </div>
        <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[11px] font-bold uppercase tracking-[.5px] text-ink-3">{k}</dt>
              <dd className="font-semibold text-ink [overflow-wrap:anywhere]">{v || "—"}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex flex-wrap gap-x-5 print:hidden">
          {p.schoolIdCardUrl && (
            <a href={p.schoolIdCardUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold text-brand-ink hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">
              Open school ID card
            </a>
          )}
          {p.placementLetterUrl && (
            <a href={p.placementLetterUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold text-brand-ink hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">
              Open placement letter
            </a>
          )}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => printElement("enrollee-print")}><Printer /> Print</Button>
        <Button onClick={onEdit}><Pencil /> Edit profile</Button>
      </div>
    </div>
  );
}

type Loaded = { documentId: string; profile?: EnrolleeProfile; error?: string };

function EnrolleeBody({ documentId, initialTab, onChanged, onClose }: { documentId: string; initialTab: EnrolleeTab; onChanged: () => void; onClose: () => void }) {
  // With the admin tools switched off there's no Payment tab (recording payments is one of them)
  const [tab, setTab] = useState<EnrolleeTab>(ADMIN_TOOLS_ENABLED ? initialTab : "profile");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [payKey, setPayKey] = useState(0);
  const current = loaded?.documentId === documentId ? loaded : null;

  useEffect(() => {
    let live = true;
    getEnrolleeProfileAction(documentId).then((r) => {
      if (live) setLoaded(r.ok ? { documentId, profile: r.data } : { documentId, error: r.message });
    });
    return () => {
      live = false;
    };
  }, [documentId]);

  const switchTab = (t: EnrolleeTab) => {
    setTab(t);
    setEditing(false);
    setNotice(null);
  };

  return (
    <div className="pb-2">
      {ADMIN_TOOLS_ENABLED && <Tabs tab={tab} onTab={switchTab} />}
      {notice && <div className="mb-4"><FormAlert tone="success">{notice}</FormAlert></div>}

      <div {...(ADMIN_TOOLS_ENABLED ? { role: "tabpanel", id: `enrollee-panel-${tab}`, "aria-labelledby": `enrollee-tab-${tab}` } : {})}>
        {tab === "profile" || !ADMIN_TOOLS_ENABLED ? (
          current?.error ? (
            <FormAlert>{current.error}</FormAlert>
          ) : !current?.profile ? (
            <p className="py-6 text-center text-sm text-ink-3">Loading profile…</p>
          ) : editing ? (
            <EnrolleeForm
              mode="edit"
              profile={current.profile}
              onCancel={() => setEditing(false)}
              onSaved={(p) => {
                setLoaded({ documentId, profile: p });
                setEditing(false);
                setNotice(`Profile updated for ${p.form.firstName} ${p.form.lastName}. The student sees the changes in their portal.`);
                onChanged();
              }}
            />
          ) : (
            <ProfileView p={current.profile} onEdit={() => { setNotice(null); setEditing(true); }} />
          )
        ) : (
          <RecordPaymentBody
            key={payKey}
            fixedTarget={documentId}
            onClose={onClose}
            onSaved={(r) => {
              setNotice(`${nairaFromKobo(r.totalKobo)} ${r.method.toLowerCase()} payment recorded (${r.reference}).`);
              setPayKey((k) => k + 1);
              getEnrolleeProfileAction(documentId).then((x) => x.ok && setLoaded({ documentId, profile: x.data }));
              onChanged();
            }}
          />
        )}
      </div>
    </div>
  );
}

/** Enrollee details with Profile (view / edit) and Payment (record a manual payment, admin tools switch only) tabs. */
export function EnrolleeModal({
  documentId,
  initialTab = "profile",
  onClose,
  onChanged,
}: {
  documentId: string | null;
  initialTab?: EnrolleeTab;
  onClose: () => void;
  onChanged: () => void;
}) {
  return (
    <Modal isOpen={!!documentId} onClose={onClose} title="Enrollee" size="md">
      {documentId && <EnrolleeBody key={`${documentId}-${initialTab}`} documentId={documentId} initialTab={initialTab} onChanged={onChanged} onClose={onClose} />}
    </Modal>
  );
}
