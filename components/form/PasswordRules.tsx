import { cn } from "@/lib/utils";
import { passwordChecks } from "@/lib/auth/validation";

/** Live password requirement chips (same rule as validation: 8–15 chars, upper, lower, number, symbol). */
export function PasswordRules({ password }: { password: string }) {
  const c = passwordChecks(password);
  const rules = [
    { on: c.length, label: "8–15 characters" },
    { on: c.upper && c.lower, label: "Upper & lower case" },
    { on: c.number, label: "Number" },
    { on: c.symbol, label: "Symbol (@$!%*?&_)" },
  ];
  return (
    <ul className="mt-0.5 flex flex-wrap gap-1.5" aria-label="Password requirements">
      {rules.map((r) => (
        <li
          key={r.label}
          className={cn(
            "inline-flex items-center gap-[5px] rounded-full px-[9px] py-1 text-[11.5px] font-semibold transition",
            r.on ? "bg-brand-soft text-brand-dark" : "bg-line-2 text-ink-3"
          )}
        >
          <span
            aria-hidden
            className={cn("rounded-full transition-all", r.on ? "size-2.5 bg-brand" : "size-1.5 bg-[#c3ccd8]")}
          />
          {r.label}
          <span className="sr-only">{r.on ? " (met)" : " (not met)"}</span>
        </li>
      ))}
    </ul>
  );
}
