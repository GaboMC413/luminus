import React from "react";

export const PLATFORM_BASE_URL = (
  process.env.NEXT_PUBLIC_PLATFORM_URL || "https://app.luminuslatam.com"
).replace(/\/$/, "");

export interface PlatformLinkProps
  extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
}

export function PlatformLink({
  href,
  children,
  ...props
}: PlatformLinkProps) {
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}
