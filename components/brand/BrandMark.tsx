import { site } from "@/lib/config/site";
import { cn } from "@/lib/utils";
import { SecLogo } from "./SecLogo";

type BrandMarkProps = {
  subtitle?: string;
  className?: string;
  /** Light text for use on dark/photo backgrounds; the mark sits on a white chip. */
  inverted?: boolean;
  /** Printed documents (receipts, statements, reports): the full logo, with the name under it. */
  document?: boolean;
};

/** Sec-Concepts tiles + the product name (portal/admin headers, auth pages, documents). */
export function BrandMark({ subtitle, className, inverted, document }: BrandMarkProps) {
  if (document) {
    return (
      <div className={cn("flex min-w-0 flex-col items-start gap-2", className)}>
        <SecLogo variant="full" size={150} decorative />
        <div className="min-w-0">
          <b className="block text-base font-bold tracking-tight text-ink">{site.name}</b>
          {subtitle && <small className="block text-[11.5px] text-ink-3">{subtitle}</small>}
        </div>
      </div>
    );
  }
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      {/* The name is written next to it, so the logo is decorative here */}
      {inverted ? <SecLogo variant="mark" size={28} backing decorative /> : <SecLogo variant="mark" size={40} decorative />}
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
