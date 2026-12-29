import { memo } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  ReferenceLine,
  YAxis,
} from "recharts";
import { Play, Pause } from "lucide-react";
import { useCity, money } from "../CityProvider";
const Spark = memo(function Spark({
  k,
}: {
  k: "GDP" | "debt" | "CSI" | "H_infra";
}) {
  const { now, history, year, mapBase } = useCity();
  return (
    <div className="spark">
      <small>
        {
          {
            GDP: "City GDP",
            debt: "Municipal debt",
            CSI: "Citizen mood",
            H_infra: "Road health",
          }[k]
        }
      </small>
      <strong>
        {k === "GDP" || k === "debt"
          ? money(now[k])
          : now[k].toFixed(1) + " / 100"}
      </strong>
      <ResponsiveContainer width="100%" height={37} minWidth={1}>
        <LineChart data={history.map((r, i) => ({ v: r[k], b: mapBase[i][k] }))}>
          <YAxis hide domain={["auto", "auto"]} />
          <Line
            dataKey="b"
            stroke="#a6ada8"
            strokeDasharray="4 3"
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="v"
            strokeWidth={2}
            stroke={k === "debt" ? "#b56848" : "#28755a"}
            dot={false}
            isAnimationActive={false}
          />
          <ReferenceLine x={year} stroke="#434d47" strokeDasharray="2 2" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
});
export default function TimelineDock() {
  const { year, set, now, playing, mapBase, mapCapex } = useCity();
  return (
    <footer className="card">
      <div className="charts">
        <section>
          <button
            className="on play"
            aria-label={playing ? "Pause" : "Play"}
            onClick={() =>
              set({ playing: !playing, year: year === 10 ? 0 : year })
            }
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <div>
            <span>
              <b>
                FY {2026 + year}–{27 + year}
              </b>{" "}
              Year {year} / 10
            </span>
            <input
              aria-label="Simulation year"
              type="range"
              min={0}
              max={10}
              value={year}
              onChange={(e) => set({ year: +e.target.value, playing: false })}
            />
            <span>
              <small>Y0</small>
              <small>Y5 cliff</small>
              <small>Y10</small>
            </span>
          </div>
        </section>
        {(["GDP", "debt", "CSI", "H_infra"] as const).map((k) => (
          <Spark key={k} k={k} />
        ))}
      </div>
      <div className="impact">
        <b>Human impact</b>
        <span>{money(mapCapex[year].debt - now.debt)} debt avoided vs CapEx</span>
        <span>
          {Math.round(
            (mapBase[year].U_youth - now.U_youth) * 100000,
          ).toLocaleString("en-IN")}{" "}
          youth jobs vs baseline
        </span>
        <span>Freight index {now.C_freight.toFixed(1)}</span>
        <a href="#ledger">Impact ledger ↓</a>
      </div>
    </footer>
  );
}
