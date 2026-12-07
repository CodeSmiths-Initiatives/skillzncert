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
  /** Started by autoplay and not paused by the visitor: allowed to resume when back in view. */
  const autoplaying = useRef(false);
  /** Paused by us (scrolled away or tab hidden), not by the visitor. */
  const pausedForView = useRef(false);
  const inView = useRef(true);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const wide = window.matchMedia("(min-width: 768px)").matches;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (wide && !calm && !saveData) {
      v.muted = true;
      v.play()
        .then(() => {
          autoplaying.current = true;
        })
        .catch(() => {
          /* autoplay blocked: poster stays */
        });
    }
  }, []);

  // Pause when less than a quarter is visible or the tab is hidden; resume on return only for autoplay
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const pauseForView = () => {
      if (!v.paused) {
        v.pause();
        pausedForView.current = true;
      }
    };
    const resumeIfAllowed = () => {
      if (pausedForView.current && autoplaying.current && inView.current && !document.hidden) {
        pausedForView.current = false;
        v.play().catch(() => undefined);
      }
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        inView.current = entry.intersectionRatio >= 0.25;
        if (inView.current) resumeIfAllowed();
        else pauseForView();
      },
      { threshold: [0, 0.25] }
    );
    io.observe(v);
    const onVisibility = () => (document.hidden ? pauseForView() : resumeIfAllowed());
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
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
          onClick={() => {
            // The visitor paused: don't auto-resume
            autoplaying.current = false;
            pausedForView.current = false;
            video.current?.pause();
          }}
          aria-label="Pause video"
        >
          <Pause />
        </button>
      )}
    </>
  );
}
