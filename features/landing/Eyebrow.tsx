import { cx } from "./cx";

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className={cx("eyebrow")}>
      <span className={cx("dot")} />
      {children}
    </p>
  );
}
