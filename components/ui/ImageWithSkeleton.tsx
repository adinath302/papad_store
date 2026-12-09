"use client";

import { useState } from "react";
import Image, { ImageProps } from "next/image";
import cloudinaryLoader, { isCloudinarySrc } from "@/lib/image-loader";

function Shimmer() {
  return (
    <div className="absolute top-0 left-0 w-full h-full overflow-hidden bg-stone-200/70">
      <div className="absolute top-0 left-0 w-full h-full -translate-x-full animate-[shimmer_1.8s_ease-in-out_infinite]">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-r from-transparent via-white/50 to-transparent" />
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
  const loaded = loadedSrc === rest.src;
  // Cloudinary URLs are served straight from its CDN, not via /_next/image.
  const loader = isCloudinarySrc(rest.src) ? cloudinaryLoader : undefined;

  const handleLoad: ImageProps["onLoad"] = (event) => {
    setLoadedSrc(rest.src);
    onLoad?.(event);
  };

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
