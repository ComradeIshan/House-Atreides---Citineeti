"use client";
import { memo, useSyncExternalStore, useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { ENABLED_THEMES, THEME_META } from "@/components/world/themes";
import type { WardId } from "@/lib/engine/types";
import type { City } from "@/lib/indore/geo";
import { network, type Graph } from "@/lib/indore/network";
import { ConstructionManager } from "@/lib/indore/constructionManager";
import { integrateIntoNetwork } from "@/lib/indore/trafficIntegration";
import type { Suggestion } from "@/lib/indore/constructionTypes";
import MetricCard from "@/components/MetricCard";
import InfrastructureConstructionPanel from "./InfrastructureConstructionPanel";
import { terminals } from "@/lib/indore/scenario";
import { assign, type Result } from "@/lib/indore/traffic";
import { createMap } from "@/lib/indore/map";
import {
  DEFAULT_LAYERS,
  DEFAULT_VEHICLE_VISIBILITY,
  type LayerVisibility,
  type MapVisualMode,
  type VehicleVisibility,
} from "@/lib/indore/scene";
import type {
  DensityPreset,
  SimSpeed,
  SimStats,
  VehicleKind,
} from "@/lib/indore/sim";
import {
  computeCityEconomy,
  type HeatmapMode,
  type PolicyPresetId,
  type TimelineYear,
} from "@/lib/indore/wards";
import SimControls from "./SimControls";
import WardPanel from "./WardPanel";
import InfrastructurePanel from "./InfrastructurePanel";
import type { InfrastructureType } from "@/lib/indore/infrastructure";
import s from "./indore.module.css";

export default function Workspace() {
  const [city, setCity] = useState<City>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/indore", { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(setCity)
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, []);
  return (
    <main className={s.root}>
      <div className={s.bar}>
        <Link href="/" className={s.brandLink}>
          <strong>CitiNeeti</strong>
        </Link>
        <span className={s.barSubtitle}>Indore / Six-Ward Digital Twin</span>
        <nav className={s.mapSwitcher} aria-label="Switch city map">
          {ENABLED_THEMES.map((id) => {
            const meta = THEME_META[id];
            return (
              <Link
                key={id}
                href={`/world?theme=${id}`}
                className={s.mapChip}
                title={meta.subtitle}
              >
                {meta.name}
              </Link>
            );
          })}
          <span className={s.mapDivider} aria-hidden="true" />
          <span
            className={`${s.mapChip} ${s.mapChipActive}`}
            aria-current="page"
            title="Realistic Indore · 6-Ward OSM Digital Twin"
          >
            Indore
          </span>
        </nav>
      </div>
      {city ? (
        <Study city={city} />
      ) : (
        <p role="status">
          {error
            ? "Unable to load the Indore extract. Reload to retry."
            : "Loading Indore street network and footprints…"}
        </p>
      )}
    </main>
  );
}

