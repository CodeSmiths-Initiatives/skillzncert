"use client";

import { ArrowRight, BookOpen, Check, GraduationCap, Network, ShieldCheck, Users } from "lucide-react";
import { cx } from "./cx";
import { Eyebrow } from "./Eyebrow";
import { useTabs } from "./useTabs";

type Learn = { text: string; note?: string };
type Track = {
  kicker: string;
  title: string;
  level: string;
  beginner?: boolean;
  cy?: boolean;
  summary: string;
  openTo: string[];
  learn: Learn[];
  jobs?: string[];
  ladder?: { title: string; sub: string }[];
};

const ASSOC_OPEN = ["Undergraduates", "Graduates", "IT/SIWES students"];

const associate: Track[] = [
  {
    kicker: "Track 1 · Networking",
    title: "CCNA Track",
    level: "Level: Associate",
    summary: "Cisco's starting certification for a networking career.",
    openTo: ASSOC_OPEN,
    learn: [
      { text: "Network fundamentals", note: "(devices, cabling, IPv4 and IPv6, subnetting)" },
      { text: "Network access", note: "(switching and VLANs)" },
      { text: "IP connectivity", note: "(routing)" },
      { text: "IP services", note: "(DHCP, DNS, NAT)" },
      { text: "Security fundamentals", note: "(access control, wireless and VPN basics)" },
      { text: "Automation and programmability", note: "(an introduction)" },
    ],
    jobs: [
      "Network support technician",
      "Junior network administrator",
      "Network operations (NOC) technician",
      "IT support specialist",
      "Entry-level network engineer",
    ],
    ladder: [
      { title: "CCNA", sub: "Associate" },
      { title: "CCNP", sub: "Professional, e.g. Enterprise or Security" },
      { title: "CCIE", sub: "Expert" },
    ],
  },
  {
    kicker: "Track 2 · Cybersecurity",
    title: "CyberOps Associate",
    level: "Level: Associate",
    cy: true,
    summary: "The starting point for security operations.",
    openTo: ASSOC_OPEN,
    learn: [
      { text: "Security concepts" },
      { text: "Security monitoring" },
      { text: "Host-based analysis", note: "(checking a computer for signs of attack)" },
      { text: "Network intrusion analysis", note: "(reading network traffic for intruders)" },
      { text: "Security policies and procedures" },
    ],
    jobs: [
      "SOC analyst (Tier 1)",
      "Junior security analyst",
      "Threat analyst",
      "Incident response analyst (entry level)",
    ],
    ladder: [
      { title: "Cybersecurity", sub: "Associate" },
      { title: "Cybersecurity", sub: "Professional" },
      { title: "Expert", sub: "Expert level" },
    ],
  },
];

const beginners: Track[] = [
  {
    kicker: "Beginner · Networking",
    title: "Networking Basics",
    level: "Level: Beginner",
    beginner: true,
    summary: "Cisco's introduction to networking.",
    openTo: ["Secondary school leavers"],
    learn: [
      { text: "Building a simple local area network (LAN)" },
      { text: "Configuring a wireless router" },
      { text: "Understanding how IP addresses enable communication" },
      { text: "Observing how data travels across a network" },
      { text: "Using networking tools and commands to test connectivity" },
      { text: "Identifying basic network communication problems" },
    ],
  },
  {
    kicker: "Beginner · Cybersecurity",
    title: "Cybersecurity Essentials",
    level: "Level: Beginner",
    beginner: true,
    cy: true,
    summary: "Your first step into protecting systems and data.",
    openTo: ["Secondary school leavers"],
    learn: [
      { text: "Cybersecurity fundamentals" },
      { text: "How to protect against cyber threats" },
      { text: "Core security principles" },
    ],
  },
];

const audiences = [
  { id: "assoc", label: "Undergraduates, graduates & IT/SIWES", icon: GraduationCap, tracks: associate },
  { id: "sec", label: "Secondary school leavers", icon: BookOpen, tracks: beginners },
];

function TrackCard({ t }: { t: Track }) {
  const Icon = t.cy ? ShieldCheck : Network;
  return (
    <article className={cx("tcard", t.cy && "cy", t.beginner && "beg")}>
      <div className={cx("thero")}>
        <div className={cx("row")}>
          <span className={cx("ti")}>
            <Icon size={26} />
          </span>
          <div>
            <small>{t.kicker}</small>
            <h3>{t.title}</h3>
          </div>
        </div>
        <span className={cx("lvl", t.beginner && "beg")}>{t.level}</span>
        <p>{t.summary}</p>
        <div className={cx("forwho")}>
          <small>Open to</small>
          <ul>
            {t.openTo.map((o) => (
              <li key={o}>
                <Users size={14} aria-hidden />
                {o}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className={cx("tbody")}>
        <div>
          <h4>What you will learn</h4>
          <ul className={cx("tlearn")}>
            {t.learn.map((l) => (
              <li key={l.text}>
                <Check size={16} strokeWidth={2.6} aria-hidden />
                <span>
                  {l.text} {l.note && <i>{l.note}</i>}
                </span>
              </li>
            ))}
          </ul>
        </div>
        {t.jobs && (
          <div>
            <h4>Jobs it opens the door to</h4>
            <ul className={cx("jobs")}>
              {t.jobs.map((j) => (
                <li key={j}>{j}</li>
              ))}
            </ul>
          </div>
        )}
        {t.ladder && (
          <div>
            <h4>Growth track</h4>
            <div className={cx("ladder")}>
              {t.ladder.flatMap((r, i) => [
                ...(i > 0
                  ? [
                      <span key={`ar${i}`} className={cx("ar")}>
                        <ArrowRight size={16} />
                      </span>,
                    ]
                  : []),
                <div key={r.title + r.sub} className={cx("rung", i === 0 && "now")}>
                  {i === 0 && <em>Start here</em>}
                  <b>{r.title}</b>
                  <span>{r.sub}</span>
                </div>,
              ])}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

export function Tracks() {
  const { selected, tabProps } = useTabs(audiences.length);

  return (
    <section className={cx("band", "alt")} id="tracks">
      <div className={cx("wrap")}>
        <div className={cx("thead")} data-reveal>
          <Eyebrow>Certification tracks</Eyebrow>
          <h2>
            Networking &amp; <span>cybersecurity tracks</span>
          </h2>
          <p>
            Associate-level tracks for undergraduates, graduates and IT/SIWES students, plus beginner courses for
            secondary school leavers.
          </p>
        </div>
        <div className={cx("aud")} role="tablist" aria-label="Choose your level">
          {audiences.map((a, i) => (
            <button key={a.id} id={`at-${a.id}`} aria-controls={`ap-${a.id}`} className={cx("atab")} {...tabProps(i)}>
              <a.icon size={18} aria-hidden />
              {a.label}
            </button>
          ))}
        </div>
        {audiences.map((a, i) => (
          <div
            key={a.id}
            className={cx("apanel")}
            role="tabpanel"
            id={`ap-${a.id}`}
            aria-labelledby={`at-${a.id}`}
            hidden={selected !== i}
          >
            <div className={cx("tracks")}>
              {a.tracks.map((t) => (
                <TrackCard key={t.title} t={t} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
