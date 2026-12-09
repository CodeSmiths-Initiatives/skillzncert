import { SecLogo } from "@/components/brand/SecLogo";

/** Sec-Concepts tiles for the landing header (the wordmark is written next to it). */
export function LogoMark({ className }: { className?: string }) {
  return <SecLogo variant="mark" size={44} decorative className={className} />;
}
