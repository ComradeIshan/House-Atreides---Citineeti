"use client";
import { useState, useEffect, useMemo, useRef } from "react";
import { ArrowLeft, MapPin, RotateCcw, Waypoints } from "lucide-react";
import type { City } from "@/lib/indore/geo";
import { network, type Graph } from "@/lib/indore/network";
import { scenario, terminals } from "@/lib/indore/scenario";
import { assign, type Result } from "@/lib/indore/traffic";
import { createMap } from "@/lib/indore/map";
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
        <a href="/world">
          <ArrowLeft size={16} /> Malwa-Nagar
        </a>
        <strong>CitiNeeti</strong>
        <span>Indore / Transport planning</span>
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
  const host = useRef<HTMLDivElement>(null),
    map = useRef<ReturnType<typeof createMap> | null>(null);
  const [ready, setReady] = useState(false),
    [points, setPoints] = useState<number[]>([]),
    [picking, setPicking] = useState(false);
  const [warning, setWarning] = useState(""),
    [layer, setLayer] = useState("Baseline"),
    [labels, setLabels] = useState(true);
  const [settings, setSettings] = useState({
    lanes: 1,
    capacity: 900,
    speed: 50,
    demand: 12000,
  });
  const { demand } = settings;
  const base = useMemo(() => assign(g, ids, demand), [g, ids, demand]);
  const alt = useMemo(
    () =>
      points.length === 2 ? scenario(g, points[0], points[1], settings) : null,
    [g, points, settings],
  );
  const result = useMemo(
    () => (alt ? assign(alt, ids, demand) : null),
    [alt, ids, demand],
  );
  const pick = useRef<(id: number) => void>(() => {});
  useEffect(() => {
    pick.current = (id) => {
      if (id < 0 || points.includes(id)) {
        setWarning(
          "Choose a distinct road vertex within 100 m on the connected network.",
        );
        return;
      }
      setWarning("");
      setPoints([...points, id]);
      if (points.length === 1) {
        setPicking(false);
        setLayer("Proposal");
      }
    };
  }, [points]);
  useEffect(() => {
    const m = createMap(host.current!, city, g, (id) => pick.current(id));
    map.current = m;
    setReady(true);
    return () => {
      m.dispose();
      map.current = null;
    };
  }, [city, g]);
  useEffect(
    () =>
      map.current?.update({
        points,
        picking,
        labels,
        traffic:
          layer === "Streets"
            ? undefined
            : layer === "Proposal" && result
              ? result
              : base,
      }),
    [points, picking, labels, layer, base, result],
  );
  const fallback = map.current?.fallback;
  const bridge = result
    ? result.flow[g.edges.length] + result.flow[g.edges.length + 1]
    : 0;
  function reset(start: boolean) {
    setPicking(start);
    setPoints([]);
    setWarning("");
    setLayer("Baseline");
  }
  return (
    <div className={s.grid}>
      <section className={s.map} aria-label="Indore map">
        <div className={s.host} ref={host} />
        <div className={s.tools}>
          <select
            aria-label="Find a landmark"
            value=""
            onChange={(e) => map.current?.view(e.target.value)}
          >
            <option value="" disabled>
              Find a landmark
            </option>
            {ready &&
              map.current?.places.map((n) => <option key={n}>{n}</option>)}
          </select>
          {["Plan", "3D", "Reset"].map((n) => (
            <button
              key={n}
              disabled={fallback && n === "3D"}
              onClick={() => map.current?.view(n)}
            >
              {n}
            </button>
          ))}
          <button aria-pressed={labels} onClick={() => setLabels(!labels)}>
            Labels
          </button>
        </div>
        <div className={s.legend}>
          <div>
            {["Streets", "Baseline", "Proposal"].map((n) => (
              <button
                key={n}
                disabled={n === "Proposal" && !alt}
                aria-pressed={layer === n}
                onClick={() => setLayer(n)}
              >
                {n}
              </button>
            ))}
          </div>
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
        <small>INDORE · CENTRAL EXTRACT</small>
        <h1>Bridge study</h1>
        <p>
          Illustrative traffic only. No measured demand, engineering assessment
          or clearances.
        </p>
        <div className={s.actions}>
          <button
            className={s.primary}
            disabled={picking}
            onClick={() => reset(true)}
          >
            <Waypoints size={16} />
            {picking
              ? "Selecting " + (points.length ? "B" : "A")
              : alt
                ? "Redraw bridge"
                : "Draw bridge"}
          </button>
          {(picking || alt) && (
            <button onClick={() => reset(false)}>
              <RotateCcw size={15} />
              Clear
            </button>
          )}
        </div>
        {warning && <p role="alert">{warning}</p>}
        {alt && (
          <strong style={{ color: "#5842bd" }}>
            A → B · {alt.edges.at(-1)!.length.toFixed(1)} m straight span
          </strong>
        )}
        <form
          key={JSON.stringify(settings)}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            setSettings({
              lanes: Number(f.get("lanes")),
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
              ["lanes", "Lanes each way", 10],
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
        <Comparison g={g} alt={alt} base={base} result={result} />
        {result && (
          <p>
            Bridge use in both directions totals{" "}
            <b>{Math.round(bridge)} trips/h</b> (
            {((100 * bridge) / demand).toFixed(1)}% of demand). Other routes
            carry {Math.round(demand - bridge)} trips/h.
          </p>
        )}
        <details>
          <summary>Data &amp; assumptions</summary>
          <p>
            {city.generator} · {city.timestamp}. Bounds west, south, east, north{" "}
            {city.bounds.join(", ")}. Bhawarkuwa Road is mapped. Vijay Nagar and
            IT Park coverage is unconfirmed.
          </p>
          <p>
            One recorded height. Floor counts use 3 m per storey. Unspecified
            buildings use a display height of 6 m. Rail includes planned lines.
          </p>
          <p>
            {demand.toLocaleString("en-IN")} trips/h shared equally between{" "}
            {ids.length} fixed road vertices in both directions. Six incremental
            batches use BPR delays. Missing speeds use 15–40 km/h and missing
            lanes use 1–4. Existing capacity assumes 900 trips/h per lane. No
            signal timing or turn delays.
          </p>
          <p>
            V/C divides assigned volume by hourly capacity. Overloaded distances
            count directions separately. The purple alignment marks the proposal
            in every view.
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

function Comparison({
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
  const name = (graph: Graph, i: number) =>
    graph.edges[i].way.t.name || graph.edges[i].way.id;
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
  return (
    <>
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
            changes.map(({ i, d }) => (
              <p key={i}>
                <b style={{ color: d > 0 ? "#b64427" : "#147765" }}>
                  {d > 0 ? "+" : ""}
                  {Math.round(d)} trips/h
                </b>{" "}
                · {name(g, i)}
                <br />
                V/C {base.vc[i].toFixed(2)} → {result.vc[i].toFixed(2)}
              </p>
            ))
          ) : (
            <p>No redistribution on existing roads.</p>
          )}
        </>
      )}
    </>
  );
}
