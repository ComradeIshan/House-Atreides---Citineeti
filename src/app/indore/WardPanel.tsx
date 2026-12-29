"use client";
import { Globe, Layers } from "lucide-react";
import type { WardId } from "@/lib/engine/types";
import type { LayerVisibility } from "@/lib/indore/scene";
import type { SimStats } from "@/lib/indore/sim";
import {
  INDORE_WARDS,
  TIMELINE_YEARS,
  WARD_BY_ID,
  type CityEconomyBundle,
  type HeatmapMode,
  type PolicyPresetId,
  type TimelineYear,
} from "@/lib/indore/wards";
import s from "./indore.module.css";

const HEATMAP_OPTIONS: { id: HeatmapMode; label: string }[] = [
  { id: "off", label: "Off (Ward colors)" },
  { id: "land_current", label: "Land-Value Index (Current)" },
  { id: "land_projected", label: "Land-Value Index (Projected)" },
  { id: "land_change", label: "Projected % Change" },
  { id: "economic", label: "Economic Activity" },
  { id: "population", label: "Population Density" },
  { id: "traffic", label: "Traffic Density" },
  { id: "infrastructure", label: "Infrastructure Strain" },
];

const LAYER_ITEMS: { key: keyof LayerVisibility; label: string }[] = [
  { key: "infrastructure", label: "Roads & infra" },
  { key: "buildings", label: "Buildings" },
  { key: "vehicles", label: "Vehicles" },
  { key: "pedestrians", label: "Pedestrians" },
  { key: "trafficDensity", label: "Traffic flow" },
  { key: "wards", label: "6-Ward overlay" },
  { key: "economic", label: "Econ pillars" },
  { key: "cashFlow", label: "Cash-flow arcs" },
];

const fmtCr = (n: number) => `₹${n.toFixed(1)} Cr`;

export type WardPanelProps = {
  economy: CityEconomyBundle;
  stats: SimStats | null;
  year: TimelineYear;
  onYear: (y: TimelineYear) => void;
  preset: PolicyPresetId;
  onPreset: (p: PolicyPresetId) => void;
  selectedWard: WardId | null;
  compareWard: WardId | null;
  onSelectWard: (id: WardId | null, zoom?: boolean) => void;
  onCompareWard: (id: WardId | null) => void;
  heatmapMode: HeatmapMode;
  onHeatmapMode: (m: HeatmapMode) => void;
  layers: LayerVisibility;
  onToggleLayer: (k: keyof LayerVisibility) => void;
  onOverview: () => void;
};