function Study({ city }: { city: City }) {
  const g = useMemo(() => network(city.ways), [city]);
  const ids = useMemo(() => terminals(g), [g]);
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<ReturnType<typeof createMap> | null>(null);

  const [ready, setReady] = useState(false);
  const manager = useMemo(() => new ConstructionManager(g, city), [g, city]);
  const plan = useSyncExternalStore(manager.subscribe, manager.getState, manager.getState);
  const points = useMemo(() => [plan.startPoint, plan.endPoint].filter((id): id is number => id !== null), [plan.startPoint, plan.endPoint]);
  const picking = plan.phase === "selecting_start" || plan.phase === "selecting_end";
  const [layer, setLayer] = useState("Streets");
  const focusPreview = useCallback(() => {
    const item = manager.getState().preview;
    if (item) {
      setCinematic(false);
      map.current?.focusStructure(item.geometry.bounds);
    }
  }, [manager]);
  const focusSuggestion = useCallback((sug: Suggestion) => {
    setCinematic(false);
    map.current?.focusSuggestion(sug);
  }, []);
  const showWorks = useCallback(() => setLayer("Streets"), []);
  const [labels, setLabels] = useState(true);

  const [panelTab, setPanelTab] = useState<"wards" | "sim" | "bridge" | "infra">("wards");
  const [visualMode, setVisualMode] = useState<MapVisualMode>("simulation");
  const [layers, setLayers] = useState<LayerVisibility>({ ...DEFAULT_LAYERS });
  const [heatmapMode, setHeatmapMode] = useState<HeatmapMode>("off");
  const [selectedWard, setSelectedWard] = useState<WardId | null>(null);
  const [compareWard, setCompareWard] = useState<WardId | null>(null);
  const [year, setYear] = useState<TimelineYear>(5);
  const [preset, setPreset] = useState<PolicyPresetId>("optimal");

  const [running, setRunning] = useState(true);
  const [simSpeed, setSimSpeed] = useState<SimSpeed>(1);
  const [density, setDensity] = useState<DensityPreset>("medium");
  const [pedDensity, setPedDensity] = useState<DensityPreset>("medium");
  const [pedestrians, setPedestrians] = useState(true);
  const [signals, setSignals] = useState(true);
  const [cinematic, setCinematic] = useState(false);
  const [visibility, setVisibility] = useState<VehicleVisibility>({
    ...DEFAULT_VEHICLE_VISIBILITY,
  });
  const [stats, setStats] = useState<SimStats | null>(null);

  const [infraType, setInfraType] = useState<InfrastructureType | null>(null);

  const [settings, setSettings] = useState({
    capacity: 900,
    speed: 50,
    demand: 12000,
  });

  const economy = useMemo(
    () => computeCityEconomy(year, preset),
    [year, preset],
  );

  const { demand } = settings;
  const base = useMemo(() => assign(g, ids, demand), [g, ids, demand]);
  const alt = useMemo(
    () => plan.built.some(p => !["pipeline", "drainage", "footbridge"].includes(p.type))
      ? integrateIntoNetwork(g, plan.built, settings) : null,
    [g, plan.built, settings],
  );
  const result = useMemo(
    () => (alt ? assign(alt, ids, demand) : null),
    [alt, ids, demand],
  );

  useEffect(() => {
    if (panelTab !== "bridge" && plan.mode) manager.cancelConstruction();
  }, [panelTab, plan.mode, manager]);

  useEffect(() => {
    const m = createMap(
      host.current!,
      city,
      g,
      (id) => manager.onMapClick(id),
      setStats,
      () => setCinematic(false),
      (wardId) => {
        setSelectedWard(wardId);
        setPanelTab("wards");
      },
    );
    map.current = m;
    setReady(true);
    return () => {
      manager.dispose();
      m.dispose();
      map.current = null;
    };
  }, [city, g, manager]);

  useEffect(
    () =>
      map.current?.update({
        construction: plan,
        network: layer === 'Baseline' || !plan.built.length ? undefined : alt ?? g,
        points,
        picking,
        labels,
        visualMode,
        layers,
        visibility,
        heatmapMode,
        selectedWard,
        economy,
        cinematic,
        infraType,
        traffic:
          layer === "Streets"
            ? undefined
            : layer === "Proposal" && result
              ? result
              : base,
      }),
    [
      plan,
      alt,
      points,
      picking,
      labels,
      layer,
      base,
      result,
      visualMode,
      layers,
      visibility,
      heatmapMode,
      selectedWard,
      economy,
      cinematic,
      infraType,
    ],
  );

  useEffect(() => {
    map.current?.applySimControls({
      running,
      speed: simSpeed,
      density,
      pedestrianDensity: pedDensity,
      signalsEnabled: signals,
      pedestriansEnabled: pedestrians,
    });
  }, [running, simSpeed, density, pedDensity, signals, pedestrians]);

  const toggleVehicle = useCallback((k: VehicleKind) => {
    setVisibility((prev) => ({ ...prev, [k]: !prev[k] }));
  }, []);
  const toggleLayer = useCallback((k: keyof LayerVisibility) => {
    setLayers((prev) => ({ ...prev, [k]: !prev[k] }));
  }, []);
  const handleSelectWard = useCallback((id: WardId | null, zoom = false) => {
    setSelectedWard(id);
    if (id && zoom) {
      setCinematic(false);
      map.current?.focusWard(id);
    }
  }, []);
  const handleResetSim = useCallback(() => {
    map.current?.resetSim();
  }, []);

  const fallback = map.current?.fallback;
  return (
    <div className={s.grid}>
      <section className={s.map} aria-label="Indore map">
        <div className={s.host} ref={host} />
        <div className={s.tools}>
          <select
            aria-label="Find a landmark"
            value=""
            onChange={(e) => {
              setCinematic(false);
              map.current?.view(e.target.value);
            }}
          >
            <option value="" disabled>
              Find a landmark
            </option>
            {ready &&
              map.current?.places.map((n) => <option key={n}>{n}</option>)}
          </select>
          {(["Plan", "3D", "Street", "Reset"] as const).map((n) => (
            <button
              key={n}
              disabled={fallback && (n === "3D" || n === "Street")}
              onClick={() => {
                setCinematic(false);
                map.current?.view(n);
              }}
            >
              {n}
            </button>
          ))}
          <button
            disabled={fallback}
            aria-pressed={cinematic}
            onClick={() => setCinematic(!cinematic)}
          >
            Tour
          </button>
          <button aria-pressed={labels} onClick={() => setLabels(!labels)}>
            Labels
          </button>
        </div>
        <div className={s.legend}>
          <div>
            <span className={s.legendGroupLabel}>View</span>
            {(
              [
                ["city", "3D City"],
                ["density", "Density"],
                ["simulation", "Simulation"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                aria-pressed={visualMode === id}
                onClick={() => {
                  setVisualMode(id);
                  if (id !== "city") setLayer("Streets");
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div>
            <span className={s.legendGroupLabel}>Bridge</span>
            {["Streets", "Baseline", "Proposal"].map((n) => (
              <button
                key={n}
                disabled={n === "Proposal" && !alt}
                aria-pressed={layer === n}
                onClick={() => {
                  setLayer(n);
                  if (n !== "Streets") setVisualMode("city");
                }}
              >
                {n}
              </button>
            ))}
          </div>
          {heatmapMode !== "off" ? (
            <div>
              Heatmap <b style={{ color: "#29a860" }}>● Low</b>{" "}
              <b style={{ color: "#c99b00" }}>● Moderate</b>{" "}
              <b style={{ color: "#d65d1e" }}>● High</b>{" "}
              <b style={{ color: "#c43e32" }}>● Peak</b>
            </div>
          ) : visualMode !== "city" && layer === "Streets" ? (
            <div>
              Simulated traffic <b style={{ color: "#1fa855" }}>● Smooth</b>{" "}
              <b style={{ color: "#b37c00" }}>● Moderate</b>{" "}
              <b style={{ color: "#c43e32" }}>● Congested</b>
            </div>
          ) : null}
          {layer !== "Streets" && (
            <div>
              Peak directional V/C{" "}
              <b style={{ color: "#168474" }}>● &lt;0.70</b>{" "}
              <b style={{ color: "#ad7000" }}>● 0.70–0.99</b>{" "}
              <b style={{ color: "#c43e32" }}>● ≥1</b>
            </div>
          )}
          <div>
            Height <b style={{ color: "#267778" }}>■ Recorded</b>{" "}
            <b style={{ color: "#a06a29" }}>■ Floors</b> □ Default 6 m
          </div>
        </div>
        <div className={s.credit}>
          <a href="https://www.openstreetmap.org/copyright">
            © OpenStreetMap contributors · ODbL
          </a>{" "}
          · {city.timestamp.slice(0, 10)}
        </div>
        {picking && (
          <div className={s.prompt}>
            <MapPin size={16} />
            Select point {points.length ? "B" : "A"} on a road
          </div>
        )}
      </section>
      <aside className={s.panel}>
        <small>INDORE · SIX-WARD DIGITAL TWIN</small>
        <h1>
          {panelTab === "wards"
            ? "Six wards"
            : panelTab === "sim"
              ? "Traffic simulation"
              : panelTab === "infra"
                ? "Infrastructure"
                : "Construction study"}
        </h1>
        <div
          className={s.tabs}
          role="tablist"
          aria-label="Indore workspace mode"
          style={{ gridTemplateColumns: "repeat(4, 1fr)" }}
        >
          <button
            role="tab"
            aria-selected={panelTab === "wards"}
            aria-pressed={panelTab === "wards"}
            onClick={() => setPanelTab("wards")}
          >
            Wards
          </button>
          <button
            role="tab"
            aria-selected={panelTab === "sim"}
            aria-pressed={panelTab === "sim"}
            onClick={() => setPanelTab("sim")}
          >
            Traffic
          </button>
          <button
            role="tab"
            aria-selected={panelTab === "bridge"}
            aria-pressed={panelTab === "bridge"}
            onClick={() => setPanelTab("bridge")}
          >
            Build
          </button>
          <button
            role="tab"
            aria-selected={panelTab === "infra"}
            aria-pressed={panelTab === "infra"}
            onClick={() => setPanelTab("infra")}
          >
            Infra
          </button>
        </div>

        {panelTab === "wards" ? (
          <WardPanel
            economy={economy}
            stats={stats}
            year={year}
            onYear={setYear}
            preset={preset}
            onPreset={setPreset}
            selectedWard={selectedWard}
            compareWard={compareWard}
            onSelectWard={handleSelectWard}
            onCompareWard={setCompareWard}
            heatmapMode={heatmapMode}
            onHeatmapMode={setHeatmapMode}
            layers={layers}
            onToggleLayer={toggleLayer}
            onOverview={() => {
              setSelectedWard(null);
              setCompareWard(null);
              setCinematic(false);
              map.current?.view("Reset");
            }}
          />
        ) : panelTab === "sim" ? (
          <SimControls
            running={running}
            onToggleRun={() => setRunning((r) => !r)}
            onReset={handleResetSim}
            speed={simSpeed}
            onSpeed={setSimSpeed}
            density={density}
            onDensity={setDensity}
            pedDensity={pedDensity}
            onPedDensity={setPedDensity}
            pedestrians={pedestrians}
            onTogglePedestrians={() => setPedestrians((p) => !p)}
            signals={signals}
            onToggleSignals={() => setSignals((v) => !v)}
            cinematic={cinematic}
            onToggleCinematic={() => setCinematic((c) => !c)}
            visibility={visibility}
            onToggleVehicle={toggleVehicle}
            stats={stats}
            fallback={fallback}
          />
        ) : panelTab === "infra" ? (
          <InfrastructurePanel selected={infraType} onSelect={setInfraType} />
        ) : (
          <>
            <p>
              Illustrative traffic only. No measured demand, engineering
              assessment or clearances.
            </p>
            <InfrastructureConstructionPanel
              manager={manager}
              plan={plan}
              traffic={base}
              onFocus={focusPreview}
              onFocusSuggestion={focusSuggestion}
              onShow={showWorks}
            />
            <details className={s.collapsibleSection}>
              <summary>Traffic assumptions</summary>
              <div className={s.collapsibleBody}>
                <form
                  key={JSON.stringify(settings)}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    setSettings({
                      capacity: Number(f.get("capacity")),
                      speed: Number(f.get("speed")),
                      demand: Number(f.get("demand")),
                    });
                  }}
                >
                  {(
                    [
                      ["demand", "Total trips/h", 100000],
                      ["speed", "Speed (km/h)", 150],
                      ["capacity", "Trips/h per lane", 5000],
                    ] as const
                  ).map(([k, label, max]) => (
                    <label key={k}>
                      {label}
                      <input
                        name={k}
                        type="number"
                        required
                        min={1}
                        max={max}
                        defaultValue={settings[k]}
                      />
                    </label>
                  ))}
                  <button>Apply assumptions</button>
                </form>
              </div>
            </details>
            <Comparison g={g} alt={alt} base={base} result={result} />
            {result && alt && (
              <div className={s.metricStack}>
                {plan.built.map((item, i) => {
                  if (item.type !== "bridge") return null;
                  const trips = alt.edges.reduce(
                    (n, e, j) =>
                      e.way.id === item.id && e.segment === 0
                        ? n + result.flow[j]
                        : n,
                    0,
                  );
                  return (
                    <MetricCard
                      key={item.id}
                      label={`Bridge ${i + 1} flow`}
                      value={Math.round(trips).toLocaleString("en-IN")}
                      unit="trips/h"
                      color="#5842bd"
                      subtitle={`${((100 * trips) / demand).toFixed(1)}% of total demand`}
                    />
                  );
                })}
              </div>
            )}
          </>
        )}
        <details>
          <summary>Data &amp; assumptions</summary>
          <p>
            {city.generator} · {city.timestamp}. Bounds west, south, east, north{" "}
            {city.bounds.join(", ")}.
          </p>
          <p>
            Six study zones (W1–W6) align to real mapped roads and rivers and
            connect to the existing 10-year Malwa-Nagar simulation engine.
            They are illustrative planning zones, not official IMC ward
            polygons.
          </p>
          <p>
            Land-value indices (Base 100) are derived from engine trajectories
            (GDP, infrastructure health, commute time, sentiment, flood exposure)
            — not verified ₹/sqft market prices. Live vehicles, pedestrians, and
            signals are deterministic local simulations.
          </p>
        </details>
        <p>
          {fallback ? "2D fallback · " : ""}Drag to pan · Scroll to zoom{" "}
          {fallback ? "" : "· Right-drag to rotate"}
        </p>
      </aside>
    </div>
  );
}

const Comparison = memo(function Comparison({
  g,
  alt,
  base,
  result,
}: {
  g: Graph;
  alt: Graph | null;
  base: Result;
  result: Result | null;
}) {
  const name = useCallback(
    (graph: Graph, i: number) => graph.edges[i].way.t.name || graph.edges[i].way.id,
    [],
  );
  const changes = useMemo(() => {
    if (!result) return [];
    let up = 0,
      down = 0;
    const delta = (i: number) => result.flow[i] - base.flow[i];
    g.edges.forEach((_, i) => {
      if (delta(i) > delta(up)) up = i;
      if (delta(i) < delta(down)) down = i;
    });
    return [up, down]
      .filter((i, j) => (j ? delta(i) < -0.01 : delta(i) > 0.01))
      .map((i) => ({ i, d: delta(i) }));
  }, [g, result, base]);

  const timeDelta = result ? result.minutes - base.minutes : 0;
  const overDelta = result ? result.over - base.over : 0;
  const vcBase = base.vc[base.peak];
  const vcProp = result ? result.vc[result.peak] : null;
  const vcDelta = vcProp !== null ? vcProp - vcBase : 0;

  return (
    <div className={s.panelSection}>
      <div className={s.sectionTitle}>
        <h2>Network performance</h2>
      </div>
      <div className={s.metricGrid}>
        <MetricCard
          label="Mean time"
          value={(result ? result.minutes : base.minutes).toFixed(2)}
          unit="min"
          color="#168474"
          trend={
            !result
              ? undefined
              : timeDelta < -0.01
                ? "down"
                : timeDelta > 0.01
                  ? "up"
                  : "neutral"
          }
          subtitle={
            result
              ? `Base ${base.minutes.toFixed(2)} min (${timeDelta >= 0 ? "+" : ""}${timeDelta.toFixed(2)})`
              : "Baseline scenario"
          }
        />
        <MetricCard
          label="Overload"
          value={(result ? result.over : base.over).toFixed(2)}
          unit="km"
          color="#d97b0d"
          trend={
            !result
              ? undefined
              : overDelta < -0.01
                ? "down"
                : overDelta > 0.01
                  ? "up"
                  : "neutral"
          }
          subtitle={
            result
              ? `Base ${base.over.toFixed(2)} km (${overDelta >= 0 ? "+" : ""}${overDelta.toFixed(2)})`
              : "V/C ≥ 1.0 links"
          }
        />
      </div>
      <div className={s.metricStack}>
        <MetricCard
          label="Peak V/C"
          value={(vcProp !== null ? vcProp : vcBase).toFixed(2)}
          color={
            (vcProp !== null ? vcProp : vcBase) >= 1
              ? "#c43e32"
              : (vcProp !== null ? vcProp : vcBase) >= 0.7
                ? "#d97b0d"
                : "#168474"
          }
          trend={
            !result
              ? undefined
              : vcDelta < -0.01
                ? "down"
                : vcDelta > 0.01
                  ? "up"
                  : "neutral"
          }
          collapsible
          defaultExpanded={Boolean(result)}
          details={[
            { label: "Baseline peak link", value: name(g, base.peak) },
            ...(result && alt
              ? [{ label: "Proposal peak link", value: name(alt, result.peak) }]
              : []),
          ]}
        />
      </div>

      <details className={s.collapsibleSection} open={Boolean(result)}>
        <summary>Detailed comparison</summary>
        <div className={s.collapsibleBody}>
          <table>
            <thead>
              <tr>
                <th>Simulated</th>
                <th>Baseline</th>
                <th>Proposal</th>
              </tr>
            </thead>
            <tbody>
              {(["Mean time (min)", "Overload (km)", "Peak V/C"] as const).map(
                (n, i) => {
                  const val = (r: Result) =>
                    [r.minutes, r.over, r.vc[r.peak]][i].toFixed(2);
                  return (
                    <tr key={n}>
                      <td>{n}</td>
                      <td>{val(base)}</td>
                      <td>{result ? val(result) : "—"}</td>
                    </tr>
                  );
                },
              )}
            </tbody>
          </table>
          <h2>Highest V/C</h2>
          <p>
            Baseline · {name(g, base.peak)}
            {result && alt && (
              <>
                <br />
                Proposal · {name(alt, result.peak)}
              </>
            )}
          </p>
          {result && (
            <>
              <h2>Largest link changes</h2>
              {changes.length ? (
                <div className={s.deltaList}>
                  {changes.map(({ i, d }) => (
                    <div key={i} className={s.deltaItem}>
                      <b style={{ color: d > 0 ? "#b64427" : "#147765" }}>
                        {d > 0 ? "+" : ""}
                        {Math.round(d)} trips/h
                      </b>{" "}
                      · {name(g, i)}
                      <br />
                      V/C {base.vc[i].toFixed(2)} → {result.vc[i].toFixed(2)}
                    </div>
                  ))}
                </div>
              ) : (
                <p>No redistribution on existing roads.</p>
              )}
            </>
          )}
        </div>
      </details>
    </div>
  );
});
