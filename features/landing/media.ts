import { getImageProps } from "next/image";

/** Optimised URL for a local image, for places next/image can't render (video posters). */
export function optimisedSrc(src: string, width = 1280): string {
  return getImageProps({ src, alt: "", width, height: Math.round(width * 0.5625), quality: 70 }).props.src;
}

export const LANDING_VIDEO = "/static/images/skillsAd-720.mp4";
