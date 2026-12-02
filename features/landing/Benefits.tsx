import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Cpu,
  FileCheck,
  Gift,
  MapPin,
  Monitor,
  Navigation,
  Tag,
  UserCheck,
  Laptop,
} from "lucide-react";
import { site } from "@/lib/config/site";
import { cx } from "./cx";
import { Eyebrow } from "./Eyebrow";

export function Benefits() {
  return (
    <section className={cx("band")} id="benefits" style={{ paddingTop: "clamp(28px,3vw,40px)" }}>
      <div className={cx("wrap")}>
        <div className={cx("thead")} data-reveal>
          <Eyebrow>Program benefits</Eyebrow>
          <h2>
            Everything you need <span>to get certified</span>
          </h2>
        </div>
        <div className={cx("bento")}>
          <div className={cx("ben", "feat")} data-reveal>
            <span className={cx("lbl")}>
              <i>
                <Tag size={12} aria-hidden />
              </i>
              Exam voucher
            </span>
            <div className={cx("big")}>
              58%<sup>OFF</sup>
            </div>
            <b>Discount voucher for the certification exams</b>
            <span className={cx("d")}>
              Claimable after completing the program, for both your CCNA and CyberOps Associate exams.
            </span>
            <div className={cx("acts")}>
              <Link className={cx("btn", "primary")} href="/register">
                Register now <ArrowRight size={18} />
              </Link>
              <a className={cx("btn", "ghost")} href="#plans">
                See plans
              </a>
            </div>
          </div>
          <div className={cx("ben")} data-reveal>
            <span className={cx("ico")}>
              <BookOpen size={22} />
            </span>
            <b>{"Cisco's official curriculum"}</b>
            <span className={cx("d")}>Taught with hands-on labs.</span>
            <div className={cx("chips")}>
              <i>Cisco Networking Academy</i>
            </div>
          </div>
          <div className={cx("ben", "b2")} data-reveal>
            <span className={cx("ico")}>
              <FileCheck size={22} />
            </span>
            <b>Certificate for each module</b>
            <span className={cx("d")}>3 in CCNA, 1 in cybersecurity.</span>
            <div className={cx("chips")}>
              <i>ITN</i>
              <i>SRWE</i>
              <i>ENSA</i>
              <i>CyberOps</i>
            </div>
          </div>
          <div className={cx("ben", "b2")} data-reveal>
            <span className={cx("ico")}>
              <Award size={22} />
            </span>
            <b>Two globally recognised certifications</b>
            <span className={cx("d")}>After the professional exams.</span>
            <div className={cx("chips")}>
              <i className={cx("cc")}>CCNA</i>
              <i className={cx("cy")}>CyberOps Associate</i>
            </div>
          </div>
          <div className={cx("ben")} data-reveal>
            <div className={cx("stat")}>
              5GB<small>/ month</small>
            </div>
            <b>5GB free data monthly for 12 months</b>
            <div className={cx("chips")}>
              <i>MTN</i>
              <i>GLO</i>
              <i>Airtel</i>
              <i>9Mobile</i>
            </div>
          </div>
          <div className={cx("ben")} data-reveal>
            <span className={cx("ico")}>
              <Gift size={22} />
            </span>
            <b>Free starter package</b>
            <span className={cx("d")}>Included when you join.</span>
          </div>
          <div className={cx("ben", "b2")} data-reveal>
            <span className={cx("ico")}>
              <Cpu size={22} />
            </span>
            <b>Hardware and software tools</b>
            <span className={cx("d")}>Real equipment and tools to practise with.</span>
          </div>
          <div className={cx("ben")} data-reveal>
            <span className={cx("ico")}>
              <UserCheck size={22} />
            </span>
            <b>Expert instructors</b>
            <span className={cx("d")}>With deep industry experience.</span>
          </div>
          <div className={cx("ben", "b2")} data-reveal>
            <span className={cx("ico")}>
              <Laptop size={22} />
            </span>
            <b>Flexible learning</b>
            <span className={cx("d")}>Online instructor-led or in person.</span>
          </div>
          <div className={cx("ben", "loc")} data-reveal>
            <span className={cx("ico")}>
              <MapPin size={26} />
            </span>
            <div className={cx("txt")}>
              <b>A conducive learning environment</b>
              <span className={cx("d")}>Learn in a dedicated space in Ilorin, or join live from anywhere.</span>
            </div>
            <div className={cx("modes")}>
              <span>
                <MapPin size={18} aria-hidden />
                <span>
                  <em>In person</em>
                  {site.address.line}
                </span>
              </span>
              <span>
                <Monitor size={18} aria-hidden />
                <span>
                  <em>Online</em>
                  Live instructor-led classes
                </span>
              </span>
            </div>
            <a className={cx("btn", "ghost")} href={site.mapsUrl} target="_blank" rel="noopener noreferrer">
              <Navigation size={18} aria-hidden />
              Get directions
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
