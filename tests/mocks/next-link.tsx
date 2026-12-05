import * as React from "react";

type LinkProps = {
  href?: unknown;
  children?: React.ReactNode;
  prefetch?: unknown;
  replace?: unknown;
  scroll?: unknown;
  [key: string]: unknown;
};

export default function NextLinkStub({
  href,
  children,
  prefetch,
  replace,
  scroll,
  ...rest
}: LinkProps) {
  const url = typeof href === "string" ? href : "#";
  return (
    <a href={url} {...(rest as React.AnchorHTMLAttributes<HTMLAnchorElement>)}>
      {children}
    </a>
  );
}
