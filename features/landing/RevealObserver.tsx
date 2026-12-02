"use client";

import { useEffect } from "react";

/**
 * Fades [data-reveal] elements in as they scroll into view.
 * Content is only hidden once this has run, so it stays visible without JS.
 */
export function RevealObserver({ rootId }: { rootId: string }) {
  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) return;
    const items = root.querySelectorAll<HTMLElement>("[data-reveal]");
    if (!("IntersectionObserver" in window)) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-in", "");
            io.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );

    // Mark items already on screen before hiding the rest, to avoid a flash.
    const vh = window.innerHeight;
    items.forEach((el) => {
      if (el.getBoundingClientRect().top < vh) el.setAttribute("data-in", "");
      else io.observe(el);
    });
    root.setAttribute("data-reveal-ready", "");

    return () => io.disconnect();
  }, [rootId]);

  return null;
}
