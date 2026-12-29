import { useCity } from "../CityProvider";
import { centers, color, paths } from "./plan";
export default function ChoroplethMinimap() {
  const { snap, lens, set } = useCity();
  return (
    <div className="lens card">
      <div>
        <small>Spatial lens</small>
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
        <path
          d="M90 370 Q260 430 420 390 T720 390"
          fill="none"
          stroke="#afd4d5"
          strokeWidth="48"
        />
        {Object.entries(paths).map(([id, ps]) =>
          id === "e_w3_w2" && snap.bridges.siteA !== "active" ? null : (
            <polyline
              key={id}
              points={ps.join(" ")}
              fill="none"
              stroke="#9c9b8b"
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
