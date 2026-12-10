import { cn } from "@/lib/utils";

/**
 * The Sec-Concepts Networks logo, the one place it's drawn.
 * - "mark": the three tiles only (public/static/images/sec-mark.svg, cut from the logo artwork),
 *   for small spots next to the "Skillz'n'Cert" wordmark.
 * - "full": the complete logo (sec-logo.svg, artwork unchanged), for the footer and printed documents.
 * On dark backgrounds pass `backing` (a white card): the logo's dark grey text would vanish otherwise.
 * Pass `decorative` when the brand name is written right next to it (hidden from screen readers).
 */
const SRC = { mark: "/static/images/sec-mark.svg", full: "/static/images/sec-logo.svg" } as const;
/** width / height of each file's viewBox */
const RATIO = { mark: 12061.67 / 10399.63, full: 22030.15 / 12061.9 } as const;

type Props = {
  variant: "mark" | "full";
  /** Height in px for "mark", width in px for "full" (the other side follows the artwork). */
  size: number;
  backing?: boolean;
  decorative?: boolean;
  className?: string;
};

export function SecLogo({ variant, size, backing, decorative, className }: Props) {
  const width = variant === "mark" ? Math.round(size * RATIO.mark) : size;
  const height = variant === "mark" ? size : Math.round(size / RATIO.full);
  const img = (
    // eslint-disable-next-line @next/next/no-img-element -- static SVG, no optimisation needed (and it must print)
    <img
      src={SRC[variant]}
      width={width}
      height={height}
      alt={decorative ? "" : "Skillz'n'Cert"}
      aria-hidden={decorative || undefined}
      className={cn("block shrink-0", !backing && className)}
      style={{ width, height }}
      draggable={false}
    />
  );
  if (!backing) return img;
  return (
    <span className={cn("inline-block shrink-0 rounded-[10px] bg-white p-1.5 shadow-sm print:shadow-none", className)}>{img}</span>
  );
}
