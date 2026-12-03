import Link from "next/link";
import {
  ArrowRight,
  Award,
  CalendarDays,
  Check,
  Laptop,
  Layers,
  Network,
  ShieldCheck,
  Users,
  Wifi,
} from "lucide-react";
import { cx } from "./cx";
import { Eyebrow } from "./Eyebrow";
import { HeroVideo } from "./HeroVideo";
import { LANDING_VIDEO, optimisedSrc } from "./media";

const facts = [
  { icon: CalendarDays, text: <>12 months</> },
  { icon: Laptop, text: <>Online or in person</> },
  { icon: Wifi, text: <>5GB free data monthly for 12 months</> },
  { icon: Check, text: <><b>58% off</b> exam vouchers</> },
];

const stats = [
  { icon: CalendarDays, value: "12 months", label: "Structured learning track" },
  { icon: Layers, value: "4 modules", label: "ITN, SRWE, ENSA, CyberOps" },
  { icon: Users, value: "50+ roles", label: "Networking & cybersecurity jobs" },
];

export function Hero() {
  return (
    <section className={cx("hero")} id="home">
      <div className={cx("wrap", "hgrid")}>
        <div>
          <Eyebrow>12-month Networking &amp; Cybersecurity track</Eyebrow>
          <h1>
            Technical training is often more than a development goal{" "}
            <span style={{ display: "block" }}>it is a business requirement.</span>
          </h1>
          <p className={cx("sub")}>
            {"Get job-ready with Cisco's official curriculum: hands-on labs, expert instructors and globally recognised certifications in networking and cybersecurity."}
          </p>
          <div className={cx("tpick")}>
            <a className={cx("tp")} href="#tracks">
              <div className={cx("th")}>
                <span className={cx("ti")}>
                  <Network size={20} />
                </span>
                <div>
                  <small>Networking · 3 modules</small>
                  <b>CCNA Track</b>
                </div>
              </div>
              <span className={cx("tx")}>
                Routing, switching, IP services and security basics. For network support and NOC roles.
              </span>
              <span className={cx("go")}>
                <ArrowRight size={18} />
              </span>
            </a>
            <a className={cx("tp", "cy")} href="#tracks">
              <div className={cx("th")}>
                <span className={cx("ti")}>
                  <ShieldCheck size={20} />
                </span>
                <div>
                  <small>Cybersecurity · 1 module</small>
                  <b>CyberOps Associate</b>
                </div>
              </div>
              <span className={cx("tx")}>
                Security monitoring and intrusion analysis. For SOC and threat analyst roles.
              </span>
              <span className={cx("go")}>
                <ArrowRight size={18} />
              </span>
            </a>
          </div>
          <div className={cx("ctas")}>
            <Link className={cx("btn", "primary")} href="/register">
              Register now <ArrowRight size={18} strokeWidth={2.4} />
            </Link>
            <a className={cx("btn", "ghost")} href="#courses">
              Explore courses
            </a>
          </div>
          <ul className={cx("hfacts")}>
            {facts.map(({ icon: Icon, text }, i) => (
              <li key={i}>
                <Icon size={16} strokeWidth={2.4} aria-hidden />
                {text}
              </li>
            ))}
          </ul>
        </div>

        <div className={cx("visual")}>
          <div className={cx("screen")}>
            <HeroVideo src={LANDING_VIDEO} poster={optimisedSrc("/static/images/Background.jpg", 1280)} />
          </div>
          <div className={cx("float", "f1")}>
            <span className={cx("ic")}>
              <Award size={20} />
            </span>
            <div>
              <b>Cisco Networking Academy partner</b>
              <span>A Sec-Concepts Networks project</span>
            </div>
          </div>
          <div className={cx("float", "f2")}>
            <span className={cx("ic")}>
              <Wifi size={20} />
            </span>
            <div>
              <b>5GB free data monthly for 12 months</b>
              <span>MTN · GLO · Airtel · 9Mobile</span>
            </div>
          </div>
        </div>
      </div>

      <div className={cx("wrap", "stats")}>
        {stats.map(({ icon: Icon, value, label }) => (
          <div className={cx("stat")} key={value}>
            <span className={cx("ic")}>
              <Icon size={24} />
            </span>
            <div>
              <b>{value}</b>
              <span>{label}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
