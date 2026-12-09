import type { ImageLoaderProps } from "next/image";

/**
 * Cloudinary already serves resized, auto-format images from its CDN.
 * Sending those URLs through /_next/image adds a second hop and a cold
 * optimization cost on the first visit. Build the Cloudinary URL directly
 * instead, and leave every other src to the default Next.js loader.
 */
export default function cloudinaryLoader({ src, width, quality }: ImageLoaderProps) {
  if (!src.includes("res.cloudinary.com")) return src;

  const marker = "/upload/";
  const at = src.indexOf(marker);
  if (at === -1) return src;

  const rest = src.slice(at + marker.length);
  // Do not touch URLs that already carry a transformation segment.
  if (/^[a-z]{1,2}_/.test(rest)) return src;

  const transform = `f_auto,q_${quality ?? "auto"},w_${width},c_limit`;
  return `${src.slice(0, at + marker.length)}${transform}/${rest}`;
}

export function isCloudinarySrc(src: unknown) {
  return typeof src === "string" && src.includes("res.cloudinary.com");
}
