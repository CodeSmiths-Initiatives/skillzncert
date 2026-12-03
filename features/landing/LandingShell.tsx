import Link from "next/link";
import { site } from "@/lib/config/site";
import type { LandingEvent } from "@/lib/config/event";
import { cx } from "./cx";
import { FloatingActions } from "./FloatingActions";
import { LandingFooter } from "./LandingFooter";
import { LandingHeader } from "./LandingHeader";
import { RevealObserver } from "./RevealObserver";
import { ScrollProgress } from "./ScrollProgress";

const ROOT_ID = "landing-root";

/** Header, footer, floating actions and the scoped landing styles. */
export function LandingShell({ event, children }: { event: LandingEvent | null; children: React.ReactNode }) {
  return (
    <div id={ROOT_ID} className={cx("root")}>
      <ScrollProgress />
      <LandingHeader event={event} />
      <main>{children}</main>
      <LandingFooter />
      <FloatingActions />
      <div className={cx("mbar")}>
        <a className={cx("btn", "ghost")} href={site.phoneHref}>
          Call us
        </a>
        <Link className={cx("btn", "primary")} href="/register">
          Register Now
        </Link>
      </div>
      <RevealObserver rootId={ROOT_ID} />
    </div>
  );
}
