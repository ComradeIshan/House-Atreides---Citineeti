"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { ClonedCityMapProps } from "./ClonedCityMap3D";

function MapSkeleton() {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "grid",
        placeItems: "center",
        color: "#1e4d3b",
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: 14,
        backgroundColor: "#efece6",
        backgroundImage:
          "linear-gradient(30deg, rgba(30,77,59,0.045) 12%, transparent 12.5%, transparent 87%, rgba(30,77,59,0.045) 87.5%, rgba(30,77,59,0.045)), linear-gradient(150deg, rgba(30,77,59,0.045) 12%, transparent 12.5%, transparent 87%, rgba(30,77,59,0.045) 87.5%, rgba(30,77,59,0.045))",
        backgroundSize: "48px 84px",
      }}
    >
      <div
        style={{
          padding: "8px 16px",
          borderRadius: 999,
          background: "rgba(255,255,255,0.88)",
          border: "1px solid #e2ddd3",
          boxShadow: "0 4px 12px rgba(66,47,20,0.06)",
        }}
      >
        Preparing Malwa-Nagar 3D diorama…
      </div>
    </div>
  );
}

const LazyMapInner = dynamic<ClonedCityMapProps>(
  () => import("./ClonedCityMap3D"),
  {
    ssr: false,
    loading: () => <MapSkeleton />,
  },
);

/**
 * Lazy-mounted wrapper so scrollable pages (/how-it-works) keep only the
 * currently visible viewport(s) as live WebGL contexts while rendering an
 * instant warm-alabaster isometric skeleton everywhere else (< 100ms paint).
 */
export function ClonedCityMap(props: ClonedCityMapProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setVisible(entry.isIntersecting);
      },
      { rootMargin: "120px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={hostRef}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
    >
      {visible ? <LazyMapInner {...props} /> : <MapSkeleton />}
    </div>
  );
}
