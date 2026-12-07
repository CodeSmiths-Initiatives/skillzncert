import Link from "next/link";
import { cn } from "@/lib/utils";

/** "Create account | Log in" switch at the top of the auth card. */
export function AuthTabs({ active, registerHref, loginHref }: { active: "register" | "login"; registerHref: string; loginHref: string }) {
  const tab = (on: boolean) =>
    cn(
      "grid h-10 place-items-center rounded-[10px] pointer-coarse:h-11 text-sm font-bold transition",
      on ? "bg-surface text-brand-dark shadow-[0_1px_3px_rgba(15,23,42,.1)]" : "text-ink-3 hover:text-ink"
    );
  return (
    <nav aria-label="Account" className="mb-6 grid grid-cols-2 rounded-[13px] bg-line-2 p-1">
      <Link href={registerHref} className={tab(active === "register")} aria-current={active === "register" ? "page" : undefined}>
        Create account
      </Link>
      <Link href={loginHref} className={tab(active === "login")} aria-current={active === "login" ? "page" : undefined}>
        Log in
      </Link>
    </nav>
  );
}

export function AuthHeading({ title, lead, icon }: { title: string; lead: string; icon?: React.ReactNode }) {
  return (
    <>
      {icon && (
        <div className="mb-3.5 grid size-12 place-items-center rounded-[14px] bg-brand-soft text-brand">{icon}</div>
      )}
      <h1 className="mb-1.5 text-[26px] font-bold leading-tight tracking-[-.7px] text-ink">{title}</h1>
      <p className="mb-[22px] leading-normal text-ink-2">{lead}</p>
    </>
  );
}
