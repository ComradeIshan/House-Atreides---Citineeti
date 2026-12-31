"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import "./pages.css";

export type UiLang = "en" | "hi";

const DEFAULT_ITEMS = [
  { href: "/overview", en: "Overview", hi: "परिचय" },
  { href: "/how-it-works", en: "How It Works", hi: "प्रक्रिया" },
  { href: "/math-rag", en: "Math & RAG", hi: "गणित और RAG" },
  { href: "/tech-stack", en: "Tech Stack", hi: "तकनीक" },
  { href: "/world", en: "Maps", hi: "मानचित्र" },
] as const;

export interface MarketingNavbarProps {
  lang?: UiLang;
  onToggleLang?: () => void;
  /** Use "docked" inside full-viewport non-scrolling pages like /overview */
  mode?: "fixed" | "docked";
  /** Optional overrides (used by DockNavbar wrapper for /) */
  customLinks?: string[];
  customRoutes?: string[];
  customLangLabel?: string;
  ctaHref?: string;
  ctaLabel?: string;
}

/** Split into visual grapheme clusters so Hindi Devanagari matras never detach. */
function splitGraphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

const WAVE_RADIUS = 56; // px around pointer where letters swell & rise
const WAVE_MAX_LIFT = 5.5; // px upward lift directly under pointer
const WAVE_MAX_SCALE_Y = 1.24; // vertical pop directly under pointer
const WAVE_MAX_SCALE_X = 1.14; // horizontal width expansion directly under pointer
const WAVE_MAX_GAP = 1.8; // subtle extra breathing margin (px) around crested letter

