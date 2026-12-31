"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const CURSOR_SIZE = 28;
const CURSOR_RADIUS = CURSOR_SIZE / 2;
const BACKDROP_FILTER = "grayscale(1) invert(1) contrast(12)";
const TEXT_INPUT_SELECTOR =
  'input[type="text"], input[type="search"], input[type="email"], input[type="number"], input[type="url"], input[type="password"], input[type="tel"], input:not([type]), textarea, select, [contenteditable="true"]';

function supportsInvertingBackdrop(): boolean {
  if (
    typeof window === "undefined" ||
    typeof CSS === "undefined" ||
    !CSS.supports
  ) {
    return false;
  }
  return (
    CSS.supports("backdrop-filter", BACKDROP_FILTER) ||
    CSS.supports("-webkit-backdrop-filter", BACKDROP_FILTER)
  );
}

function parseRgb(raw: string): [number, number, number, number] | null {
  const m = raw.match(
    /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?\s*\)/i,
  );
  if (!m) return null;
  return [
    Number(m[1]),
    Number(m[2]),
    Number(m[3]),
    m[4] === undefined ? 1 : Number(m[4]),
  ];
}

function effectiveLuminance(el: Element | null): number {
  let node: Element | null = el;
  while (node && node !== document.documentElement) {
    const rgba = parseRgb(window.getComputedStyle(node).backgroundColor);
    if (rgba && rgba[3] >= 0.45) {
      return (0.2126 * rgba[0] + 0.7152 * rgba[1] + 0.0722 * rgba[2]) / 255;
    }
    node = node.parentElement;
  }
  // Warm alabaster default canvas
  return 0.96;
}

/**
 * Plain 28px two-layer sibling circle rendered directly inside document.body:
 * - Over cream/light surfaces: turns rich dark green (#194b38) and flips dark
 *   text beneath it to crisp light cream (#faf8f5).
 * - Over dark green surfaces: flips to crisp light cream (#faf8f5) with dark text.
 * Follows the pointer 1:1 with zero lerp lag. Disabled on touch & text inputs.
 */
export default function InvertingCursor() {
  const invertRef = useRef<HTMLDivElement>(null);
  const tintRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const fineHover = window.matchMedia("(hover: hover) and (pointer: fine)");
    const evaluate = () => {
      setEnabled(fineHover.matches && supportsInvertingBackdrop());
    };
    evaluate();
    fineHover.addEventListener("change", evaluate);
    return () => fineHover.removeEventListener("change", evaluate);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const root = document.documentElement;
    root.setAttribute("data-inverting-cursor", "on");

    let visible = false;
    let overInput = false;
    let isDarkBg = false;
    let raf = 0;
    let lastX = -100;
    let lastY = -100;

    const syncVisibility = (show: boolean) => {
      const o = show ? "1" : "0";
      if (invertRef.current) invertRef.current.style.opacity = o;
      if (tintRef.current) tintRef.current.style.opacity = o;
    };

    const syncTintTone = () => {
      const tint = tintRef.current;
      if (!tint) return;
      if (isDarkBg) {
        // Dark green surface underneath → invert produces bright white circle + dark text;
        // multiplying by warm cream (#faf8f5) keeps the circle crisp cream with deep green text!
        tint.style.backgroundColor = "#faf8f5";
        tint.style.mixBlendMode = "multiply";
      } else {
        // Cream/light surface underneath → invert produces black circle + bright white text;
        // screening with #194b38 lifts the black circle to exact dark green while keeping text crisp cream!
        tint.style.backgroundColor = "#194b38";
        tint.style.mixBlendMode = "screen";
      }
    };

    const inspectSurface = () => {
      raf = 0;
      if (!visible) return;
      const el = document.elementFromPoint(lastX, lastY);
      const isInput = Boolean(el?.closest?.(TEXT_INPUT_SELECTOR));
      if (isInput !== overInput) {
        overInput = isInput;
        syncVisibility(!overInput);
      }
      if (overInput) return;

      const lum = effectiveLuminance(el);
      const nextDark = lum < 0.36;
      if (nextDark !== isDarkBg) {
        isDarkBg = nextDark;
        syncTintTone();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") {
        visible = false;
        syncVisibility(false);
        root.removeAttribute("data-inverting-cursor");
        return;
      }

      if (!root.hasAttribute("data-inverting-cursor")) {
        root.setAttribute("data-inverting-cursor", "on");
      }

      lastX = e.clientX;
      lastY = e.clientY;
      const transform = `translate3d(${lastX - CURSOR_RADIUS}px, ${lastY - CURSOR_RADIUS}px, 0)`;

      // Direct 1:1 positioning on both sibling layers — zero visible lag
      if (invertRef.current) invertRef.current.style.transform = transform;
      if (tintRef.current) tintRef.current.style.transform = transform;

      if (!visible) {
        visible = true;
        syncTintTone();
        syncVisibility(!overInput);
      }

      if (!raf) raf = window.requestAnimationFrame(inspectSurface);
    };

    const onHide = () => {
      visible = false;
      syncVisibility(false);
    };

    const onScroll = () => {
      if (visible && !raf) raf = window.requestAnimationFrame(inspectSurface);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("mouseleave", onHide);
    window.addEventListener("blur", onHide);

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      root.removeAttribute("data-inverting-cursor");
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("mouseleave", onHide);
      window.removeEventListener("blur", onHide);
    };
  }, [enabled]);

  if (!enabled) return null;

  const sharedCircle: React.CSSProperties = {
    position: "fixed",
    left: 0,
    top: 0,
    width: `${CURSOR_SIZE}px`,
    height: `${CURSOR_SIZE}px`,
    borderRadius: "50%",
    pointerEvents: "none",
    opacity: 0,
    transform: "translate3d(-100px, -100px, 0)",
    willChange: "transform, opacity",
  };

  return createPortal(
    <>
      <style jsx global>{`
        html[data-inverting-cursor="on"],
        html[data-inverting-cursor="on"] * {
          cursor: none !important;
        }
        html[data-inverting-cursor="on"] input[type="text"],
        html[data-inverting-cursor="on"] input[type="search"],
        html[data-inverting-cursor="on"] input[type="email"],
        html[data-inverting-cursor="on"] input[type="number"],
        html[data-inverting-cursor="on"] input[type="url"],
        html[data-inverting-cursor="on"] input[type="password"],
        html[data-inverting-cursor="on"] input[type="tel"],
        html[data-inverting-cursor="on"] input:not([type]),
        html[data-inverting-cursor="on"] textarea,
        html[data-inverting-cursor="on"] [contenteditable="true"] {
          cursor: text !important;
        }
        html[data-inverting-cursor="on"] select {
          cursor: auto !important;
        }
      `}</style>
      {/* Layer 1: Inverts strictly what lies beneath the 28px circle */}
      <div
        ref={invertRef}
        aria-hidden="true"
        style={{
          ...sharedCircle,
          zIndex: 2147483646,
          backdropFilter: BACKDROP_FILTER,
          WebkitBackdropFilter: BACKDROP_FILTER,
          backgroundColor: "rgba(255, 255, 255, 0.001)",
        }}
      />
      {/* Layer 2: Sibling color-grade layer — turns inverted black → #194b38 dark green over cream, keeping text crisp light cream */}
      <div
        ref={tintRef}
        aria-hidden="true"
        style={{
          ...sharedCircle,
          zIndex: 2147483647,
          backgroundColor: "#194b38",
          mixBlendMode: "screen",
        }}
      />
    </>,
    document.body,
  );
}
