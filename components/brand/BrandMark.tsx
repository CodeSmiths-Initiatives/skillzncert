import { site } from "@/lib/config/site";
import { cn } from "@/lib/utils";

type BrandMarkProps = {
  subtitle?: string;
  className?: string;
  /** Light text for use on dark/photo backgrounds. */
  inverted?: boolean;
};

/** "SC" mark with the red dot, plus the product name — as in the portal/admin designs. */
export function BrandMark({ subtitle, className, inverted }: BrandMarkProps) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <div className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-[15px] font-extrabold text-white shadow-[0_6px_16px_-4px_rgba(26,92,99,.55)]">
        SC
        <span
          aria-hidden
          className="absolute -right-[3px] -top-[3px] size-[11px] rounded-full border-2 border-surface bg-accent-red"
        />
      </div>
      <div className="min-w-0">
        <b className={cn("block text-base font-bold tracking-tight", inverted ? "text-white" : "text-ink")}>
          {site.name}
        </b>
        {subtitle && (
          <small className={cn("block truncate text-[11.5px]", inverted ? "text-white/75" : "text-ink-3")}>
            {subtitle}
          </small>
        )}
      </div>
    </div>
  );
}
