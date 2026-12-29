"use client";
import { useCity } from "../CityProvider";
import { ENABLED_THEMES, THEME_META, type ThemeId } from "./themes";

function ThemeThumb({ id }: { id: ThemeId }) {
  if (id === "coastal") {
    return (
      <svg viewBox="0 0 64 40" width="44" height="28" aria-hidden>
        <rect width="64" height="40" rx="5" fill="#d6d4be" />
        <path d="M0 15 Q20 26 42 20 T64 21 L64 31 Q42 28 20 33 L0 31 Z" fill="#337c96" />
        <rect x="8" y="8" width="12" height="6" rx="1" fill="#c44b38" />
        <rect x="24" y="6" width="8" height="8" rx="1" fill="#e8ecee" />
        <rect x="52" y="13" width="4" height="19" fill="#b8bebd" />
        <rect x="6" y="12" width="3" height="9" fill="#c84637" />
        <circle cx="7.5" cy="11" r="2" fill="#f7e083" />
      </svg>
    );
  }
  if (id === "beach") {
    return (
      <svg viewBox="0 0 64 40" width="44" height="28" aria-hidden>
        <rect width="64" height="40" rx="5" fill="#eedcb4" />
        <path d="M0 19 Q24 26 44 21 T64 22 L64 31 Q42 29 22 33 L0 30 Z" fill="#3cb1c2" />
        <path d="M0 18 Q24 24 44 19 T64 20" fill="none" stroke="#f7f1de" strokeWidth="2.5" />
        <circle cx="15" cy="12" r="3" fill="#eb7554" />
        <circle cx="25" cy="11" r="3" fill="#46a3a8" />
        <rect x="44" y="8" width="12" height="7" rx="1" fill="#f7f3e8" />
        <path d="M12 28 L52 28" stroke="#d8c094" strokeWidth="2" />
      </svg>
    );
  }
  if (id === "mountain") {
    return (
      <svg viewBox="0 0 64 40" width="44" height="28" aria-hidden>
        <rect width="64" height="40" rx="5" fill="#7c966a" />
        <polygon points="0,18 14,3 28,18" fill="#6f7a74" />
        <polygon points="10,7 14,3 18,7" fill="#f0f4f5" />
        <polygon points="36,19 52,2 64,16 64,19" fill="#5e6b66" />
        <polygon points="48,6 52,2 56,6" fill="#f0f4f5" />
        <path d="M0 23 Q22 28 42 22 T64 24 L64 31 Q42 28 22 34 L0 30 Z" fill="#3985a8" />
        <polygon points="22,34 26,25 30,34" fill="#3a6342" />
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
    </div>
  );
}
