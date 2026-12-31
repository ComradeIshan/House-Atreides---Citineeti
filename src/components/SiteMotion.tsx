"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import InvertingCursor from "./InvertingCursor";

const REVEAL_SELECTOR = [
  ".cn-page .cn-band",
  ".cn-page .cn-section",
  ".cn-page .cn-hero-card",
  ".cn-page .cn-card",
  ".cn-page .cn-beat-card",
  ".cn-page .cn-ward-card",
  ".cn-page .cn-flow-node",
  ".cn-page .cn-table-wrap",
].join(", ");

/**
 * Site-wide calm editorial motion & inverting cursor layer.
 * - Mounts the lag-free inverting circle cursor across the whole app.
 * - Applies gentle once-only GPU (opacity + transform) reveals on scroll
 *   for secondary pages without hijacking scrolling or altering simulators.
 */
export default function SiteMotion() {
  const pathname = usePathname();

  // Always open pages cleanly from the top instead of restoring mid-page scroll
  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    if (!window.location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const nodes = Array.from(document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR));
    if (!nodes.length) return;

    const viewportBottom = window.innerHeight * 1.02;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          el.classList.add("is-in");
          observer.unobserve(el);
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" },
    );

    nodes.forEach((el) => {
      const rect = el.getBoundingClientRect();
      // Never hide content already visible above the fold on initial paint
      if (rect.top < viewportBottom) {
        el.classList.add("cn-motion-ready", "is-in");
        return;
      }
      el.classList.add("cn-motion-ready");
      observer.observe(el);
    });

    return () => observer.disconnect();
  }, [pathname]);

  return <InvertingCursor />;
}
