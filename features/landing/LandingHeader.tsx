"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Mail, Menu, Phone, X } from "lucide-react";
import { site } from "@/lib/config/site";
import type { LandingEvent } from "@/lib/config/event";
import { cx } from "./cx";
import { LogoMark } from "./LogoMark";

const STRIP_KEY = "snc-strip-dismissed";

type Props = { event: LandingEvent | null };

export function LandingHeader({ event }: Props) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [stripGone, setStripGone] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  // Scroll state
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Remember a dismissed strip for this browser session (per event)
  useEffect(() => {
    if (!event) return;
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser-only storage after hydration
      if (sessionStorage.getItem(STRIP_KEY) === event.id) setStripGone(true);
    } catch {
      /* storage unavailable */
    }
  }, [event]);

  // Highlight the nav link for the section in view
  useEffect(() => {
    const ids = ["event", "courses", "about"];
    const els = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    if (!els.length || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Close the mobile menu on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const dismissStrip = () => {
    setStripGone(true);
    try {
      if (event) sessionStorage.setItem(STRIP_KEY, event.id);
    } catch {
      /* storage unavailable */
    }
  };

  const close = () => setOpen(false);
  const navLink = (id: string) => cx(active === id && "on");

  return (
    <header id="top" className={cx("header", scrolled && "scrolled", open && "open")}>
      {event && (
        <div className={cx("strip", stripGone && "gone")} role="region" aria-label="Announcement">
          <div className={cx("in")}>
            <p className={cx("msg")}>
              <span className={cx("live")}>
                <i />
                Free course
              </span>
              <span className={cx("ttl")}>{event.stripTitle}</span>
              <span className={cx("meta")}>{event.stripMeta}</span>
              <a className={cx("go")} href="#event">
                <span>Register now</span>
                <ArrowRight size={14} strokeWidth={2.4} />
              </a>
            </p>
            <div className={cx("contact")}>
              <a href={site.phoneHref}>
                <span className={cx("ci")}>
                  <Phone size={14} />
                </span>
                {site.phone}
              </a>
              <span className={cx("sep")} aria-hidden="true" />
              <a className={cx("em")} href={`mailto:${site.email}`}>
                <span className={cx("ci")}>
                  <Mail size={14} />
                </span>
                {site.email}
              </a>
              <button className={cx("x")} type="button" aria-label="Dismiss announcement" onClick={dismissStrip}>
                <X size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
      <div className={cx("bar")}>
        <nav className={cx("nav")} aria-label="Main">
          <a className={cx("logo")} href="#home" aria-label={`${site.name} home`}>
            <LogoMark />
            <span>
              <span className={cx("word")}>
                Skillz<i>&apos;n&apos;</i>Cert
              </span>
              <small>{site.tagline}</small>
            </span>
          </a>
          <button
            className={cx("menu")}
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="landing-links"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
          <div className={cx("links")} id="landing-links">
            {event && (
              <a href="#event" className={navLink("event")} onClick={close}>
                Event <span className={cx("free")}>Free</span>
              </a>
            )}
            <a href="#courses" className={navLink("courses")} onClick={close}>
              Courses
            </a>
            <a href="#about" className={navLink("about")} onClick={close}>
              About
            </a>
            <Link className={cx("btn", "primary")} href="/register" onClick={close}>
              Register <ArrowRight size={18} strokeWidth={2.4} />
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
