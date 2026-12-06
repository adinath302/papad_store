"use client";

import { useEffect, useState } from "react";
import Image, { ImageProps } from "next/image";

function Shimmer() {
  return (
    <div className="absolute top-0 left-0 w-full h-full overflow-hidden bg-stone-200/70">
      <div className="absolute top-0 left-0 w-full h-full -translate-x-full animate-[shimmer_1.8s_ease-in-out_infinite]">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-r from-transparent via-white/50 to-transparent" />
      </div>
    </div>
  );
}

export default function ImageWithSkeleton(props: ImageProps) {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
  }, [props.src]);

  const { onLoad, className, fill, ...rest } = props;

  const handleLoad: ImageProps["onLoad"] = (event) => {
    setLoaded(true);
    onLoad?.(event as any);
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
          fill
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
        className={imageClassName}
        onLoad={handleLoad}
      />
    </span>
  );
}
