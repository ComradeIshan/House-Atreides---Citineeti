import { useCity } from "../CityProvider";
import { Activity } from "lucide-react";
export default function TemporalPainPoints() {
  const { pain, set, year } = useCity();
  return (
    <aside className="card pain">
      <h3>
        <Activity />
        Citizen priorities <small>Y{year}</small>
      </h3>
      {pain.map((p) => (
        <button
          title={p.metricSnapshot + " · Recommend Policy"}
          key={p.id}
          onClick={() => set({ drawer: p.id, playing: false })}
        >
          <span>
            {p.title}
            <b>{p.severity.toFixed(0)}</b>
          </span>
          <div className="track">
            <div style={{ width: p.severity + "%" }} />
          </div>
          <small>
            {p.wardTag} · {p.deltaFromPrevYear > 0 ? "+" : ""}
            {p.deltaFromPrevYear}
          </small>
        </button>
      ))}
      <button
        className="outline"
        onClick={() => set({ drawer: pain[0].id, playing: false })}
      >
        Recommend Policy
      </button>
    </aside>
  );
}
