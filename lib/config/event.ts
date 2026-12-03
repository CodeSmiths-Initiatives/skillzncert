/**
 * Current free event shown on the landing page (top strip, nav link, Event section).
 * Everything event-related hides automatically once `endDate` has passed.
 * The landing page revalidates hourly, so it disappears within an hour of the end date.
 * To run a new event, replace this object.
 */
export type LandingEvent = {
  id: string;
  title: string;
  titleHighlight: string;
  stripTitle: string;
  stripMeta: string;
  tagline: string;
  intro: string;
  price: string;
  mode: string;
  startsLabel: string;
  /** ISO date-time (Africa/Lagos). */
  startDate: string;
  /** ISO date-time (Africa/Lagos). The event is hidden after this. */
  endDate: string;
  registerUrl: string;
  poster: { src: string; alt: string };
  learn: string[];
  audience: string[];
  why: string[];
};

export const currentEvent: LandingEvent = {
  id: "linux-administration-2026",
  title: "Free Linux",
  titleHighlight: "Administration Training",
  stripTitle: "Linux Administration Training",
  stripMeta: "Online · Instructor-led",
  tagline: "Master. Manage. Secure.",
  intro:
    "Ready to build practical, career-ready Linux skills? Join Skillz'n'Cert for a FREE Online Instructor-Led Practical Class designed to help you confidently install, configure, manage, troubleshoot, and secure Linux systems in modern IT environments.",
  price: "Free",
  mode: "Online, instructor-led",
  startsLabel: "5th Sept 2026, 10:00AM daily",
  startDate: "2026-09-05T10:00:00+01:00",
  // TODO: confirm the real end date — placeholder so the event shows while testing.
  endDate: "2026-12-31T23:59:59+01:00",
  registerUrl: "https://forms.gle/jZXHPdUgi76bYa8b6",
  poster: {
    src: "/static/images/Linux.jpeg",
    alt: "Linux Administration free course poster: Master. Manage. Secure.",
  },
  learn: [
    "Linux Installation & Initial Configuration",
    "User & Group Management",
    "File Systems & Permissions",
    "Service & Process Management",
    "Network Configuration & Firewall",
    "Backup, Recovery & System Monitoring",
    "Security Hardening & Best Practices",
  ],
  audience: [
    "Aspiring Linux Administrators",
    "System/Network Administrators",
    "IT Support Professionals",
    "Developers",
    "DevOps Engineers",
    "Students",
    "Tech Enthusiasts",
  ],
  why: [
    "Hands-on practical labs",
    "Industry-relevant skills",
    "Boost your IT career prospects",
    "Certificate of completion",
  ],
};

/** The event if it hasn't ended yet, otherwise null. */
export function getActiveEvent(now: Date = new Date()): LandingEvent | null {
  return now.getTime() <= new Date(currentEvent.endDate).getTime() ? currentEvent : null;
}
