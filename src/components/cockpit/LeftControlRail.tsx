import { useCity } from "../CityProvider";
import { rankInterventions } from "@/lib/engine/triageRanker";
import { SlidersHorizontal } from "lucide-react";
const ranks = rankInterventions();
export default function LeftControlRail() {
  const { mode, policy: p, patch, set, audit, shock, profile } = useCity();
  const g = profile.guidelines;
  const presets = profile.presets;
  const used = parseFloat(audit.rules[0].observedValue.slice(1));
  const capPct = Math.round((used / g.budgetCapCr) * 100);
  const isPreset = (k: "statusQuo" | "capexOnly" | "optimal") => {
    const pr = presets[k];
    return (
      p.bridgeSite === pr.bridgeSite &&
      p.opexRatio === pr.opexRatio &&
      p.extraCapexCr === pr.extraCapexCr &&
      p.floodDrainCr === pr.floodDrainCr &&
      p.youthCounselingCr === pr.youthCounselingCr
    );
  };
  return (
    <aside className="card rail">
      <h3>
        <SlidersHorizontal /> Policy console
      </h3>
      <div className="tabs row">
        {(["statusQuo", "capexOnly", "optimal"] as const).map((k, i) => (
          <button
            key={k}
            className={isPreset(k) ? "on" : ""}
            onClick={() =>
              set({
                policy: { ...presets[k] },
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
              (used > g.budgetCapCr ? "#bf4e36" : "#26755b") +
              " " +
              Math.min(100, capPct) +
              "%,#e8e7de 0)",
          }}
        >
          <b>{capPct}%</b>
        </div>
        <div>
          <small>Annual allocation</small>
          <strong>
            ₹{used} <small>/ {g.budgetCapCr} Cr</small>
          </strong>
          <small>Net cost after grants</small>
        </div>
      </div>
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
                {g.shockLabels[i]}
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
            {g.sliderLabels[i]}
            <b>
              {i === 1 || i === 4
                ? +(p[k] * 100).toFixed(1) + "%"
                : "₹" + p[k] + " Cr"}
            </b>
          </span>
          <input
            type="range"
            min={i === 1 ? 0.04 : 0}
            max={[Math.max(80, g.budgetCapCr), 0.18, 50, 50, 0.75][i]}
            step={[1, 0.001, 1, 1, 0.05][i]}
            value={p[k]}
            onChange={(e) => patch({ [k]: +e.target.value })}
          />
        </label>
      ))}
      {(["widenW2Exit", "taxComplianceBoost", "floodDrainCr"] as const).map(
        (k, i) => (
          <label className="toggle" key={k}>
            {g.toggleLabels[i]}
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
                          : presets.optimal.floodDrainCr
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
          {g.schemesTag}
        </a>
      )}
    </aside>
  );
}
