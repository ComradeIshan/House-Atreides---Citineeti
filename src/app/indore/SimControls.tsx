"use client";
import { Pause, Play, RotateCcw, TrafficCone, Users, Video } from "lucide-react";
import type {
  DensityPreset,
  SimSpeed,
  SimStats,
  VehicleKind,
} from "@/lib/indore/sim";
import type { VehicleVisibility } from "@/lib/indore/scene";
import s from "./indore.module.css";

const VEHICLE_LABELS: { key: VehicleKind; label: string; swatch: string }[] = [
  { key: "car", label: "Cars", swatch: "#5c646b" },
  { key: "two_wheeler", label: "Bikes / Scooters", swatch: "#26292e" },
  { key: "auto", label: "Autos", swatch: "#2c6e49" },
  { key: "bus", label: "City Buses", swatch: "#235963" },
  { key: "delivery", label: "Delivery", swatch: "#8a6d43" },
  { key: "truck", label: "Trucks", swatch: "#9e5d38" },
];

export type SimControlsProps = {
  running: boolean;
  onToggleRun: () => void;
  onReset: () => void;
  speed: SimSpeed;
  onSpeed: (v: SimSpeed) => void;
  density: DensityPreset;
  onDensity: (v: DensityPreset) => void;
  pedDensity: DensityPreset;
  onPedDensity: (v: DensityPreset) => void;
  pedestrians: boolean;
  onTogglePedestrians: () => void;
  signals: boolean;
  onToggleSignals: () => void;
  cinematic: boolean;
  onToggleCinematic: () => void;
  visibility: VehicleVisibility;
  onToggleVehicle: (k: VehicleKind) => void;
  stats: SimStats | null;
  fallback?: boolean;
};

function congestionClass(level?: SimStats["congestionLevel"]) {
  if (level === "Congested") return s.badgeRed;
  if (level === "Heavy") return s.badgeAmber;
  if (level === "Moderate") return s.badgeYellow;
  return s.badgeGreen;
}

export default function SimControls({
  running,
  onToggleRun,
  onReset,
  speed,
  onSpeed,
  density,
  onDensity,
  pedDensity,
  onPedDensity,
  pedestrians,
  onTogglePedestrians,
  signals,
  onToggleSignals,
  cinematic,
  onToggleCinematic,
  visibility,
  onToggleVehicle,
  stats,
  fallback,
}: SimControlsProps) {
  return (
    <div className={s.simPanel}>
      <p>
        Deterministic local micro-simulation on Indore&apos;s mapped OSM roads
        using Indian left-hand traffic. Not live traffic feeds or verified
        signal installations.
      </p>

      <div className={s.actions}>
        <button className={s.primary} onClick={onToggleRun}>
          {running ? <Pause size={15} /> : <Play size={15} />}
          {running ? "Pause" : "Play"}
        </button>
        <button onClick={onReset} title="Reset simulation">
          <RotateCcw size={15} /> Reset
        </button>
      </div>

      <div className={s.ctrlGroup}>
        <span className={s.ctrlLabel}>Simulation speed</span>
        <div className={s.seg}>
          {([1, 2, 5] as SimSpeed[]).map((v) => (
            <button
              key={v}
              aria-pressed={speed === v}
              onClick={() => onSpeed(v)}
            >
              {v}×
            </button>
          ))}
        </div>
      </div>

      <div className={s.ctrlGroup}>
        <span className={s.ctrlLabel}>Vehicle density</span>
        <div className={s.seg}>
          {(["low", "medium", "high"] as DensityPreset[]).map((d) => (
            <button
              key={d}
              aria-pressed={density === d}
              onClick={() => onDensity(d)}
            >
              {d[0].toUpperCase() + d.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className={s.ctrlGroup}>
        <span className={s.ctrlLabel}>Pedestrian density</span>
        <div className={s.seg}>
          {(["low", "medium", "high"] as DensityPreset[]).map((d) => (
            <button
              key={d}
              aria-pressed={pedDensity === d}
              onClick={() => onPedDensity(d)}
            >
              {d[0].toUpperCase() + d.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className={s.toggleRow}>
        <button aria-pressed={pedestrians} onClick={onTogglePedestrians}>
          <Users size={14} /> Pedestrians
        </button>
        <button aria-pressed={signals} onClick={onToggleSignals}>
          <TrafficCone size={14} /> Signals
        </button>
        <button
          disabled={fallback}
          aria-pressed={cinematic}
          onClick={onToggleCinematic}
        >
          <Video size={14} /> Tour
        </button>
      </div>

      <h2>Live statistics</h2>
      <div className={s.statGrid}>
        <div className={s.statCard}>
          <small>Active vehicles</small>
          <strong>{stats ? stats.activeVehicles : "—"}</strong>
        </div>
        <div className={s.statCard}>
          <small>Pedestrians</small>
          <strong>{stats ? stats.activePedestrians : "—"}</strong>
        </div>
        <div className={s.statCard}>
          <small>Avg speed</small>
          <strong>{stats ? `${stats.avgSpeedKmh.toFixed(1)} km/h` : "—"}</strong>
        </div>
        <div className={s.statCard}>
          <small>Waiting at signals</small>
          <strong>{stats ? stats.waitingAtSignals : "—"}</strong>
        </div>
        <div className={s.statCard}>
          <small>Est. density</small>
          <strong>
            {stats ? `${stats.trafficDensity.toFixed(1)} veh/km` : "—"}
          </strong>
        </div>
        <div className={s.statCard}>
          <small>Congestion</small>
          <span className={congestionClass(stats?.congestionLevel)}>
            {stats ? `${stats.congestionLevel} · ${stats.congestionPct}%` : "—"}
          </span>
        </div>
      </div>

      <h2>Vehicle visibility</h2>
      <div className={s.vehicleList}>
        {VEHICLE_LABELS.map(({ key, label, swatch }) => {
          const count = stats?.byKind[key] ?? 0;
          const active = visibility[key];
          return (
            <button
              key={key}
              className={s.vehRow}
              aria-pressed={active}
              onClick={() => onToggleVehicle(key)}
            >
              <span
                className={s.dot}
                style={{ background: active ? swatch : "#cbd2ce" }}
              />
              <span>{label}</span>
              <b>{count}</b>
            </button>
          );
        })}
      </div>

      <p className={s.metaNote}>
        Simulated signals: {stats?.activeSignals ?? 0} major junctions · Active
        corridor network: {stats ? `${stats.simulatingOnKm.toFixed(1)} km` : "—"}
      </p>
    </div>
  );
}
