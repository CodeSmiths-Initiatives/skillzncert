import Image from "next/image";
import { ArrowRight, Award, Check, FlaskConical, Sparkles, TrendingUp } from "lucide-react";
import type { LandingEvent } from "@/lib/config/event";
import { cx } from "./cx";

const whyIcons = [FlaskConical, Sparkles, TrendingUp, Award];

export function EventSection({ event }: { event: LandingEvent }) {
  // Bold the "FREE … Class" phrase like the design
  const [before, after] = event.intro.split("FREE Online Instructor-Led Practical Class");

  return (
    <section className={cx("band")} id="event">
      <div className={cx("wrap")}>
        <div className={cx("evhead")} data-reveal>
          <span className={cx("tag")}>
            <Sparkles size={14} aria-hidden />
            Free course · New
          </span>
          <h2 style={{ marginTop: 16 }}>
            {event.title} <span>{event.titleHighlight}</span>
          </h2>
          <p>{event.tagline}</p>
        </div>
        <div className={cx("event")}>
          <aside className={cx("evcard")} data-reveal>
            <div className={cx("media", "poster")}>
              <div className={cx("ph")}>{event.tagline}</div>
              <Image src={event.poster.src} alt={event.poster.alt} fill sizes="(max-width: 960px) 90vw, 520px" />
            </div>
            <div className={cx("evfacts")}>
              <div>
                <b>Price</b>
                <span>{event.price}</span>
              </div>
              <div>
                <b>Mode</b>
                <span>{event.mode}</span>
              </div>
              <div>
                <b>Starts</b>
                <span>{event.startsLabel}</span>
              </div>
            </div>
            <a className={cx("btn", "primary")} href={event.registerUrl} target="_blank" rel="noopener noreferrer">
              Register Now <ArrowRight size={18} />
            </a>
          </aside>
          <div className={cx("body")} data-reveal>
            <p>
              {after !== undefined ? (
                <>
                  {before}
                  <strong>FREE Online Instructor-Led Practical Class</strong>
                  {after}
                </>
              ) : (
                event.intro
              )}
            </p>
            <h3>What You Will Learn</h3>
            <ul className={cx("learn")}>
              {event.learn.map((l) => (
                <li key={l}>
                  <Check size={18} strokeWidth={2.6} aria-hidden />
                  {l}
                </li>
              ))}
            </ul>
            <h3>Who Should Attend?</h3>
            <p style={{ color: "var(--mute)", marginBottom: 14 }}>
              Anyone looking to strengthen their practical Linux skills:
            </p>
            <ul className={cx("who")}>
              {event.audience.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
            <h3>Why join?</h3>
            <div className={cx("why")}>
              {event.why.map((w, i) => {
                const Icon = whyIcons[i % whyIcons.length];
                return (
                  <div key={w}>
                    <Icon size={22} aria-hidden />
                    {w}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