export default function MarketingNavbar({
  lang = "en",
  mode = "fixed",
  customLinks,
  customRoutes,
  ctaHref = "/indore",
  ctaLabel,
}: MarketingNavbarProps) {
  const pathname = usePathname();
  const isHi = lang === "hi";
  const isFixed = mode === "fixed";

  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const navigationRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const charRefs = useRef<(HTMLSpanElement | null)[][]>([]);
  // Cached untransformed character center-X positions per link (zero jitter!)
  const charCentersRef = useRef<number[][]>([]);
  const reduceMotionRef = useRef(false);
  const rafRef = useRef(0);

  const navItems = useMemo(
    () =>
      customLinks && customRoutes
        ? customLinks.map((label, i) => ({
            href: customRoutes[i],
            label,
            chars: splitGraphemes(label),
          }))
        : DEFAULT_ITEMS.map((item) => {
            const label = isHi ? item.hi : item.en;
            return {
              href: item.href,
              label,
              chars: splitGraphemes(label),
            };
          }),
    [customLinks, customRoutes, isHi],
  );

  const navKey = navItems.map((i) => i.label).join("|");

  const activeIdx = navItems.findIndex(
    (item) => pathname === item.href || pathname?.startsWith(`${item.href}/`),
  );

  const moveIndicatorTo = useCallback((idx: number | null) => {
    const navigation = navigationRef.current;
    const indicator = indicatorRef.current;
    if (!navigation || !indicator) return;

    if (idx === null || idx < 0 || !linkRefs.current[idx]) {
      indicator.style.opacity = "0";
      return;
    }

    const link = linkRefs.current[idx]!;
    // Use offsetLeft/offsetWidth relative to navigationRef so scroll width/padding
    // transitions never cause alignment drift!
    indicator.style.width = `${link.offsetWidth}px`;
    indicator.style.left = `${link.offsetLeft}px`;
    indicator.style.opacity = "1";
  }, []);

  /** Measure untransformed letter centers relative to the viewport on enter. */
  const cacheCharCenters = useCallback((idx: number) => {
    const spans = charRefs.current[idx];
    if (!spans) return;
    // Temporarily clear transforms? Only needed if already mid-wave; instead compute
    // using offsetLeft relative to link + link's current left edge!
    const link = linkRefs.current[idx];
    if (!link) return;
    const linkRect = link.getBoundingClientRect();
    charCentersRef.current[idx] = spans.map((sp) => {
      if (!sp) return 0;
      return linkRect.left + sp.offsetLeft + sp.offsetWidth / 2;
    });
  }, []);

  const resetLinkChars = useCallback((idx: number) => {
    const spans = charRefs.current[idx];
    if (!spans) return;
    for (const sp of spans) {
      if (!sp) continue;
      sp.style.transform = "translate3d(0, 0, 0) scale(1, 1)";
      sp.style.paddingLeft = "0px";
      sp.style.paddingRight = "0px";
      sp.style.color = "";
    }
  }, []);

  const resetAllChars = useCallback(() => {
    for (let i = 0; i < charRefs.current.length; i++) {
      resetLinkChars(i);
    }
  }, [resetLinkChars]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      reduceMotionRef.current = mq.matches;
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    charCentersRef.current = [];
    const target = hoveredIdx !== null ? hoveredIdx : activeIdx;
    moveIndicatorTo(target >= 0 ? target : null);

    // Keep indicator locked cleanly throughout scroll shrink CSS transitions
    let frames = 0;
    let raf = 0;
    const syncDuringTransition = () => {
      moveIndicatorTo(target >= 0 ? target : null);
      if (++frames < 24) {
        raf = window.requestAnimationFrame(syncDuringTransition);
      }
    };
    raf = window.requestAnimationFrame(syncDuringTransition);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [hoveredIdx, activeIdx, navKey, scrolled, moveIndicatorTo]);

  useEffect(() => {
    const nav = navigationRef.current;
    if (!nav || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      charCentersRef.current = [];
      const target = hoveredIdx !== null ? hoveredIdx : activeIdx;
      moveIndicatorTo(target >= 0 ? target : null);
    });
    ro.observe(nav);
    linkRefs.current.forEach((el) => {
      if (el) ro.observe(el);
    });
    return () => ro.disconnect();
  }, [hoveredIdx, activeIdx, navKey, moveIndicatorTo]);

  useEffect(() => {
    const onResize = () => {
      charCentersRef.current = [];
      const target = hoveredIdx !== null ? hoveredIdx : activeIdx;
      moveIndicatorTo(target >= 0 ? target : null);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [hoveredIdx, activeIdx, moveIndicatorTo]);

  // Smooth scroll shrink (height + subtle width pull-in + frosted glass)
  useEffect(() => {
    if (!isFixed) return;
    const onScroll = () => {
      setScrolled(window.scrollY > 28);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isFixed]);

  useEffect(() => {
    setMenuOpen(false);
    resetAllChars();
  }, [pathname, resetAllChars]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const applyWave = useCallback(
    (idx: number, pointerX: number) => {
      const spans = charRefs.current[idx];
      if (!spans || spans.length === 0) return;

      if (!charCentersRef.current[idx] || charCentersRef.current[idx].length !== spans.length) {
        cacheCharCenters(idx);
      }
      const centers = charCentersRef.current[idx];
      if (!centers) return;

      for (let i = 0; i < spans.length; i++) {
        const sp = spans[i];
        if (!sp) continue;

        const dist = Math.abs(pointerX - centers[i]);
        if (dist < WAVE_RADIUS) {
          // Smooth raised-cosine bell wave centered directly on the hovered character
          const t = (Math.cos((dist / WAVE_RADIUS) * Math.PI) + 1) / 2;
          const lift = -WAVE_MAX_LIFT * t;
          const scaleX = 1 + (WAVE_MAX_SCALE_X - 1) * t;
          const scaleY = 1 + (WAVE_MAX_SCALE_Y - 1) * t;
          const gap = WAVE_MAX_GAP * t;

          sp.style.transform = `translate3d(0, ${lift.toFixed(2)}px, 0) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
          sp.style.paddingLeft = `${gap.toFixed(2)}px`;
          sp.style.paddingRight = `${gap.toFixed(2)}px`;
          sp.style.color = "#faf8f5";
        } else {
          sp.style.transform = "translate3d(0, 0, 0) scale(1, 1)";
          sp.style.paddingLeft = "0px";
          sp.style.paddingRight = "0px";
          sp.style.color = "";
        }
      }

      // Update sliding indicator width live as the hovered word breathes wider
      moveIndicatorTo(idx);
    },
    [cacheCharCenters, moveIndicatorTo],
  );

  const handleLinkPointerEnter = (idx: number) => {
    setHoveredIdx(idx);
    cacheCharCenters(idx);
    moveIndicatorTo(idx);
  };

  const handleLinkPointerMove = (
    e: React.PointerEvent<HTMLAnchorElement>,
    idx: number,
  ) => {
    if (reduceMotionRef.current || e.pointerType === "touch") return;
    const x = e.clientX;
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = 0;
      applyWave(idx, x);
    });
  };

  const handleLinkPointerLeave = (idx: number) => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    resetLinkChars(idx);
    // Let CSS settle width before snapping indicator back to active route
    window.setTimeout(() => moveIndicatorTo(activeIdx >= 0 ? activeIdx : null), 40);
  };

  const handleNavPointerLeave = () => {
    setHoveredIdx(null);
    resetAllChars();
    moveIndicatorTo(activeIdx >= 0 ? activeIdx : null);
  };

  const handleLinkFocus = (idx: number) => {
    setHoveredIdx(idx);
    moveIndicatorTo(idx);
    const spans = charRefs.current[idx];
    if (!spans || reduceMotionRef.current) return;
    spans.forEach((sp) => {
      if (!sp) return;
      sp.style.transform = "translate3d(0, -2px, 0) scale(1.04, 1.08)";
    });
  };

  const handleLinkBlur = (idx: number) => {
    resetLinkChars(idx);
    setHoveredIdx(null);
    moveIndicatorTo(activeIdx >= 0 ? activeIdx : null);
  };

  const resolvedCta =
    ctaLabel ?? (isHi ? "शहर में प्रवेश करें" : "Enter City World");

  return (
    <>
      <header
        className={`cn-pnav-wrap${isFixed ? " is-fixed" : " is-docked"}${
          isFixed && scrolled ? " scrolled" : ""
        }`}
      >
        <nav className="cn-pnav-bar" aria-label="Primary">
          <Link href="/" className="cn-pnav-brand" aria-label="CitiNeeti Home">
            <svg
              viewBox="0 0 32 32"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <path d="M5 27V13L16 5L27 13V27H5Z" />
              <path d="M12 27V17H20V27M10 13H13M19 13H22M15 10V13" />
            </svg>
            <span>CitiNeeti</span>
          </Link>

          <div
            ref={navigationRef}
            className={`cn-pnav-links${menuOpen ? " open" : ""}`}
            onPointerLeave={handleNavPointerLeave}
          >
            <span
              ref={indicatorRef}
              className="cn-pnav-indicator"
              aria-hidden="true"
            />
            {navItems.map((item, idx) => {
              const isActive = idx === activeIdx;
              const indicatorIdx = hoveredIdx !== null ? hoveredIdx : activeIdx;
              const isHighlighted = idx === indicatorIdx;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  ref={(el) => {
                    linkRefs.current[idx] = el;
                  }}
                  className={`cn-pnav-link${isActive ? " active" : ""}${
                    isHighlighted ? " is-highlighted" : ""
                  }`}
                  aria-current={isActive ? "page" : undefined}
                  aria-label={item.label}
                  onPointerEnter={() => handleLinkPointerEnter(idx)}
                  onPointerMove={(e) => handleLinkPointerMove(e, idx)}
                  onPointerLeave={() => handleLinkPointerLeave(idx)}
                  onFocus={() => handleLinkFocus(idx)}
                  onBlur={() => handleLinkBlur(idx)}
                  onClick={() => setMenuOpen(false)}
                >
                  <span className="cn-pnav-word" aria-hidden="true">
                    {item.chars.map((ch, ci) => (
                      <span
                        key={`${idx}-${ci}`}
                        ref={(el) => {
                          if (!charRefs.current[idx]) {
                            charRefs.current[idx] = [];
                          }
                          charRefs.current[idx][ci] = el;
                        }}
                        className="cn-pnav-ch"
                      >
                        {ch === " " ? "\u00A0" : ch}
                      </span>
                    ))}
                  </span>
                </Link>
              );
            })}

            {/* Mobile-only CTA inside expanded drawer */}
            <div className="cn-pnav-mobile-actions">
              <Link
                href={ctaHref}
                className="cn-pnav-cta"
                onClick={() => setMenuOpen(false)}
              >
                {resolvedCta} <span>↗</span>
              </Link>
            </div>
          </div>

          <div className="cn-pnav-actions">
            <Link href={ctaHref} className="cn-pnav-cta">
              {resolvedCta} <span>↗</span>
            </Link>
          </div>

          <button
            type="button"
            className="cn-pnav-menu-btn"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? "✕" : "☰"}
          </button>
        </nav>
      </header>

      {isFixed && <div className="cn-pnav-spacer" aria-hidden="true" />}

      <style jsx>{`
        .cn-pnav-spacer {
          height: 68px;
          width: 100%;
          flex-shrink: 0;
        }

        .cn-pnav-wrap {
          width: 100%;
          z-index: 1000;
          padding: 0;
          box-sizing: border-box;
          display: flex;
          justify-content: center;
          font-family: "DM Sans", -apple-system, BlinkMacSystemFont, "Inter Variable", "Inter", "Noto Sans Devanagari Variable", sans-serif;
          transition: padding 0.48s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .cn-pnav-wrap.is-fixed {
          position: fixed;
          top: 0;
          left: 0;
        }

        .cn-pnav-wrap.is-docked {
          position: relative;
          flex-shrink: 0;
          padding: 0;
        }

        .cn-pnav-wrap.scrolled {
          padding: 10px clamp(16px, 4vw, 64px) 0;
        }

        /* Original full-width seamless editorial top bar (no outer card box at top) */
        .cn-pnav-bar {
          position: relative;
          width: 100%;
          max-width: 100%;
          height: 68px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 clamp(20px, 4.5vw, 64px);
          background: rgba(248, 247, 242, 0.94);
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
          border: 1px solid transparent;
          border-bottom-color: rgba(25, 75, 56, 0.14);
          border-radius: 0;
          box-sizing: border-box;
          transition:
            max-width 0.56s cubic-bezier(0.22, 1, 0.36, 1),
            height 0.48s cubic-bezier(0.22, 1, 0.36, 1),
            padding 0.48s cubic-bezier(0.22, 1, 0.36, 1),
            background-color 0.42s ease,
            box-shadow 0.48s cubic-bezier(0.22, 1, 0.36, 1),
            border-radius 0.48s cubic-bezier(0.22, 1, 0.36, 1),
            border-color 0.42s ease;
        }

        /* On scroll: smoothly shrinks smaller into a sleek squarish frosted floating bar */
        .cn-pnav-wrap.scrolled .cn-pnav-bar {
          max-width: min(1120px, 100%);
          height: 52px;
          padding: 0 14px 0 20px;
          background: rgba(248, 247, 242, 0.9);
          backdrop-filter: blur(20px) saturate(160%);
          -webkit-backdrop-filter: blur(20px) saturate(160%);
          border-color: rgba(25, 75, 56, 0.16);
          box-shadow: 0 12px 34px -14px rgba(20, 45, 33, 0.18);
          border-radius: 10px;
        }

        .cn-pnav-bar :global(.cn-pnav-brand) {
          display: flex;
          align-items: center;
          gap: 10px;
          font-family: "Instrument Serif", Georgia, "Times New Roman", serif;
          font-size: 27px;
          font-weight: 600;
          line-height: 0.95;
          letter-spacing: -0.055em;
          text-decoration: none;
          color: #144230 !important;
          flex-shrink: 0;
          transform: none;
          transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .cn-pnav-wrap.scrolled .cn-pnav-bar :global(.cn-pnav-brand) {
          transform: scale(0.92);
          transform-origin: left center;
        }

        .cn-pnav-bar :global(.cn-pnav-brand:hover) {
          color: #194b38 !important;
        }

        .cn-pnav-bar :global(.cn-pnav-brand svg) {
          width: 25px;
          height: 25px;
          flex-shrink: 0;
          transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .cn-pnav-bar :global(.cn-pnav-brand:hover svg) {
          transform: rotate(-12deg) scale(1.12);
        }

        .cn-pnav-location {
          font-size: 10.5px;
          letter-spacing: 0.14em;
          color: #88877f;
          margin-left: 6px;
          font-weight: 600;
          white-space: nowrap;
          transition: opacity 0.3s ease;
        }

        .cn-pnav-wrap.scrolled .cn-pnav-location {
          opacity: 0.65;
        }

        .cn-pnav-links {
          display: flex;
          align-items: center;
          gap: 4px;
          position: relative;
        }

        .cn-pnav-bar :global(.cn-pnav-link) {
          position: relative;
          display: inline-flex;
          align-items: center;
          padding: 10px 14px;
          color: #393a35 !important;
          text-decoration: none;
          font-size: 13.5px;
          font-weight: 500;
          z-index: 1;
          white-space: nowrap;
          border-radius: 8px;
          transition:
            color 0.25s ease,
            padding 0.35s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .cn-pnav-wrap.scrolled .cn-pnav-bar :global(.cn-pnav-link) {
          padding: 8px 12px;
          font-size: 13px;
        }

        .cn-pnav-bar :global(.cn-pnav-link.active) {
          color: #194b38 !important;
        }

        .cn-pnav-bar :global(.cn-pnav-link.is-highlighted),
        .cn-pnav-bar :global(.cn-pnav-link.is-highlighted .cn-pnav-ch),
        .cn-pnav-bar :global(.cn-pnav-link:hover),
        .cn-pnav-bar :global(.cn-pnav-link:focus-visible) {
          color: #faf8f5 !important;
        }

        .cn-pnav-bar :global(.cn-pnav-link:focus-visible) {
          outline: 2px solid #a9863c;
          outline-offset: 2px;
        }

        .cn-pnav-word {
          display: inline-flex;
          align-items: baseline;
          line-height: 1.2;
        }

        /* Individual kinetic character — lifts, swells, and breathes in width */
        .cn-pnav-ch {
          display: inline-block;
          transform-origin: center bottom;
          will-change: transform, padding;
          transition:
            transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
            padding 220ms cubic-bezier(0.22, 1, 0.36, 1),
            color 180ms ease;
        }

        /* High-contrast dark green sliding highlight — hovered text flips to crisp light cream */
        .cn-pnav-indicator {
          position: absolute;
          top: 50%;
          left: 0;
          height: 36px;
          border-radius: 7px;
          background: #194b38;
          transform: translateY(-50%);
          opacity: 0;
          pointer-events: none;
          z-index: 0;
          transition:
            left 0.36s cubic-bezier(0.22, 1, 0.36, 1),
            width 0.28s cubic-bezier(0.22, 1, 0.36, 1),
            height 0.35s cubic-bezier(0.22, 1, 0.36, 1),
            opacity 0.2s ease;
        }

        .cn-pnav-wrap.scrolled .cn-pnav-indicator {
          height: 32px;
        }

        .cn-pnav-actions {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
        }

        .cn-pnav-mobile-actions {
          display: none;
        }

        .cn-pnav-language {
          border: 1px solid #d7d5ce;
          padding: 9px 13px;
          border-radius: 7px;
          background: transparent;
          color: #183d30;
          font-family: inherit;
          font-size: 12px;
          font-weight: 600;
          line-height: 1;
          white-space: nowrap;
          transition:
            background-color 0.25s ease,
            border-color 0.25s ease,
            color 0.25s ease,
            transform 0.12s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .cn-pnav-language:hover {
          background: #194b38;
          border-color: #194b38;
          color: #faf8f5;
          transform: translateY(-1px);
        }

        .cn-pnav-language:active {
          transform: scale(0.97);
        }

        .cn-pnav-bar :global(.cn-pnav-cta) {
          position: relative;
          background: #194b38;
          color: #faf8f5 !important;
          padding: 10px 18px;
          border: 1px solid #194b38;
          border-radius: 7px;
          text-decoration: none;
          font-size: 12.5px;
          font-weight: 600;
          line-height: 1;
          display: inline-flex;
          align-items: center;
          gap: 10px;
          overflow: hidden;
          white-space: nowrap;
          transition:
            background-color 0.22s cubic-bezier(0.22, 1, 0.36, 1),
            border-color 0.22s cubic-bezier(0.22, 1, 0.36, 1),
            color 0.22s cubic-bezier(0.22, 1, 0.36, 1),
            transform 0.22s cubic-bezier(0.22, 1, 0.36, 1),
            box-shadow 0.26s ease;
        }

        .cn-pnav-bar :global(.cn-pnav-cta:hover) {
          background: #faf8f5;
          border-color: #194b38;
          color: #194b38 !important;
          transform: translateY(-1px);
          box-shadow: 0 8px 20px -12px rgba(25, 75, 56, 0.35);
        }

        .cn-pnav-bar :global(.cn-pnav-cta:active) {
          transform: scale(0.97);
          transition-duration: 0.12s;
        }

        .cn-pnav-bar :global(.cn-pnav-cta span) {
          display: inline-block;
          transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .cn-pnav-bar :global(.cn-pnav-cta:hover span) {
          transform: translateX(4px);
        }

        .cn-pnav-menu-btn {
          display: none;
          border: 0;
          background: transparent;
          color: #194b38;
          font-size: 22px;
          line-height: 1;
          padding: 6px;
          border-radius: 7px;
          transition: background-color 0.2s ease, transform 0.12s ease;
        }

        .cn-pnav-menu-btn:hover {
          background: #e8eee7;
          color: #194b38;
          transform: none;
        }

        .cn-pnav-menu-btn:active {
          transform: scale(0.95);
        }

        @media (max-width: 1080px) {
          .cn-pnav-location {
            display: none;
          }
        }

        @media (max-width: 820px) {
          .cn-pnav-spacer {
            height: 82px;
          }
          .cn-pnav-wrap,
          .cn-pnav-wrap.scrolled {
            padding: 10px;
          }
          .cn-pnav-bar {
            padding: 0 14px;
          }
          .cn-pnav-links {
            display: none;
            position: absolute;
            top: 70px;
            left: 0;
            right: 0;
            padding: 12px;
            background: #faf9f5;
            border: 1px solid #dddcd5;
            border-radius: 10px;
            flex-direction: column;
            align-items: stretch;
            box-shadow: 0 15px 35px rgba(0, 0, 0, 0.08);
            z-index: 1001;
          }
          .cn-pnav-wrap.scrolled .cn-pnav-links {
            top: 60px;
          }
          .cn-pnav-links.open {
            display: flex;
          }
          .cn-pnav-bar :global(.cn-pnav-link) {
            padding: 14px;
          }
          .cn-pnav-indicator {
            display: none;
          }
          .cn-pnav-bar :global(.cn-pnav-link.is-highlighted),
          .cn-pnav-bar :global(.cn-pnav-link.is-highlighted .cn-pnav-ch),
          .cn-pnav-bar :global(.cn-pnav-link:hover) {
            color: #194b38 !important;
          }
          .cn-pnav-actions {
            display: none;
          }
          .cn-pnav-mobile-actions {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 12px 10px 4px;
            margin-top: 6px;
            border-top: 1px solid #e6e3da;
          }
          .cn-pnav-menu-btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .cn-pnav-wrap,
          .cn-pnav-bar,
          .cn-pnav-bar :global(.cn-pnav-brand),
          .cn-pnav-bar :global(.cn-pnav-brand svg),
          .cn-pnav-bar :global(.cn-pnav-link),
          .cn-pnav-ch,
          .cn-pnav-indicator,
          .cn-pnav-language,
          .cn-pnav-bar :global(.cn-pnav-cta),
          .cn-pnav-bar :global(.cn-pnav-cta::after),
          .cn-pnav-bar :global(.cn-pnav-cta span) {
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
    </>
  );
}
