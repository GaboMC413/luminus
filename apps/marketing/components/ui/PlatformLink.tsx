"use client";

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

export const PLATFORM_BASE_URL = (
  process.env.NEXT_PUBLIC_PLATFORM_URL || "https://app.luminuslatam.com"
).replace(/\/$/, "");

export function isPlatformUrl(href: string): boolean {
  return (
    href.startsWith("https://app.luminuslatam.com") ||
    (Boolean(PLATFORM_BASE_URL) && href.startsWith(PLATFORM_BASE_URL))
  );
}

export interface PlatformLinkProps
  extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
}

export function PlatformLink({
  href,
  className = "",
  onClick,
  children,
  target,
  ...props
}: PlatformLinkProps) {
  const [isNavigating, setIsNavigating] = useState(false);

  useEffect(() => {
    const reset = () => setIsNavigating(false);
    window.addEventListener("pageshow", reset);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        setIsNavigating(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pageshow", reset);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      target === "_blank"
    ) {
      return;
    }
    if (isNavigating) {
      e.preventDefault();
      return;
    }
    setIsNavigating(true);
  };

  return (
    <a
      href={href}
      target={target}
      onClick={handleClick}
      aria-busy={isNavigating || undefined}
      className={`${className} ${
        isNavigating ? "opacity-80 pointer-events-none gap-2" : ""
      }`.trim()}
      {...props}
    >
      {isNavigating && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </a>
  );
}
