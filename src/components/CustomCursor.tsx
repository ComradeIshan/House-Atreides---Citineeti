"use client";
import { useEffect, useState, useRef } from "react";

export default function CustomCursor() {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [cursorColor, setCursorColor] = useState("#000000");
  const [isHovering, setIsHovering] = useState(false);
  const cursorRef = useRef<HTMLDivElement>(null);
  const targetPosition = useRef({ x: 0, y: 0 });
  const currentPosition = useRef({ x: 0, y: 0 });
  const rafId = useRef<number | undefined>(undefined);

  // Get contrasting color for text
  const getContrastColor = (bgColor: string): string => {
    // Convert hex to RGB
    const hex = bgColor.replace("#", "");
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);

    // Calculate luminance
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    return luminance > 0.5 ? "#000000" : "#FFFFFF";
  };

  // Get background color of element
  const getElementColor = (element: Element): string => {
    const computedStyle = window.getComputedStyle(element);
    let bgColor = computedStyle.backgroundColor;

    // If transparent or rgba with 0 alpha, check parent
    if (
      bgColor === "transparent" ||
      bgColor === "rgba(0, 0, 0, 0)" ||
      bgColor === ""
    ) {
      if (element.parentElement) {
        return getElementColor(element.parentElement);
      }
      return "#f5f3ee"; // Default paper color
    }

    // Convert rgb/rgba to hex
    const rgbaMatch = bgColor.match(
      /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*[\d.]+)?\)/,
    );
    if (rgbaMatch) {
      const r = parseInt(rgbaMatch[1]).toString(16).padStart(2, "0");
      const g = parseInt(rgbaMatch[2]).toString(16).padStart(2, "0");
      const b = parseInt(rgbaMatch[3]).toString(16).padStart(2, "0");
      return `#${r}${g}${b}`;
    }

    return bgColor;
  };

  // Smooth animation loop
  const animate = () => {
    const ease = 0.15; // Smoothness factor - lower = smoother but slower

    currentPosition.current.x +=
      (targetPosition.current.x - currentPosition.current.x) * ease;
    currentPosition.current.y +=
      (targetPosition.current.y - currentPosition.current.y) * ease;

    setPosition({
      x: currentPosition.current.x,
      y: currentPosition.current.y,
    });

    rafId.current = requestAnimationFrame(animate);
  };

  useEffect(() => {
    // Start animation loop
    rafId.current = requestAnimationFrame(animate);

    const handleMouseMove = (e: MouseEvent) => {
      targetPosition.current = { x: e.clientX, y: e.clientY };

      // Check element under cursor
      const elementUnderCursor = document.elementFromPoint(
        e.clientX,
        e.clientY,
      );

      if (elementUnderCursor) {
        const tagName = elementUnderCursor.tagName.toLowerCase();
        const isInteractive =
          tagName === "a" ||
          tagName === "button" ||
          !!elementUnderCursor.closest("a") ||
          !!elementUnderCursor.closest("button");

        setIsHovering(!!isInteractive);

        // Get background color and set contrasting cursor color
        const bgColor = getElementColor(elementUnderCursor);
        const contrastColor = getContrastColor(bgColor);
        setCursorColor(contrastColor);

        // Also update text color if hovering text
        if (
          tagName === "h1" ||
          tagName === "h2" ||
          tagName === "p" ||
          tagName === "span" ||
          tagName === "a" ||
          tagName === "button"
        ) {
          const element = elementUnderCursor as HTMLElement;
          if (!element.dataset.originalColor) {
            element.dataset.originalColor =
              window.getComputedStyle(element).color;
          }
          element.style.transition = "color 0.3s ease";
          element.style.color = contrastColor;
        }
      }
    };

    const handleMouseLeave = () => {
      // Reset all modified text colors
      document.querySelectorAll("[data-original-color]").forEach((el) => {
        const element = el as HTMLElement;
        element.style.color = element.dataset.originalColor || "";
        delete element.dataset.originalColor;
      });
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseleave", handleMouseLeave);
      if (rafId.current) {
        cancelAnimationFrame(rafId.current);
      }
    };
  }, []);

  return (
    <>
      <style jsx global>{`
        * {
          cursor: none !important;
        }

        body {
          cursor: none !important;
        }
      `}</style>
      <div
        ref={cursorRef}
        className="custom-cursor"
        style={{
          left: `${position.x}px`,
          top: `${position.y}px`,
          backgroundColor: cursorColor,
          transform: `translate(-50%, -50%) scale(${isHovering ? 1.5 : 1})`,
        }}
      />
      <style jsx>{`
        .custom-cursor {
          position: fixed;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          pointer-events: none;
          z-index: 10000;
          mix-blend-mode: difference;
          transition:
            transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275),
            background-color 0.3s ease;
          will-change: transform, left, top;
        }

        @media (max-width: 850px) {
          .custom-cursor {
            display: none;
          }
        }
      `}</style>
    </>
  );
}
