import { cx } from "./cx";

/** Shield-check mark from the landing design. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={`${cx("mark")} ${className ?? ""}`} aria-hidden="true">
      <svg width="24" height="24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
        <path d="M12 2.5 4.5 5.5v6c0 4.6 3.2 8.6 7.5 10 4.3-1.4 7.5-5.4 7.5-10v-6z" />
        <path d="m8.5 12 2.5 2.5 4.5-5" />
      </svg>
    </span>
  );
}
