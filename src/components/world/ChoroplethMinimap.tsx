import { useCity } from "../CityProvider";
import { centers, color, paths } from "./plan";
import { THEME_META } from "./themes";
export default function ChoroplethMinimap() {
  const { snap, lens, theme, set } = useCity();
  const meta = THEME_META[theme];
  return (
    <div className="lens card">
      <div>
        <small>Spatial lens · {meta.name}</small>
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
      <svg viewBox="90 60 620 570" width="85" aria-label="Ward risk map">
        <rect
          x="90"
          y="60"
          width="620"
          height="570"
          rx="18"
          fill={meta.palette.land}
          opacity="0.45"
        />
        {meta.minimapWaterWidth > 0 && (
          <path
            d={meta.minimapWaterPath}
            fill="none"
            stroke={meta.palette.waterStroke}
            strokeWidth={meta.minimapWaterWidth}
          />
        )}
        {meta.minimapExtras?.map((ex, idx) => (
          <path
            key={idx}
            d={ex.d}
            fill={ex.fill ?? "none"}
            stroke={ex.stroke ?? "none"}
            strokeWidth={ex.strokeWidth}
            strokeLinecap="round"
            opacity={ex.opacity ?? 1}
          />
        ))}
        {Object.entries(paths).map(([id, ps]) =>
          id === "e_w3_w2" && snap.bridges.siteA !== "active" ? null : (
            <polyline
              key={id}
              points={ps.join(" ")}
              fill="none"
              stroke={meta.palette.road}
              strokeWidth="11"
            />
          ),
        )}
        {snap.wards.map((w, i) => (
          <g
            key={i}
            transform={"translate(" + centers[i] + ")"}
            onClick={() => set({ camera: w.id })}
            style={{ cursor: "pointer" }}
          >
            <circle r="57" fill={color(w.choroplethIntensity)} />
            <text y={18} fill="white" textAnchor="middle" fontSize="52">
              {w.id}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
