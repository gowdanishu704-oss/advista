"use client";

import { useState, useEffect } from "react";

/**
 * Tracks whether the component has mounted on the client so timezone-sensitive
 * date formatting avoids any SSR vs initial client hydration mismatch.
 */
export function useIsClientMounted(): boolean {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 0);
    return () => clearTimeout(timer);
  }, []);

  return mounted;
}

export function formatClientDate(iso: string, mounted: boolean): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";

  // During initial render before client mount, use deterministic UTC to guarantee hydration match
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: mounted ? undefined : "UTC",
  });
}

export function formatClientDateTime(iso: string, mounted: boolean): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: mounted ? undefined : "UTC",
  });
}
