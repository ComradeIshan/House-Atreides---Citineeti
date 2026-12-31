"use client";
import Link from "next/link";
import { useCity } from "../CityProvider";
import { ENABLED_THEMES, THEME_META, type ThemeId } from "./themes";

export function IndoreThumb() {
  return (
    <svg viewBox="0 0 64 40" width="44" height="28" aria-hidden>
      <rect width="64" height="40" rx="4" fill="#ece9e1" />
      {/* Subtle ward grid & realistic OSM road arteries */}
      <path
        d="M0 13 L64 10 M0 28 L64 26 M19 0 L22 40 M43 0 L41 40 M10 0 L34 40"
        stroke="#c9c4b8"
        strokeWidth="2.2"
        fill="none"
      />
      <path
        d="M0 20 L64 18 M31 0 L32 40"
        stroke="#194b38"
        strokeWidth="1.6"
        opacity="0.7"
      />
      {/* Realistic urban footprints */}
      <rect x="6" y="4" width="8" height="6" rx="1" fill="#cfc9ba" />
      <rect x="24" y="4" width="12" height="5" rx="1" fill="#d8c3a5" />
      <rect x="46" y="4" width="12" height="4" rx="1" fill="#c49474" />
      <rect x="6" y="21" width="10" height="5" rx="1" fill="#d4cfc4" />
      <rect x="24" y="21" width="13" height="5" rx="1" fill="#5b8b72" opacity="0.75" />
      <rect x="46" y="20" width="11" height="5" rx="1" fill="#d6b58f" />
      <rect x="25" y="30" width="11" height="6" rx="1" fill="#c9c2b2" />
      <circle cx="32" cy="19" r="3" fill="#a9863c" stroke="#faf8f5" strokeWidth="1" />
    </svg>
  );
}

export function ThemeThumb({ id }: { id: ThemeId }) {
  if (id === "coastal") {
    return (
      <svg viewBox="0 0 64 40" width="44" height="28" aria-hidden>
        <rect width="64" height="40" rx="5" fill="#d5d3ba" />
        {/* ~33% open sea on the left + shipping channel */}
        <path
          d="M0 0 L21 0 Q24 14 21 19 L64 19 L64 25 L21 25 Q24 31 20 40 L0 40 Z"
          fill="#2f7e9e"
        />
        <rect x="6" y="7" width="8" height="3" rx="1" fill="#c44b38" />
        <rect x="10" y="21" width="9" height="3" rx="1" fill="#f2f6f7" />
        <rect x="8" y="31" width="7" height="3" rx="1" fill="#d49438" />
        <rect x="25" y="10" width="8" height="6" rx="1" fill="#c44b38" />
        <rect x="38" y="9" width="12" height="7" rx="1" fill="#e8ecee" />
        <rect x="57" y="17" width="4" height="10" fill="#a8aeb0" />
        <circle cx="19" cy="17" r="2.2" fill="#f7e083" stroke="#c84637" strokeWidth="1" />
      </svg>
    );
  }
  if (id === "beach") {
    return (
      <svg viewBox="0 0 64 40" width="44" height="28" aria-hidden>
        <rect width="64" height="40" rx="5" fill="#eedcb4" />
        {/* Sweeping ocean corner on left/SW + turquoise lagoon */}
        <path
          d="M0 0 L15 0 Q14 14 20 19 L64 21 L64 25 L21 26 Q22 33 34 40 L0 40 Z"
          fill="#33adc2"
        />
        {/* Golden sand curve */}
        <path
          d="M16 0 Q15 13 21 18 M22 27 Q23 33 35 40"
          fill="none"
          stroke="#f5dfb0"
          strokeWidth="5"
        />
        {/* Palm green belt */}
        <path
          d="M21 0 Q20 12 26 17 M27 28 Q29 33 41 40"
          fill="none"
          stroke="#5ea352"
          strokeWidth="3.5"
        />
        {/* Homes & resorts inland */}
        <rect x="34" y="7" width="10" height="7" rx="1" fill="#fffaf0" />
        <rect x="48" y="9" width="10" height="6" rx="1" fill="#ea7a57" />
        <rect x="42" y="29" width="14" height="7" rx="1" fill="#2ba3a8" />
        <circle cx="17" cy="28" r="2.5" fill="#eb6546" />
      </svg>
    );
  }
  if (id === "mountain") {
    return (
      <svg viewBox="0 0 64 40" width="44" height="28" aria-hidden>
        <rect width="64" height="40" rx="5" fill="#7c966a" />
        {/* Snow-capped peaks ringing ALL sides */}
        <polygon points="0,16 12,2 24,16" fill="#5e6b66" />
        <polygon points="8,7 12,2 16,7" fill="#f0f4f5" />
        <polygon points="18,15 32,1 46,15" fill="#6f7d76" />
        <polygon points="27,6 32,1 37,6" fill="#f0f4f5" />
        <polygon points="40,16 53,2 64,15 64,16" fill="#55635e" />
        <polygon points="49,6 53,2 57,6" fill="#f0f4f5" />
        {/* Side & lower foothills */}
        <polygon points="0,40 0,18 11,40" fill="#4f5f59" />
        <polygon points="64,40 53,40 64,18" fill="#4f5f59" />
        {/* Central alpine lake */}
        <ellipse cx="32" cy="24" rx="18" ry="6.5" fill="#3a92ba" stroke="#78c4e0" strokeWidth="1" />
        <path d="M0 24 L15 24 M49 24 L64 24" stroke="#3a92ba" strokeWidth="3.5" />
        <polygon points="17,37 21,29 25,37" fill="#2e523a" />
        <polygon points="41,37 45,29 49,37" fill="#2e523a" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 40" width="44" height="28" aria-hidden>
      <rect width="64" height="40" rx="5" fill="#d5ceaf" />
      <path d="M0 19 Q22 25 40 20 T64 21 L64 29 Q40 27 22 32 L0 27 Z" fill="#519fa5" />
      <rect x="8" y="8" width="9" height="8" rx="1" fill="#c49474" />
      <rect x="22" y="7" width="14" height="10" rx="1" fill="#e7c59d" />
      <rect x="44" y="9" width="12" height="9" rx="1" fill="#d68952" />
      <rect x="14" y="31" width="18" height="6" rx="1" fill="#be6842" />
    </svg>
  );
}

export default function ThemeSelector({ compact = false }: { compact?: boolean }) {
  const { theme, set } = useCity();
  return (
    <div
      className={compact ? "themes card compact" : "themes card"}
      role="radiogroup"
      aria-label="Map theme selector"
    >
      {ENABLED_THEMES.map((id) => {
        const meta = THEME_META[id];
        const active = theme === id;
        return (
          <button
            key={id}
            role="radio"
            aria-checked={active}
            className={active ? "theme-chip on" : "theme-chip"}
            onClick={() => set({ theme: id })}
            title={meta.subtitle}
          >
            <ThemeThumb id={id} />
            <span>{meta.name}</span>
          </button>
        );
      })}
      <Link
        href="/indore"
        className="theme-chip theme-chip-indore"
        title="Realistic Indore · 6-Ward OSM Digital Twin"
        aria-label="Open Realistic Indore Digital Twin"
      >
        <IndoreThumb />
        <span>Indore</span>
      </Link>
    </div>
  );
}
