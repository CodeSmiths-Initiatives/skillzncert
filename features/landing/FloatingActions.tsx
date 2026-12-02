"use client";

import { useEffect, useState } from "react";
import { ArrowUp, MessageCircle, Phone } from "lucide-react";
import { site } from "@/lib/config/site";
import { cx } from "./cx";

/** Back-to-top, call and "ask a question" (WhatsApp) buttons, bottom right. */
export function FloatingActions() {
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className={cx("fab")}>
      <button
        type="button"
        className={cx("top", showTop && "show")}
        aria-label="Back to top"
        tabIndex={showTop ? 0 : -1}
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      >
        <ArrowUp size={20} />
      </button>
      <a className={cx("call")} href={site.phoneHref} aria-label={`Call ${site.phone}`}>
        <Phone size={22} />
      </a>
      <a
        className={cx("wa")}
        href={site.whatsapp.askUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Ask a question on WhatsApp"
      >
        <MessageCircle size={24} />
      </a>
    </div>
  );
}
