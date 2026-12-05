import * as React from "react";

type AnyProps = {
  src?: unknown;
  alt?: string;
  fill?: boolean;
  sizes?: string;
  priority?: boolean;
  loading?: string;
  [key: string]: unknown;
};

export default function NextImageStub({
  src,
  alt,
  fill,
  sizes,
  priority,
  loading,
  ...rest
}: AnyProps) {
  const resolved =
    typeof src === "string"
      ? src
      : src && typeof src === "object" && "src" in src
        ? String((src as { src: unknown }).src)
        : "";

  return (
    <img
      src={resolved}
      alt={alt ?? ""}
      data-fill={fill ? "true" : undefined}
      data-priority={priority ? "true" : undefined}
      {...(rest as React.ImgHTMLAttributes<HTMLImageElement>)}
    />
  );
}
