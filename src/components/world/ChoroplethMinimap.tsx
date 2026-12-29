import { useCity } from "../CityProvider";
import { color } from "./plan";
import { THEME_META } from "./themes";
export default function ChoroplethMinimap() {
  const { snap, lens, theme, profile, set } = useCity();
  const meta = THEME_META[theme];
  const isWide = theme !== "city";
  const vb = isWide ? "-180 -110 1140 940" : "90 60 620 570";
  const nodeR = isWide ? 82 : 57;
  const fontSize = isWide ? 68 : 52;
  const textY = isWide ? 24 : 18;
  return (
    <div className="lens card">
      <div>
        <small>Spatial lens · {profile.name}</small>
        <div className="row">
          {(["traffic", "youth", "flood", "tax", "sentiment"] as const).map(
            (l) => (
              <button
                key={l}
                className={lens === l ? "on" : ""}
                onClick={() => set({ lens: l })}
              >
                {l === "sentiment" ? "Mood" : l}
              </button>
            ),
          )}
        </div>
        <div className="row">
          <small>Low risk</small>
          <i />
          <small>Critical</small>
        </div>
      </div>
      <svg viewBox={vb} width="96" aria-label="Ward risk map">
        <rect
          x={isWide ? -180 : 90}
          y={isWide ? -110 : 60}
          width={isWide ? 1140 : 620}
          height={isWide ? 940 : 570}
          rx={isWide ? 28 : 18}
          fill={meta.palette.land}
          opacity="0.52"
        />
        {theme === "coastal" && (
          <path
            d="M-180 -110 L120 -110 Q140 220 120 350 L960 350 L960 440 L120 440 Q140 580 110 830 L-180 830 Z"
            fill={meta.palette.waterStroke}
            opacity="0.88"
          />
        )}
        {theme === "beach" && (
          <>
            <path
              d="M-180 -110 L35 -110 Q40 240 120 350 L960 355 L960 432 L120 438 Q160 620 260 830 L-180 830 Z"
              fill={meta.palette.waterStroke}
              opacity="0.88"
            />
            <path
              d="M42 -110 Q46 235 128 345 M128 446 Q172 620 272 830"
              fill="none"
              stroke="#f5dfb0"
              strokeWidth="42"
            />
          </>
        )}
        {theme === "mountain" && (
          <>
            <path
              d="M-180 -110 L960 -110 L960 30 L-180 30 Z"
              fill="#627069"
              opacity="0.65"
            />
            <path
              d="M-180 355 L170 355 Q365 305 520 365 L960 370 L960 420 L520 425 Q365 475 170 425 L-180 425 Z"
              fill={meta.palette.waterStroke}
              opacity="0.9"
            />
          </>
        )}
        {theme === "city" && meta.minimapWaterWidth > 0 && (
          <path
            d={meta.minimapWaterPath}
            fill="none"
            stroke={meta.palette.waterStroke}
            strokeWidth={meta.minimapWaterWidth}
          />
        )}
        {Object.entries(profile.visualPaths).map(([id, ps]) =>
          id === "e_w3_w2" && snap.bridges.siteA !== "active" ? null : (
            <polyline
              key={id}
              points={ps.join(" ")}
              fill="none"
              stroke={meta.palette.road}
              strokeWidth={isWide ? 18 : 11}
            />
          ),
        )}
        {snap.wards.map((w, i) => {
          const c = profile.wards[i].centroid;
          return (
            <g
              key={i}
              transform={"translate(" + c + ")"}
              onClick={() => set({ camera: w.id })}
              style={{ cursor: "pointer" }}
            >
              <circle r={nodeR} fill={color(w.choroplethIntensity)} />
              <text y={textY} fill="white" textAnchor="middle" fontSize={fontSize} fontWeight="bold">
                {w.id}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
