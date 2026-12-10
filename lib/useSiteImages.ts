"use client";

import { useState, useEffect, useCallback } from "react";

let cachedImages: Record<string, string> | null = null;
let cachePromise: Promise<Record<string, string>> | null = null;

// Only the logo has a built-in default. Every other slot stays empty until an
// admin uploads an image, so the site shows a skeleton and never a stand-in
// photo.
const DEFAULTS: Record<string, string> = {
  logo: "/logo.png",
};

async function fetchSiteImages(): Promise<Record<string, string>> {
  if (cachedImages) return cachedImages;
  if (cachePromise) return cachePromise;

  cachePromise = fetch("/api/site-images")
    .then((r) => r.json())
    .then((data) => {
      cachedImages = { ...DEFAULTS, ...data };
      return cachedImages as Record<string, string>;
    })
    .catch(() => {
      cachedImages = { ...DEFAULTS };
      return cachedImages;
    });

  return cachePromise;
}

export function clearSiteImagesCache() {
  cachedImages = null;
  cachePromise = null;
}

export function useSiteImages() {
  const [images, setImages] = useState<Record<string, string>>(DEFAULTS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSiteImages().then((imgs) => {
      setImages(imgs);
      setLoading(false);
    });
  }, []);

  const getImage = useCallback(
    (key: string, fallback?: string) => {
      return images[key] || fallback || DEFAULTS[key] || "";
    },
    [images]
  );

  const refresh = useCallback(async () => {
    cachedImages = null;
    cachePromise = null;
    const imgs = await fetchSiteImages();
    setImages(imgs);
  }, []);

  return { images, getImage, loading, refresh };
}
