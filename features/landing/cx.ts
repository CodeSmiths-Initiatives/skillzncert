import s from "./landing.module.css";

/** Joins landing CSS-module class names: cx("btn", "primary", isOn && "on"). */
export function cx(...names: (string | false | null | undefined)[]): string {
  return names
    .filter((n): n is string => Boolean(n))
    .map((n) => {
      const cls = s[n];
      if (!cls && process.env.NODE_ENV !== "production") {
        console.warn(`[landing] unknown class "${n}"`);
      }
      return cls ?? "";
    })
    .join(" ");
}
