import cityData from "@/data/city.json";
import { allocation } from "./analytics";
import { FundingBar } from "./LiveMetrics";
import { useCity } from "../CityProvider";
import { PRESET_POLICIES as P } from "@/lib/engine/simulate";
import { rankInterventions } from "@/lib/engine/triageRanker";
import { SlidersHorizontal } from "lucide-react";
const budget = cityData.discretionaryBudgetCapCr;
const ranks = rankInterventions();
export default function LeftControlRail() {
  const { mode, policy: p, patch, set, history, shock } = useCity();
  const { gross, grants } = allocation(history, p);
  const used = gross - grants;
  const utilization = (100 * used) / budget;
  return (
    <aside className="card rail">
      <h3>
        <SlidersHorizontal /> Policy console
      </h3>
      <div className="tabs row">
        {(["statusQuo", "capexOnly", "optimal"] as const).map((k, i) => (
          <button
            key={k}
            className={p === P[k] ? "on" : ""}
            onClick={() =>
              set({
                policy: P[k],
                mode: mode === "crisis" ? mode : i ? "sandbox" : "status_quo",
              })
            }
          >
            {["Baseline", "CapEx", "Optimal"][i]}
          </button>
        ))}
      </div>
      <div className="budget">
        <div
          className="ring"
          style={{
            background:
              "conic-gradient(" +
              (used > budget ? "#bf4e36" : "#26755b") +
              " " +
              Math.min(100, utilization) +
              "%,#e8e7de 0)",
          }}
        >
          <b>{Math.round(utilization)}%</b>
        </div>
        <div>
          <small>Annual allocation</small>
          <strong>
            ₹{used.toFixed(1)} <small>/ {budget} Cr</small>
          </strong>
          <small>Net cost after grants</small>
        </div>
      </div>
      <FundingBar />
      {mode === "crisis" && (
        <section className="shock">
          <strong>Year 3 shocks</strong>
          <div className="row">
            {(["floodW5", "factoryW2", "migrationW6"] as const).map((k, i) => (
              <button
                key={k}
                className={shock[k] ? "on" : ""}
                onClick={() =>
                  set({
                    shock: {
                      ...shock,
                      [k]: shock[k] ? 0 : [0.85, 0.3, 0.25][i],
                    },
                    year: 3,
                    camera: ["W5", "W2", "W6"][i],
                    lens: i ? "traffic" : "flood",
                  })
                }
              >
                {["Flood", "Job loss", "Influx"][i]}
              </button>
            ))}
          </div>
        </section>
      )}
      <div>
        <b>W3 ↔ W2 bridge</b>
        <div className="row sites">
          {(["none", "siteA", "siteB"] as const).map((v, i) => (
            <button
              key={v}
              className={v === p.bridgeSite ? "on" : ""}
              onClick={() => {
                patch({ bridgeSite: v, bridgeW3W2: i > 0 });
                set({ camera: ["City", "Site A", "Site B"][i] });
              }}
            >
              {["None", "Site A", "Site B"][i]}
            </button>
          ))}
        </div>
      </div>
      {(
        [
          "extraCapexCr",
          "opexRatio",
          "floodDrainCr",
          "youthCounselingCr",
          "capGrantShare",
        ] as const
      ).map((k, i) => (
        <label key={k}>
          <span>
            {
              [
                "Roads & junctions",
                "Preventive O&M",
                "W5 drainage",
                "W4 youth skilling",
                "Strategic grants",
              ][i]
            }
            <b>
              {i === 1 || i === 4
                ? +(p[k] * 100).toFixed(1) + "%"
                : "₹" + p[k] + " Cr"}
            </b>
          </span>
          <input
            type="range"
            min={i === 1 ? 0.04 : 0}
            max={[80, 0.18, 50, 50, 0.75][i]}
            step={[1, 0.001, 1, 1, 0.05][i]}
            value={p[k]}
            onChange={(e) => patch({ [k]: +e.target.value })}
          />
        </label>
      ))}
      {(["widenW2Exit", "taxComplianceBoost", "floodDrainCr"] as const).map(
        (k, i) => (
          <label className="toggle" key={k}>
            {["W2 exit widening", "GIS property tax", "W5 flood protection"][i]}
            <input
              type="checkbox"
              checked={!!p[k]}
              onChange={(e) =>
                patch({
                  [k]:
                    i === 0
                      ? e.target.checked
                      : e.target.checked
                        ? i === 1
                          ? 0.12
                          : 14
                        : 0,
                })
              }
            />
          </label>
        ),
      )}
      {mode === "status_quo" ? (
        <details>
          <summary>Social ROI triage</summary>
          {ranks.map((r) => (
            <p key={r.id}>
              {r.rank}. {r.label} · {r.priorityScore}
            </p>
          ))}
        </details>
      ) : (
        <a className="tags" href="#ledger">
          {p.bridgeW3W2 ? "UCF · AMRUT 2.0 · " : ""}16th FC{" "}
          {p.youthCounselingCr > 0 ? " · NAPS" : ""}
        </a>
      )}
    </aside>
  );
}