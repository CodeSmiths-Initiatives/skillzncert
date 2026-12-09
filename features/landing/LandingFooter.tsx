import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { site } from "@/lib/config/site";
import { cx } from "./cx";
import { SecLogo } from "@/components/brand/SecLogo";

export function LandingFooter() {
  return (
    <footer id="contact" className={cx("footer")}>
      <div className={cx("wrap")}>
        <div className={cx("ftop")}>
          <div className={cx("fbrand")}>
            {/* Full logo on a white card: its dark grey text would vanish on the dark footer */}
            <SecLogo variant="full" size={150} backing decorative />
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
