import { Award, FlaskConical, UserCheck } from "lucide-react";
import type { LandingEvent } from "@/lib/config/event";
import { cx } from "./cx";
import { Eyebrow } from "./Eyebrow";
import { WATCH_POSTER, WATCH_VIDEO, optimisedSrc } from "./media";
import { WatchVideo } from "./WatchVideo";

export function Watch({ event }: { event: LandingEvent | null }) {
  return (
    <section className={cx("band", "vidband")} id="watch">
      <div className={cx("wrap")}>
        {/* Two columns on desktop (text | portrait player); stacked below 960px as heading, video, chips, buttons */}
        <div className={cx("watch")}>
          <div className={cx("vhead")} data-reveal>
            <Eyebrow>See it in action</Eyebrow>
            <h2>
              Inside <span>{"Skillz'n'Cert"}</span>
            </h2>
            <p>
              Watch how our hands-on, lab-first classes take you from your first network cable to
              certification-ready.
            </p>
          </div>
          <div className={cx("player")} data-reveal>
            <WatchVideo src={WATCH_VIDEO} poster={optimisedSrc(WATCH_POSTER, 720)} />
          </div>
          <div className={cx("vchips")}>
            <span>
              <FlaskConical size={16} aria-hidden />
              Hands-on practical labs
            </span>
            <span>
              <UserCheck size={16} aria-hidden />
              Instructor-led classes
            </span>
            <span>
              <Award size={16} aria-hidden />
              Cisco Networking Academy partner
            </span>
          </div>
          <div className={cx("vcta")}>
            <a className={cx("btn", "primary")} href="#plans">
              View plans
            </a>
            {event && (
              <a className={cx("btn", "ghost")} href="#event">
                Free Linux training
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
