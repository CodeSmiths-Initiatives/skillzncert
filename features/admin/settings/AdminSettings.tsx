"use client";

import { useState, useTransition } from "react";
import { KeyRound, Lock, Mail, Save, User } from "lucide-react";
import { changePasswordAction } from "@/actions/user/change-password.actions";
import { PageHeader, Panel } from "@/components/dashboard/ui";
import { AuthField } from "@/components/form/AuthField";
import { FormAlert } from "@/components/form/FormAlert";
import { PasswordRules } from "@/components/form/PasswordRules";
import { useToast } from "@/components/toast/ToastContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import { useAccountSettings } from "@/lib/hooks/useAccountSettings";
import { AcademicSettings } from "@/features/admin/semesters/AcademicSettings";

export function AdminSettings({ username, email }: { username: string; email: string }) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Settings" sub="Your account and security." />
      <div className="grid gap-5 xl:grid-cols-2">
        <AccountCard username={username} email={email} />
        <SecurityCard />
      </div>
      {NEW_FEATURES_ENABLED && <AcademicSettings />}
      {NEW_FEATURES_ENABLED && <NotificationsCard />}
    </div>
  );
}

function AccountCard({ username, email }: { username: string; email: string }) {
  const { showToast } = useToast();
  const a = useAccountSettings({
    initialUsername: username,
    initialEmail: email,
    onSuccess: (message) => showToast({ type: "success", title: "Account updated", description: message }),
    onError: (message) => showToast({ type: "error", title: "Couldn't save", description: message }),
  });
  const errs = a.errors as unknown as Record<string, string | undefined>;

  return (
    <Panel title="Account">
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-[12.5px] font-semibold text-ink-2">Username</span>
          <div className="relative flex items-center">
            <User className="pointer-events-none absolute left-3.5 size-4 text-ink-3" aria-hidden />
            <Input className="pl-10" value={a.formData.username} onChange={(e) => a.handleChange("username", e.target.value)} aria-invalid={errs.username ? true : undefined} />
          </div>
          {errs.username && <span role="alert" className="text-xs font-medium text-accent-red">{errs.username}</span>}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[12.5px] font-semibold text-ink-2">Email</span>
          <div className="relative flex items-center">
            <Mail className="pointer-events-none absolute left-3.5 size-4 text-ink-3" aria-hidden />
            <Input className="pl-10" type="email" value={a.formData.email} onChange={(e) => a.handleChange("email", e.target.value)} aria-invalid={errs.email ? true : undefined} />
          </div>
          {errs.email && <span role="alert" className="text-xs font-medium text-accent-red">{errs.email}</span>}
        </label>
        <div className="flex gap-2">
          <Button onClick={a.handleSubmit} disabled={!a.canSubmit} loading={a.isPending}>{!a.isPending && <Save />} Save changes</Button>
          {a.isDirty && <Button variant="outline" onClick={a.resetForm} disabled={a.isPending}>Cancel</Button>}
        </div>
      </div>
    </Panel>
  );
}

function SecurityCard() {
  const { showToast } = useToast();
  const [form, setForm] = useState({ current: "", password: "", confirm: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      setError(null);
      const r = await changePasswordAction({ currentPassword: form.current, password: form.password, passwordConfirmation: form.confirm });
      if (!r.ok) return setError(r.message);
      setForm({ current: "", password: "", confirm: "" });
      showToast({ type: "success", title: "Password changed", description: "Use your new password next time you log in." });
    });

  return (
    <Panel title="Change password">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {error && <FormAlert>{error}</FormAlert>}
        <AuthField label="Current password" icon={Lock} type="password" revealable autoComplete="current-password" value={form.current} onChange={(e) => setForm((f) => ({ ...f, current: e.target.value }))} />
        <AuthField label="New password" icon={KeyRound} type="password" revealable autoComplete="new-password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}>
          <PasswordRules password={form.password} />
        </AuthField>
        <AuthField label="Confirm new password" icon={KeyRound} type="password" revealable autoComplete="new-password" value={form.confirm} onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))} />
        <Button type="submit" loading={pending} disabled={!form.current || !form.password || !form.confirm}>Change password</Button>
      </form>
    </Panel>
  );
}

/** Flag only until the preferences are stored in Strapi (BACKEND_TODO.md). Same local behaviour as before. */
function NotificationsCard() {
  const [prefs, setPrefs] = useState({ email: true, sms: false, push: true, payments: true });
  const items: [keyof typeof prefs, string, string][] = [
    ["email", "Email notifications", "Updates about enrolments and payments by email"],
    ["sms", "SMS notifications", "Important alerts by text message"],
    ["push", "Push notifications", "Alerts in your browser"],
    ["payments", "New payment alerts", "Tell me when a student pays"],
  ];
  return (
    <Panel title="Notification preferences">
      <ul className="divide-y divide-line-2">
        {items.map(([key, title, hint]) => (
          <li key={key} className="flex items-center gap-4 py-3">
            <div className="flex-1">
              <p className="font-semibold text-ink">{title}</p>
              <p className="text-xs text-ink-3">{hint}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs[key]}
              aria-label={title}
              onClick={() => setPrefs((p) => ({ ...p, [key]: !p[key] }))}
              className={`relative h-6 w-11 shrink-0 rounded-full transition after:absolute after:-inset-y-2.5 after:inset-x-0 after:content-[''] ${prefs[key] ? "bg-brand" : "bg-line"}`}
            >
              <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${prefs[key] ? "left-[22px]" : "left-0.5"}`} />
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
