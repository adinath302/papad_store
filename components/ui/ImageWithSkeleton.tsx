"use client";

import { useState } from "react";
import Image, { ImageProps } from "next/image";
import cloudinaryLoader, { isCloudinarySrc } from "@/lib/image-loader";

function Shimmer() {
  return (
    <div className="absolute inset-0 overflow-hidden bg-stone-200/70 animate-pulse">
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.8s_ease-in-out_infinite]">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent" />
      </div>
    </div>
  );
}

export default function ImageWithSkeleton({
  onLoad,
  className,
  fill,
  alt,
  ...rest
}: ImageProps) {
  // Track which src finished loading. When src changes, the stored value no
  // longer matches, so the shimmer shows again without an extra effect.
  const [loadedSrc, setLoadedSrc] = useState<ImageProps["src"] | null>(null);
  const loaded = loadedSrc === rest.src && Boolean(rest.src);
  // Cloudinary URLs are served straight from its CDN, not via /_next/image.
  const loader = isCloudinarySrc(rest.src) ? cloudinaryLoader : undefined;

  const handleLoad: ImageProps["onLoad"] = (event) => {
    setLoadedSrc(rest.src);
    onLoad?.(event);
  };

  // No image set at all: show the same skeleton as while loading, never a
  // stand-in photo.
  if (!rest.src) {
    if (fill) {
      return (
        <div className={`absolute inset-0 overflow-hidden bg-stone-200/70 ${className ?? ""}`}>
          <Shimmer />
        </div>
      );
    }

    return (
      <span
        className={`relative inline-block overflow-hidden bg-stone-200/70 ${className ?? ""}`}
        style={rest.width && rest.height ? { width: rest.width, height: rest.height } : undefined}
      >
        <Shimmer />
      </span>
    );
  }

  const imageClassName = `${className ?? ""} transition-opacity duration-300 ${
    loaded ? "opacity-100" : "opacity-0"
  }`;

  if (fill) {
    return (
      <>
        {!loaded && <Shimmer />}
        <Image
          {...rest}
          alt={alt}
          fill
          loader={loader}
          className={imageClassName}
          onLoad={handleLoad}
        />
      </>
    );
  }

  return (
    <span className="relative inline-block overflow-hidden">
      {!loaded && <Shimmer />}
      <Image
        {...rest}
        alt={alt}
        loader={loader}
        className={imageClassName}
        onLoad={handleLoad}
      />
    </span>
  );
}
