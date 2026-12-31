import { memo, useState } from "react";
import {
  Waypoints,
  Layers,
  Route,
  Droplet,
  Waves,
  Footprints,
  MoveHorizontal,
  Trash2,
  Sparkles,
  X,
} from "lucide-react";
import {
  elevated,
  utility,
  type ConstructionState,
  type InfrastructureConfig,
  type Suggestion,
} from "../../lib/indore/constructionTypes";
import type { ConstructionManager } from "../../lib/indore/constructionManager";
import type { Result } from "../../lib/indore/traffic";
import s from "./indore.module.css";

const tools = [
  ["bridge", "Bridge", Waypoints],
  ["flyover", "Flyover", Layers],
  ["road", "Road", Route],
  ["pipeline", "Pipeline", Droplet],
  ["drainage", "Drainage", Waves],
  ["footbridge", "Footbridge", Footprints],
  ["road_widening", "Widen road", MoveHorizontal],
] as const;

const PRIORITY_BADGE: Record<Suggestion["priority"], { bg: string; fg: string }> = {
  high: { bg: "#fae0de", fg: "#a12720" },
  medium: { bg: "#fcf4d6", fg: "#8a6400" },
  low: { bg: "#e1f5e8", fg: "#186a3b" },
};

export default memo(function InfrastructureConstructionPanel({
  manager,
  plan,
  traffic,
  onShow,
  onFocus,
  onFocusSuggestion,
}: {
  manager: ConstructionManager;
  plan: ConstructionState;
  traffic?: Result;
  onShow: () => void;
  onFocus: () => void;
  onFocusSuggestion?: (s: Suggestion) => void;
}) {
  const {
    mode,
    phase,
    config,
    preview,
    validation,
    built,
    suggestions,
    showingSuggestions,
  } = plan;
  const [searching, setSearching] = useState(false);
  const [rate, setRate] = useState("");
  function range(
    label: string,
    key: "width" | "curveRadius" | "elevation",
    min: number,
    max: number,
    step: number,
  ) {
    return (
      <label>
        {label} · {Math.abs(config[key]).toFixed(1)} m
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={config[key]}
          onChange={(e) =>
            manager.updateConfig({ [key]: Number(e.target.value) })
          }
        />
      </label>
    );
  }
  return (
    <>
      {!mode ? (
        <>
          <div className={s.buildTools}>
            {tools.map(([id, name, Icon]) => (
              <button
                key={id}
                onClick={() => {
                  onShow();
                  setRate("");
                  manager.startConstruction(id);
                }}
              >
                <Icon size={15} />
                {id === "road_widening" ? name : "Draw " + name}
              </button>
            ))}
          </div>
          <div className={s.suggestBar}>
            <button
              type="button"
              className={s.suggestBtn}
              disabled={!traffic}
              onClick={() => {
                if (!traffic) return;
                onShow();
                manager.generateSuggestions(traffic);
              }}
            >
              <Sparkles size={15} />
              Suggest
            </button>
            {suggestions.length > 0 && (
              <button
                type="button"
                className={s.miniBtn}
                onClick={() => manager.clearSuggestions()}
                aria-label="Clear suggestions"
              >
                <X size={13} /> Clear
              </button>
            )}
          </div>
          {showingSuggestions && suggestions.length > 0 && (
            <div className={s.suggestionList} aria-label="Infrastructure suggestions">
              {suggestions.map((item) => {
                const label =
                  tools.find(([id]) => id === item.type)?.[1] ?? item.type;
                const badge = PRIORITY_BADGE[item.priority];
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={s.suggestionCard}
                    onClick={() => {
                      onShow();
                      onFocusSuggestion?.(item);
                      manager.applySuggestion(item);
                      onFocus();
                    }}
                  >
                    <div className={s.suggestionHead}>
                      <strong>{label}</strong>
                      <span
                        className={s.priorityPill}
                        style={{ background: badge.bg, color: badge.fg }}
                      >
                        {item.priority}
                      </span>
                    </div>
                    <span className={s.suggestionReason}>{item.reason}</span>
                    <span className={s.suggestionImpact}>
                      {item.estimatedImprovement}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          <h2>{tools.find(([id]) => id === mode)?.[1]}</h2>
          <p role="status">
            {phase === "selecting_start"
              ? "Select starting point on a road"
              : phase === "selecting_end"
                ? "Select ending point on a road"
                : "Review and configure"}
          </p>
          {mode === "bridge" && phase === "selecting_start" && (
            <button
              disabled={searching}
              onClick={async () => {
                setSearching(true);
                try {
                  if (await manager.suggestCrossing()) onFocus();
                } finally {
                  setSearching(false);
                }
              }}
            >
              {searching
                ? "Checking water crossings..."
                : "Suggest a water crossing"}
            </button>
          )}
          {preview && (
            <div className={s.buildOptions}>
              {!utility(mode) && mode !== "footbridge" && (
                <label>
                  Total lanes
                  <select
                    value={config.lanes}
                    onChange={(e) =>
                      manager.updateConfig({ lanes: Number(e.target.value) })
                    }
                  >
                    {[1, 2, 4, 6].map((n) => (
                      <option key={n} value={n}>
                        {n === 1 ? "1 (A → B)" : n}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {elevated(mode) && range("Rise", "elevation", 3, 15, 0.5)}
              {utility(mode) && (
                <>
                  {range("Depth", "elevation", -12, -2, 0.5)}
                  {range("Diameter", "width", 0.4, 2, 0.1)}
                </>
              )}
              {mode === "footbridge" && range("Width", "width", 2, 5, 0.5)}
              {mode !== "road_widening" &&
                range("Min. radius", "curveRadius", 20, 200, 5)}
              {!utility(mode) && (
                <label>
                  Surface
                  <select
                    value={config.material}
                    onChange={(e) =>
                      manager.updateConfig({
                        material: e.target
                          .value as InfrastructureConfig["material"],
                      })
                    }
                  >
                    {["concrete", "asphalt", "steel"].map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
              )}
              {elevated(mode) && (
                <label>
                  <input
                    type="checkbox"
                    checked={config.includeGuardrails}
                    onChange={(e) =>
                      manager.updateConfig({
                        includeGuardrails: e.target.checked,
                      })
                    }
                  />{" "}
                  Guardrails
                </label>
              )}
              <label>
                Unit cost (₹/m)
                <input
                  type="number"
                  min="0"
                  placeholder="Optional"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                />
              </label>
              <strong>
                {preview.length.toFixed(1)} m{" "}
                {Number(rate) > 0 &&
                  " · Est. ₹" +
                    Math.round(Number(rate) * preview.length).toLocaleString(
                      "en-IN",
                    )}
              </strong>
            </div>
          )}
          {phase === "previewing" && (
            <button onClick={() => manager.reselectEnd()}>
              Move end point
            </button>
          )}
          {validation?.errors.map((e) => (
            <p key={e.code} role="alert" style={{ color: "#a53225" }}>
              {e.message}
            </p>
          ))}
          <div className={s.actions}>
            {phase === "previewing" && (
              <button
                className={s.primary}
                disabled={!validation?.valid}
                onClick={() => {
                  if (manager.confirmConstruction(Number(rate))) onShow();
                }}
              >
                Confirm construction
              </button>
            )}
            <button onClick={() => manager.cancelConstruction()}>Cancel</button>
          </div>
        </>
      )}
      {built.length > 0 && <h2>Confirmed works</h2>}
      {built.some((p) => utility(p.type)) && (
        <button
          aria-pressed={plan.underground}
          onClick={() => {
            onShow();
            manager.toggleUnderground();
          }}
        >
          Underground view {plan.underground ? "on" : "off"}
        </button>
      )}
      {built.map((p, i) => (
        <div key={p.id} className={s.buildRow}>
          {tools.find(([id]) => id === p.type)?.[1]} {i + 1} ·{" "}
          {p.length.toFixed(1)} m{" "}
          {p.cost && " · ₹" + Math.round(p.cost).toLocaleString("en-IN")}
          <button
            aria-label={"Remove " + p.type + " " + (i + 1)}
            onClick={() => {
              manager.remove(p.id);
              onShow();
            }}
          >
            <Trash2 size={14} />
            Remove
          </button>
        </div>
      ))}
    </>
  );
});
