import { useCity } from "../CityProvider";
import { Activity } from "lucide-react";
const trends = {
  falling: {
    arrow: "↓",
    label: "Improving",
    tone: "bg-[#E0F1E7] text-[#1E4D3B]",
    end: "#92D5AE",
  },
  rising: {
    arrow: "↑",
    label: "Rising",
    tone: "bg-amber-100 text-amber-800",
    end: "#F6C866",
  },
  stable: {
    arrow: "→",
    label: "Stable",
    tone: "bg-slate-100 text-slate-600",
    end: "#9DADB5",
  },
};
export default function TemporalPainPoints() {
  const { pain, set, year } = useCity();
  return (
    <aside className="card pain">
      <h3>
        <Activity />
        Citizen priorities <small>Y{year}</small>
      </h3>
      {pain.map((p) => {
        const trend = trends[p.trend];
        const delta = p.deltaFromPrevYear;
        const change =
          delta === 0 ? "0" : (delta > 0 ? "+" : "") + delta.toFixed(1);
        const start =
          p.severity >= 70
            ? "#A44235"
            : p.severity >= 40
              ? "#346B51"
              : "#1E4D3B";
        return (
          <button
            title={p.metricSnapshot + " · Recommend Policy"}
            key={p.id}
            onClick={() => set({ drawer: p.id, playing: false })}
          >
            <span className="gap-1.5!">
              {p.title}
              <b className="ml-auto text-[1.2em] tabular-nums">
                {p.severity.toFixed(0)}
              </b>
              <b
                aria-label={trend.label + " " + change}
                title={trend.label}
                className={`shrink-0 whitespace-nowrap rounded-md px-1.5 py-1 text-[0.94em] font-medium tabular-nums ${trend.tone}`}
              >
                {trend.arrow} {change}
              </b>
            </span>
            <div className="track h-1.5! overflow-hidden">
              <div
                className="transition-all duration-300"
                style={{
                  width: p.severity + "%",
                  background: `linear-gradient(90deg,${start},${trend.end})`,
                }}
              />
            </div>
            <small>{p.wardTag}</small>
          </button>
        );
      })}
      <button
        className="outline"
        onClick={() => set({ drawer: pain[0].id, playing: false })}
      >
        Recommend Policy
      </button>
    </aside>
  );
}
