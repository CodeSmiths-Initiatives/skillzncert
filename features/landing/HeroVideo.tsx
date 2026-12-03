"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { cx } from "./cx";

/**
 * Hero promo video. Autoplays muted only on wide screens with motion allowed and no
 * data-saver; otherwise it shows the poster until the visitor presses play
 * (saves data on phones and data-saver connections).
 */
export function HeroVideo({ src, poster }: { src: string; poster: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const wide = window.matchMedia("(min-width: 768px)").matches;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (wide && !calm && !saveData) {
      v.muted = true;
      v.play().catch(() => {
        /* autoplay blocked: poster stays */
      });
    }
  }, []);

  const onButton = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) {
      v.muted = false;
      v.play().catch(() => undefined);
    } else {
      v.muted = !v.muted;
    }
  };

  const label = !playing ? "Watch with sound" : muted ? "Turn sound on" : "Mute";
  const Icon = !playing ? Play : muted ? Volume2 : VolumeX;

  return (
    <>
      <video
        ref={video}
        loop
        muted
        playsInline
        preload="none"
        poster={poster}
        aria-label="Skillz'n'Cert promo video"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
      >
        <source src={src} type="video/mp4" />
      </video>
      <button className={cx("play")} type="button" onClick={onButton}>
        <span className={cx("pi")}>
          <Icon size={16} fill={Icon === Play ? "currentColor" : "none"} />
        </span>
        <span>{label}</span>
      </button>
      {playing && (
        <button
          type="button"
          className="sr-only"
          onClick={() => video.current?.pause()}
          aria-label="Pause video"
        >
          <Pause />
        </button>
      )}
    </>
  );
}
