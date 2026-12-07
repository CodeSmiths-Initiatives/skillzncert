import Image from "next/image";
import { ArrowRight, Cpu, GraduationCap, Users } from "lucide-react";
import { cx } from "./cx";
import { Eyebrow } from "./Eyebrow";

const groups = [
  {
    title: "Talent",
    icon: Users,
    items: [
      "Shortage of skilled professionals",
      "Lack of specialized talent: skills mismatch with industry needs",
      "Awareness gap among new entrants",
    ],
  },
  {
    title: "Technology & threats",
    icon: Cpu,
    items: [
      "Rapid technology evolution vs. slow skill development",
      "Rising cybersecurity threats",
      "High demand from digital transformation",
    ],
  },
  {
    title: "Training & access",
    icon: GraduationCap,
    items: [
      "Limited practical, real-world training",
      "Certification gap",
      "High cost of data for online instructor-led classes",
    ],
  },
];

export function Problem() {
  return (
    <section className={cx("band", "alt")} id="problem">
      <div className={cx("wrap")}>
        <div className={cx("probhead")}>
          <div data-reveal>
            <Eyebrow>Problem statement</Eyebrow>
            <h2>
              The skills gap is real, <span>and growing</span>
            </h2>
            <p className={cx("lead")} style={{ marginTop: 16 }}>
              Fast-changing technology, rising threats, a shortage of qualified talent and a lack of practical
              training leave organisations exposed and new entrants without a clear way in.
            </p>
          </div>
          <div className={cx("media")} data-reveal>
            <div className={cx("ph")}>The industry skills gap</div>
            {/* Same framing as the About main photo: 1.3x from the bottom-left corner. This frame is
                16:10 (About is 4:3), so the photo is anchored at the top to keep the banner and faces in view. */}
            <Image
              src="/static/images/hero-photo.jpg"
              alt="Students at laptops around a table under the Cisco Networking Academy banner"
              fill
              sizes="(max-width: 960px) 90vw, 700px"
              className="origin-bottom-left scale-130 object-[50%_0%]"
            />
          </div>
        </div>
        <div className={cx("pgroups")}>
          {groups.map(({ title, icon: Icon, items }, g) => (
            <div className={cx("pg")} key={title} data-reveal>
              <div className={cx("pgh")}>
                <Icon size={22} aria-hidden />
                <b>{title}</b>
              </div>
              <ol>
                {items.map((item, i) => (
                  <li key={item}>
                    <span>{g * 3 + i + 1}</span>
                    {item}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
        <div className={cx("bridge")} data-reveal>
          <p>
            {"Skillz'n'Cert closes the gap with hands-on labs, recognised certifications and 5GB free data monthly for 12 months."}
          </p>
          <a className={cx("btn", "primary")} href="#courses">
            See the courses <ArrowRight size={18} />
          </a>
        </div>
      </div>
    </section>
  );
}
