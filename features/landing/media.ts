import { getImageProps } from "next/image";

/** Optimised URL for a local image, for places next/image can't render (video posters). */
export function optimisedSrc(src: string, width = 1280): string {
  return getImageProps({ src, alt: "", width, height: Math.round(width * 0.5625), quality: 70 }).props.src;
}

// Portrait (720×1280) videos with burned-in captions
export const HERO_VIDEO = "/static/images/hero-vid.mp4";
export const HERO_POSTER = "/static/images/hero-vid-poster.jpg";
export const WATCH_VIDEO = "/static/images/see-it-in-actions.mp4";
export const WATCH_POSTER = "/static/images/see-it-in-actions-poster.jpg";
