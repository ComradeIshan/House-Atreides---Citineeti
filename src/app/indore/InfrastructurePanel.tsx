"use client";
import type { InfrastructureType } from "@/lib/indore/infrastructure";

export type InfrastructurePanelProps = {
  selected: InfrastructureType | null;
  onSelect: (type: InfrastructureType | null) => void;
};

type InfraCat = {
  type: InfrastructureType;
  label: string;
  icon: string;
  color: string;
  desc: string;
};

const CATEGORIES: InfraCat[] = [
  { type: "bridges",          label: "Bridges & Flyovers",          icon: "🌉", color: "#e09b21", desc: "Animated pulse along bridge geometry with traffic overlay" },
  { type: "pipelines",        label: "Underground Pipelines",       icon: "🔵", color: "#2b87a8", desc: "3D underground tubes with directional flow animation" },
  { type: "roads",            label: "Roads & Transport Network",   icon: "🛣️", color: "#168474", desc: "Animated flowing highlight across road hierarchy" },
  { type: "universities",     label: "Universities & Colleges",     icon: "🎓", color: "#5b6ea8", desc: "Glowing building caps with animated halo" },
  { type: "hospitals",        label: "Hospitals & Healthcare",      icon: "🏥", color: "#d93829", desc: "Red pulse highlight on all mapped healthcare facilities" },
  { type: "industrial",       label: "Industrial Facilities",       icon: "🏭", color: "#586e75", desc: "Highlight all manufacturing and industrial buildings" },
  { type: "railway",          label: "Railway Infrastructure",      icon: "🚂", color: "#8B4513", desc: "Animated rail corridor highlight" },
  { type: "parks",            label: "Parks & Public Spaces",       icon: "🌳", color: "#29a860", desc: "Green glow on parks and open spaces" },
  { type: "public_transport", label: "Public Transport",            icon: "🚌", color: "#235963", desc: "Bus stops and transit infrastructure" },
];

const panelStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 0,
};

const headerStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  color: "#416954",
  margin: "0 0 8px 0",
};

export default function InfrastructurePanel({ selected, onSelect }: InfrastructurePanelProps) {
  return (
    <div style={panelStyle}>
      <p style={headerStyle}>Infrastructure Layers</p>
      <p style={{ fontSize: 11, color: "#6a8275", margin: "0 0 10px", lineHeight: 1.5 }}>
        Select a category to highlight it on the map with animated effects.
      </p>
      {CATEGORIES.map((cat) => {
        const isActive = selected === cat.type;
        return (
          <button
            key={cat.type}
            onClick={() => onSelect(isActive ? null : cat.type)}
            style={{
              width: "100%",
              textAlign: "left",
              padding: "9px 11px",
              marginBottom: 5,
              border: isActive ? `2px solid ${cat.color}` : "1px solid #d4ddd8",
              borderRadius: 7,
              background: isActive ? `${cat.color}18` : "white",
              cursor: "pointer",
              transition: "all 0.18s ease",
              display: "flex",
              alignItems: "center",
              gap: 9,
            }}
          >
            <span style={{ fontSize: 16, lineHeight: 1 }}>{cat.icon}</span>
            <span style={{ flex: 1 }}>
              <span style={{
                display: "block",
                fontSize: 12,
                fontWeight: isActive ? 700 : 500,
                color: isActive ? cat.color : "#243b38",
                lineHeight: 1.3,
              }}>
                {cat.label}
              </span>
              {isActive && (
                <span style={{
                  display: "block",
                  fontSize: 10.5,
                  color: cat.color,
                  marginTop: 2,
                  opacity: 0.85,
                }}>
                  {cat.desc}
                </span>
              )}
            </span>
            {isActive && (
              <span style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: cat.color,
                boxShadow: `0 0 6px ${cat.color}`,
                flexShrink: 0,
                animation: "pulse 1.4s ease-in-out infinite",
              }} />
            )}
          </button>
        );
      })}
      {selected && (
        <button
          onClick={() => onSelect(null)}
          style={{
            marginTop: 4,
            padding: "7px 10px",
            border: "1px solid #d4ddd8",
            borderRadius: 6,
            background: "white",
            cursor: "pointer",
            fontSize: 11.5,
            color: "#6a8275",
            width: "100%",
          }}
        >
          ✕ Clear highlight
        </button>
      )}
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(1.4); }
        }
      `}</style>
    </div>
  );
}
