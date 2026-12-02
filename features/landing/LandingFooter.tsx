import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { site } from "@/lib/config/site";
import { cx } from "./cx";
import { LogoMark } from "./LogoMark";

export function LandingFooter() {
  return (
    <footer id="contact" className={cx("footer")}>
      <div className={cx("wrap")}>
        <div className={cx("ftop")}>
          <div className={cx("fbrand")}>
            <LogoMark />
            <div>
              <b>{site.name}</b>
              <small>{site.partnerLine}</small>
            </div>
          </div>
          <ul className={cx("fcontact")}>
            <li>
              <Phone size={16} aria-hidden />
              <a href={site.phoneHref}>{site.phone}</a>
            </li>
            <li>
              <Mail size={16} aria-hidden />
              <a href={`mailto:${site.email}`}>{site.email}</a>
            </li>
            <li>
              <MapPin size={16} aria-hidden />
              {site.address.line}
            </li>
          </ul>
          <Link className={cx("btn", "primary")} href="/register">
            Register now
          </Link>
        </div>
        <div className={cx("fbot")}>
          <span>
            © {site.name} · {site.organization}
          </span>
          <div className={cx("fsoc")}>
            <span>Follow us:</span>
            {site.socials.map((s) => (
              <span key={s.network} title={s.network}>
                {s.handle}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
