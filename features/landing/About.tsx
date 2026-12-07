import Image from "next/image";
import { ArrowRight, Award, Check, Network, Router, Server, Shield, ShieldCheck } from "lucide-react";
import { cx } from "./cx";
import { Eyebrow } from "./Eyebrow";

const modules = [
  { n: "01", code: "ITN", title: "Introduction to Networks", icon: Network, cy: false },
  { n: "02", code: "SRWE", title: "Switching, Routing and Wireless Essentials", icon: Router, cy: false },
  { n: "03", code: "ENSA", title: "Enterprise Networks and Security Automation", icon: Server, cy: false },
  { n: "04", code: "CyberOps", title: "CyberOps Associate", icon: Shield, cy: true },
];

const kpis = [
  { value: "12", label: "Months" },
  { value: "4", label: "Modules" },
  { value: "2", label: "Certifications" },
  { value: "58%", label: "Exam discount", red: true },
];

export function About() {
  return (
    <section className={cx("band")} id="about" style={{ paddingTop: "clamp(24px,3vw,40px)" }}>
      <div className={cx("wrap", "split")}>
        <div data-reveal>
          <Eyebrow>Our solution</Eyebrow>
          <h2>
            Skills employers need, <span>and the certificate to prove it</span>
          </h2>
          <p className={cx("lead")} style={{ marginTop: 18 }}>
            {"Skillz'n'Cert is a Sec-Concepts Networks project and a Cisco Networking Academy partner. We offer hands-on training for the Cisco CCNA and CyberOps Associate certifications, with discounted exam vouchers on completion."}
          </p>
          <p className={cx("lead")} style={{ marginTop: 14 }}>
            The training prepares you for more than 50 networking and cybersecurity job roles.
          </p>
          <div className={cx("about-cta")}>
            <a className={cx("btn", "primary")} href="#courses">
              Explore courses
            </a>
            <a className={cx("btn", "ghost")} href="#plans">
              See plans
            </a>
          </div>
        </div>
        <div className={cx("collage")} data-reveal>
          <div className={cx("media", "main")}>
            <div className={cx("ph")}>Hands-on learning environment</div>
            {/* 1.3x from the bottom-left corner: lifts the students' faces above the inset photo
                (which overlaps this frame's lower-left) and leaves the instructor to the inset */}
            <Image
              src="/static/images/hero-photo.jpg"
              alt="Students at laptops around a table under the Cisco Networking Academy banner"
              fill
              sizes="(max-width: 960px) 90vw, 700px"
              className="origin-bottom-left scale-130"
            />
          </div>
          <div className={cx("media", "sub")}>
            <div className={cx("ph")}>Tech experts</div>
            {/* Close-up of a different part of the same photo (the instructor at the whiteboard),
                so the two shots don't repeat: 2.4x zoom centred on her; larger source for sharpness. */}
            <Image
              src="/static/images/hero-photo.jpg"
              alt="Instructor presenting a networking lesson at the whiteboard"
              fill
              sizes="(max-width: 960px) 90vw, 560px"
              className="object-[100%_50%] scale-240 -translate-x-[67%] translate-y-[12%]"
            />
          </div>
          <div className={cx("seal")}>
            <div>
              <Award size={28} aria-hidden />
              <b>Cisco Networking Academy partner</b>
            </div>
          </div>
        </div>
      </div>

      <div className={cx("wrap")} id="courses" style={{ marginTop: "clamp(44px,5vw,72px)" }}>
        <div className={cx("chead")}>
          <div>
            <Eyebrow>Courses</Eyebrow>
            <h2>
              Your path to <span>CCNA and CyberOps Associate</span>
            </h2>
          </div>
          <div>
            <p className={cx("lead")}>
              {"A 12-month learning track built on Cisco's official curriculum, across four modules and two certification tracks."}
            </p>
            <div className={cx("kpis")}>
              {kpis.map((k) => (
                <div key={k.label}>
                  <b style={k.red ? { color: "var(--red-dark)" } : undefined}>{k.value}</b>
                  <span>{k.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className={cx("roadmap")}>
          <div className={cx("seg", "ccna")}>
            <span className={cx("si")}>
              <Network size={24} />
            </span>
            <div>
              <small>
                Track 1 · Networking <i>3 modules</i>
              </small>
              <b>CCNA Track</b>
            </div>
            <em>
              <Award size={15} aria-hidden />
              Leads to Cisco CCNA
            </em>
          </div>
          <div className={cx("seg", "cy")}>
            <span className={cx("si")}>
              <ShieldCheck size={24} />
            </span>
            <div>
              <small>
                Track 2 · Cyber <i>1 module</i>
              </small>
              <b>CyberOps Track</b>
              <em>
                <Award size={14} aria-hidden />
                CyberOps Associate
              </em>
            </div>
          </div>
          <div className={cx("tl")} aria-hidden="true" data-reveal>
            <span>01</span>
            <span>02</span>
            <span>03</span>
            <span>04</span>
            <b className={cx("ms")}>
              <i />
              CCNA ready
            </b>
          </div>
          {modules.map(({ n, code, title, icon: Icon, cy }, i) => (
            <div key={n} data-n={n} className={cx("m", `n${i + 1}`, cy && "cy")} data-reveal>
              <span className={cx("mi")}>
                <Icon size={24} />
              </span>
              <div className={cx("mt")}>
                <span className={cx("no")}>Module {n}</span>
                <span className={cx("code")}>{code}</span>
              </div>
              <h3>{title}</h3>
              <span className={cx("cert")}>
                <span className={cx("ck")}>
                  <Check size={14} strokeWidth={3} />
                </span>
                Certificate of completion
              </span>
            </div>
          ))}
        </div>

        <div className={cx("cfoot")} data-reveal>
          <span className={cx("pct")}>
            58%<sup>OFF</sup>
          </span>
          <p>
            Exam voucher discount on completion
            <span>Claim your discount voucher for the certification exams after finishing the program.</span>
          </p>
          <a className={cx("btn", "ghost")} href="#tracks">
            See full track details <ArrowRight size={18} />
          </a>
        </div>
      </div>
    </section>
  );
}

