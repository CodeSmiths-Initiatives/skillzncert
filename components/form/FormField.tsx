import { AlertCircle, Check } from "lucide-react";

type Props = {
  label: string;
  error?: string;
  success?: boolean;
  children: React.ReactNode;
};

/**
 * Label + control + message. Sets data-state on a named group so the
 * Input/Select/Textarea inside pick up the error/success border.
 */
export function FormField({ label, error, success, children }: Props) {
  const state = error ? "error" : success ? "success" : undefined;

  return (
    <div className="group/field flex flex-col gap-[7px]" data-state={state}>
      <label className="text-[12.5px] font-semibold text-ink-2">{label}</label>

      {children}

      {error && (
        <p className="flex items-center gap-1 text-xs font-medium text-accent-red" role="alert">
          <AlertCircle aria-hidden className="size-3.5" />
          {error}
        </p>
      )}

      {!error && success && (
        <p className="flex items-center gap-1 text-xs font-medium text-brand-ink">
          <Check aria-hidden className="size-3.5" />
          Looks good
        </p>
      )}
    </div>
  );
}