export default function WardPanel({
  economy,
  stats,
  year,
  onYear,
  preset,
  onPreset,
  selectedWard,
  compareWard,
  onSelectWard,
  onCompareWard,
  heatmapMode,
  onHeatmapMode,
  layers,
  onToggleLayer,
  onOverview,
}: WardPanelProps) {
  const active = selectedWard ? economy.wards[selectedWard] : null;
  const activeLive = selectedWard && stats ? stats.byWard[selectedWard] : null;
  const cmp = compareWard ? economy.wards[compareWard] : null;

  return (
    <div className={s.simPanel}>
      <p>
        Six study zones on Indore&apos;s mapped roads linked to the existing
        10-year Malwa-Nagar simulation engine.
      </p>

      <div className={s.ctrlGroup}>
        <span className={s.ctrlLabel}>Policy scenario</span>
        <div className={s.seg}>
          {(
            [
              ["statusQuo", "Status Quo"],
              ["capexOnly", "CapEx Only"],
              ["optimal", "Optimal"],
            ] as [PolicyPresetId, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              aria-pressed={preset === id}
              onClick={() => onPreset(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className={s.ctrlGroup}>
        <span className={s.ctrlLabel}>Projection timeline</span>
        <div className={s.timelineRow}>
          {TIMELINE_YEARS.map((y) => (
            <button
              key={y}
              aria-pressed={year === y}
              onClick={() => onYear(y)}
            >
              {y === 0 ? "Now" : `${y} Yr`}
            </button>
          ))}
        </div>
      </div>

      <div className={s.ctrlGroup}>
        <span className={s.ctrlLabel}>Heatmap / spatial layer</span>
        <select
          className={s.fullSelect}
          aria-label="Heatmap layer"
          value={heatmapMode}
          onChange={(e) => onHeatmapMode(e.target.value as HeatmapMode)}
        >
          {HEATMAP_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        {heatmapMode !== "off" && (
          <div className={s.rampWrap}>
            <span>Low</span>
            <i className={s.rampBar} />
            <span>High</span>
          </div>
        )}
      </div>

      <div className={s.ctrlGroup}>
        <div className={s.rowBetween}>
          <span className={s.ctrlLabel} style={{ margin: 0 }}>
            Six wards
          </span>
          <button className={s.miniBtn} onClick={onOverview}>
            <Globe size={12} /> Overview
          </button>
        </div>
        <div className={s.wardGrid}>
          {INDORE_WARDS.map((w) => {
            const isSel = selectedWard === w.id;
            return (
              <button
                key={w.id}
                className={s.wardChip}
                aria-pressed={isSel}
                onClick={() => onSelectWard(w.id, true)}
              >
                <span className={s.dot} style={{ background: w.color }} />
                <span>
                  <b>{w.id}</b> {w.shortName}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {active ? (
        <div className={s.wardCard}>
          <div className={s.wardCardHead}>
            <span
              className={s.wardBadge}
              style={{ background: WARD_BY_ID[active.id].color }}
            >
              {active.id}
            </span>
            <div>
              <strong>{active.name}</strong>
              <small>
                Year {year} · {active.areaKm2.toFixed(2)} km² study zone
              </small>
            </div>
          </div>
          <p className={s.wardDesc}>{WARD_BY_ID[active.id].description}</p>

          <div className={s.statGrid}>
            <div className={s.statCard}>
              <small>Population</small>
              <strong>{active.population.toLocaleString("en-IN")}</strong>
            </div>
            <div className={s.statCard}>
              <small>Net change / yr</small>
              <strong>
                {active.netPopChangeYear >= 0 ? "+" : ""}
                {active.netPopChangeYear.toLocaleString("en-IN")}
              </strong>
            </div>
            <div className={s.statCard}>
              <small>Pop. density</small>
              <strong>
                {active.densityPerKm2.toLocaleString("en-IN")}/km²
              </strong>
            </div>
            <div className={s.statCard}>
              <small>GDP (allocated)</small>
              <strong>{fmtCr(active.gdpCr)}</strong>
            </div>
            <div className={s.statCard}>
              <small>Cash inflow*</small>
              <strong>{fmtCr(active.municipalInflowCr)}</strong>
            </div>
            <div className={s.statCard}>
              <small>Cash outflow*</small>
              <strong>{fmtCr(active.municipalOutflowCr)}</strong>
            </div>
            <div className={s.statCard}>
              <small>Live vehicles</small>
              <strong>{activeLive ? activeLive.vehicles : "—"}</strong>
            </div>
            <div className={s.statCard}>
              <small>Live pedestrians</small>
              <strong>{activeLive ? activeLive.pedestrians : "—"}</strong>
            </div>
            <div className={s.statCard}>
              <small>Infra health</small>
              <strong>{active.infraHealth.toFixed(1)} / 100</strong>
            </div>
            <div className={s.statCard}>
              <small>Commute proxy</small>
              <strong>{active.commuteMin.toFixed(1)} min</strong>
            </div>
          </div>

          <h2>Land-value projection index†</h2>
          <div className={s.statGrid}>
            <div className={s.statCard}>
              <small>Current (Y0)</small>
              <strong>{active.landValueCurrentIndex.toFixed(1)}</strong>
            </div>
            <div className={s.statCard}>
              <small>Projected (Y{year})</small>
              <strong>{active.landValueProjectedIndex.toFixed(1)}</strong>
            </div>
            <div className={s.statCard} style={{ gridColumn: "span 2" }}>
              <small>Projected change vs Y0</small>
              <strong
                style={{
                  color: active.landValueChangePct >= 0 ? "#186a3b" : "#a12720",
                }}
              >
                {active.landValueChangePct >= 0 ? "+" : ""}
                {active.landValueChangePct.toFixed(1)}% (Base 100 model index)
              </strong>
            </div>
          </div>

          <div className={s.ctrlGroup}>
            <span className={s.ctrlLabel}>Compare with ward</span>
            <select
              className={s.fullSelect}
              value={compareWard ?? ""}
              onChange={(e) =>
                onCompareWard((e.target.value || null) as WardId | null)
              }
            >
              <option value="">None</option>
              {INDORE_WARDS.filter((w) => w.id !== active.id).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.id} · {w.shortName}
                </option>
              ))}
            </select>
          </div>

          {cmp && (
            <table className={s.cmpTable}>
              <thead>
                <tr>
                  <th>Metric (Y{year})</th>
                  <th>{active.id}</th>
                  <th>{cmp.id}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Population</td>
                  <td>{active.population.toLocaleString("en-IN")}</td>
                  <td>{cmp.population.toLocaleString("en-IN")}</td>
                </tr>
                <tr>
                  <td>GDP share</td>
                  <td>{(active.gdpShare * 100).toFixed(0)}%</td>
                  <td>{(cmp.gdpShare * 100).toFixed(0)}%</td>
                </tr>
                <tr>
                  <td>Cash inflow*</td>
                  <td>{fmtCr(active.municipalInflowCr)}</td>
                  <td>{fmtCr(cmp.municipalInflowCr)}</td>
                </tr>
                <tr>
                  <td>Land idx†</td>
                  <td>{active.landValueProjectedIndex.toFixed(1)}</td>
                  <td>{cmp.landValueProjectedIndex.toFixed(1)}</td>
                </tr>
                <tr>
                  <td>Change†</td>
                  <td>+{active.landValueChangePct.toFixed(1)}%</td>
                  <td>+{cmp.landValueChangePct.toFixed(1)}%</td>
                </tr>
              </tbody>
            </table>
          )}

          <p className={s.metaNote}>
            <b>Key bottleneck:</b> {active.bottleneck}
          </p>
        </div>
      ) : (
        <div className={s.statCard}>
          <small>City total (Y{year} · {preset})</small>
          <strong>
            {Math.round(economy.current.pop).toLocaleString("en-IN")} pop ·{" "}
            {fmtCr(economy.current.GDP)}
          </strong>
          <small style={{ marginTop: 4 }}>
            Click any ward chip or floating W1–W6 badge on the map to inspect
            population, cash flows, and land-value projections.
          </small>
        </div>
      )}

      <h2>
        <Layers size={12} style={{ display: "inline", marginRight: 5 }} />
        Map layers
      </h2>
      <div className={s.layerGrid}>
        {LAYER_ITEMS.map(({ key, label }) => (
          <button
            key={key}
            aria-pressed={layers[key]}
            onClick={() => onToggleLayer(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <p className={s.metaNote}>
        * Municipal revenue/CapEx+OpEx allocated from engine totals. † Derived
        index (Base 100) from existing engine outputs — NOT live ₹/sqft market
        prices. Official IMC ward polygons, separate incoming/outgoing counts,
        and private property ledgers are not present in this dataset.
      </p>
    </div>
  );
}
