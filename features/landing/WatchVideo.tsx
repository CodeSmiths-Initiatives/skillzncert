"use client";

import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { cx } from "./cx";

export function WatchVideo({ src, poster }: { src: string; poster: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  // Pause when less than a quarter is visible or the tab is hidden. No auto-resume.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const pause = () => {
      if (!v.paused) v.pause();
    };
    const io = new IntersectionObserver(([entry]) => entry.intersectionRatio < 0.25 && pause(), { threshold: [0, 0.25] });
    io.observe(v);
    const onVisibility = () => document.hidden && pause();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const start = () => {
    setStarted(true);
    video.current?.play().catch(() => undefined);
  };

  return (
    <div className={cx("media")}>
      <div className={cx("ph")} style={{ justifyContent: "flex-end", paddingBottom: 28 }}>
        {"Skillz'n'Cert promo video"}
      </div>
      <video ref={video} playsInline preload="none" poster={poster} controls={started} aria-label="Skillz'n'Cert promo video">
        <source src={src} type="video/mp4" />
      </video>
      {!started && (
        <button className={cx("bigplay")} type="button" aria-label="Play video" onClick={start}>
          <Play size={36} fill="currentColor" />
        </button>
      )}
    </div>
  );
}
