"use client";

import Link from "next/link";
import { LogOut, X } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { isNavItemActive, type NavGroup } from "@/lib/config/dashboard-nav";
import { cn } from "@/lib/utils";
import { NavCount } from "./NavCount";

type DashboardSidebarProps = {
  groups: NavGroup[];
  pathname: string;
  subtitle: string;
  username: string;
  roleLabel: string;
  onNavigate?: () => void;
  onLogout: () => void;
  loggingOut?: boolean;
};

export function DashboardSidebar({
  groups,
  pathname,
  subtitle,
  username,
  roleLabel,
  onNavigate,
  onLogout,
  loggingOut,
}: DashboardSidebarProps) {
  const initials = username.slice(0, 2).toUpperCase() || "SC";

  return (
    <aside className="flex h-full w-[260px] flex-col border-r border-line bg-surface px-4 py-[22px] text-ink-2">
      <div className="flex items-center justify-between px-2 pb-[26px] pt-1">
        <BrandMark subtitle={subtitle} />
        <button
          type="button"
          onClick={onNavigate}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-hover hover:text-ink pointer-coarse:size-11 lg:hidden"
          aria-label="Close menu"
        >
          <X className="size-5" />
        </button>
      </div>

      <nav className="-mx-4 flex-1 overflow-y-auto px-4" aria-label="Dashboard">
        {groups.map((group) => (
          <div key={group.label}>
            <div className="px-3 pb-2 pt-3.5 text-[10.5px] font-bold uppercase tracking-[1.2px] text-ink-3">
              {group.label}
            </div>
            <ul>
              {group.items.map((item) => {
                const active = isNavItemActive(item, pathname);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative mb-0.5 flex items-center gap-3 rounded-xl px-3.5 py-[11px] font-medium transition",
                        active
                          ? "bg-brand-soft font-bold text-brand-ink"
                          : "text-ink-2 hover:bg-hover hover:text-ink"
                      )}
                    >
                      {active && (
                        <span
                          aria-hidden
                          className="absolute -left-4 bottom-2 top-2 w-1 rounded-r bg-brand"
                        />
                      )}
                      <Icon className={cn("size-[18px] shrink-0", active ? "opacity-100" : "opacity-85")} />
                      <span className="truncate">{item.label}</span>
                      {item.count && <NavCount kind={item.count} pathname={pathname} />}
                      {active && (
                        <span
                          aria-hidden
                          className="ml-auto size-[7px] rounded-full bg-dot-red shadow-[0_0_0_3px_rgba(230,27,27,.15)]"
                        />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-4 flex items-center gap-2.5 rounded-[14px] border border-line bg-surface-2 p-3.5">
        <div className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand to-[#8a0303] text-[12.5px] font-bold text-white">
          {initials}
        </div>
        <div className="min-w-0">
          <b className="block truncate text-[13px] text-ink">{username}</b>
          <small className="block text-[11.5px] text-ink-3">{roleLabel}</small>
        </div>
        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          title="Log out"
          aria-label="Log out"
          className="ml-auto grid size-8 shrink-0 place-items-center rounded-lg text-ink-3 transition pointer-coarse:size-11 hover:bg-accent-red-soft hover:text-accent-red disabled:opacity-50"
        >
          <LogOut className="size-[18px]" />
        </button>
      </div>
    </aside>
  );
}
