"use client";

import { useRef, useState } from "react";
import { Play } from "lucide-react";
import { cx } from "./cx";

export function WatchVideo({ src, poster }: { src: string; poster: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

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
