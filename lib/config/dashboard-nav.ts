import {
  CalendarDays,
  Activity,
  CreditCard,
  GraduationCap,
  Headphones,
  History,
  LayoutDashboard,
  Megaphone,
  PieChart,
  Settings,
  Tag,
  User,
  UserPlus,
  Users,
  Wifi,
  type LucideIcon,
} from "lucide-react";
import { NEW_FEATURES_ENABLED, FINANCE_TOOLS_ENABLED } from "./features";

export type DashboardRole = "admin" | "student";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Hidden unless NEXT_PUBLIC_ENABLE_NEW_FEATURES=true. */
  newFeature?: boolean;
  /** Also hidden unless NEXT_PUBLIC_ENABLE_FINANCE_TOOLS=true. */
  financeTool?: boolean;
  /** Only active on an exact path match (used for /dashboard). */
  exact?: boolean;
  /** Shows a live count next to the label (filled in by the sidebar). */
  count?: "semestersDue";
};

export type NavGroup = { label: string; items: NavItem[] };

/*
 * Sections are nested routes under /dashboard. Shared paths render the
 * admin or student version of a section depending on the user's role.
 * Routes for items marked newFeature (and for payment history / activity log,
 * added later) are built in Modules 6 (student) and 7 (admin).
 */
const studentNav: NavGroup[] = [
  {
    label: "Menu",
    items: [
      { label: "Overview", href: "/dashboard", icon: LayoutDashboard, exact: true },
      { label: "Announcements", href: "/dashboard/announcements", icon: Megaphone, newFeature: true },
      { label: "Class schedule", href: "/dashboard/schedule", icon: CalendarDays },
      { label: "Payments", href: "/dashboard/payments", icon: CreditCard, exact: true },
      { label: "Payment history", href: "/dashboard/payments/history", icon: History },
      { label: "Free data", href: "/dashboard/free-data", icon: Wifi, newFeature: true },
      { label: "Refer a friend", href: "/dashboard/referrals", icon: UserPlus, newFeature: true },
      { label: "Profile", href: "/dashboard/profile", icon: User },
      { label: "Support", href: "/dashboard/support", icon: Headphones, newFeature: true },
    ],
  },
];

const adminNav: NavGroup[] = [
  {
    label: "Main",
    items: [
      { label: "Overview", href: "/dashboard", icon: LayoutDashboard, exact: true },
      { label: "Enrollees", href: "/dashboard/enrollees", icon: Users },
      { label: "Payments", href: "/dashboard/payments", icon: CreditCard, exact: true },
      { label: "Payment history", href: "/dashboard/payments/history", icon: History },
      { label: "Revenue sharing", href: "/dashboard/revenue", icon: PieChart, newFeature: true, financeTool: true },
      { label: "Batch schedule", href: "/dashboard/schedule", icon: CalendarDays },
      { label: "Semesters", href: "/dashboard/semesters", icon: GraduationCap, newFeature: true, count: "semestersDue" },
      { label: "Free data", href: "/dashboard/free-data", icon: Wifi, newFeature: true },
      { label: "Announcements", href: "/dashboard/announcements", icon: Megaphone, newFeature: true },
      { label: "Support inbox", href: "/dashboard/support", icon: Headphones, newFeature: true },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Payment settings", href: "/dashboard/payment-settings", icon: Tag, newFeature: true, financeTool: true },
      { label: "Activity log", href: "/dashboard/activity", icon: Activity },
      { label: "Settings", href: "/dashboard/settings", icon: Settings },
    ],
  },
];

/** Navigation for a role, with new-feature items removed while the flag is off. */
export function getDashboardNav(role: DashboardRole): NavGroup[] {
  const groups = role === "admin" ? adminNav : studentNav;
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => (NEW_FEATURES_ENABLED || !item.newFeature) && (FINANCE_TOOLS_ENABLED || !item.financeTool)),
    }))
    .filter((group) => group.items.length > 0);
}

export function isNavItemActive(item: NavItem, pathname: string): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
