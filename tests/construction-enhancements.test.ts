import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MeshStandardMaterial } from "three";
import {
  DEMO_DENSITY_REDUCTION,
  DEMO_DENSITY_WARD,
  DEMO_WARD_POLYGON,
  ROAD_SETBACK_METERS,
  ingest,
  project,
  type Point,
} from "../src/lib/indore/geo";
import { network } from "../src/lib/indore/network";
import { assign } from "../src/lib/indore/traffic";
import { terminals } from "../src/lib/indore/scenario";
import {
  SuggestionEngine,
  analyzeCongestion,
  findGaps,
  highlightSuggestion,
  disposeSuggestionHighlights,
  rankSuggestions,
} from "../src/lib/indore/suggestionEngine";
import { ConstructionManager } from "../src/lib/indore/constructionManager";
import {
  integrateIntoNetwork,
  updateVehicleElevation,
} from "../src/lib/indore/trafficIntegration";
import { IndoreSimulation } from "../src/lib/indore/sim";
import Panel from "../src/app/indore/InfrastructureConstructionPanel";
import MetricCard from "../src/components/MetricCard";

function inPoly(x: number, z: number, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[i];
    const [c, d] = poly[j];
    if (b > z !== d > z && x < a + ((c - a) * (z - b)) / (d - b || 1e-6)) {
      inside = !inside;
    }
  }
  return inside;
}

describe("Wave 0–6 Interactive Infrastructure Construction Enhancements", () => {
  const raw = JSON.parse(readFileSync("data/indore/raw/indore.geojson", "utf8"));

  it("reduces building density by 25–30% in W5 while preserving named landmarks and water", () => {
    expect(DEMO_DENSITY_WARD).toBe("W5");
    expect(DEMO_DENSITY_REDUCTION).toBeGreaterThanOrEqual(0.25);
    expect(DEMO_DENSITY_REDUCTION).toBeLessThanOrEqual(0.3);
    expect(ROAD_SETBACK_METERS).toBeGreaterThanOrEqual(8);
    expect(ROAD_SETBACK_METERS).toBeLessThanOrEqual(12);

    // Count raw W5 unnamed buildings inside the same map bounds.
    let rawW5Unnamed = 0;
    let rawNamed = 0;
    let rawWater = 0;
    for (const f of raw.features) {
      if (f.geometry.type === "LineString") continue;
      const polys =
        f.geometry.type === "Polygon"
          ? [f.geometry.coordinates]
          : f.geometry.coordinates;
      for (const poly of polys) {
        const ring = poly[0].map(project);
        let cx = 0,
          cz = 0;
        for (const [x, z] of ring) {
          cx += x;
          cz += z;
        }
        cx /= ring.length;
        cz /= ring.length;
        if (Math.abs(cx) > 1550 || Math.abs(cz) > 1350) continue;
        if (f.properties.building) {
          if (f.properties.name) rawNamed++;
          else if (inPoly(cx, cz, DEMO_WARD_POLYGON)) rawW5Unnamed++;
        } else if (f.properties.natural === "water") {
          rawWater++;
        }
      }
    }

    const city = ingest(raw);
    let keptW5Unnamed = 0;
    let keptNamed = 0;
    let keptWater = 0;
    for (const a of city.areas) {
      if (a.source === "water") keptWater++;
      else if (a.source !== "platform") {
        if (a.name) keptNamed++;
        else {
          let cx = 0,
            cz = 0;
          for (const [x, z] of a.rings[0]) {
            cx += x;
            cz += z;
          }
          cx /= a.rings[0].length;
          cz /= a.rings[0].length;
          if (inPoly(cx, cz, DEMO_WARD_POLYGON)) keptW5Unnamed++;
        }
      }
    }

    const reduction = 1 - keptW5Unnamed / rawW5Unnamed;
    expect(reduction).toBeGreaterThanOrEqual(0.24);
    expect(reduction).toBeLessThanOrEqual(0.32);
    expect(keptNamed).toBe(rawNamed);
    expect(keptWater).toBe(rawWater);
  });

  it("produces ranked rule-based suggestions with explanations and manages highlights cleanly", () => {
    const city = ingest(raw);
    const g = network(city.ways);
    const ids = terminals(g);
    const traffic = assign(g, ids, 12000);

    const congestion = analyzeCongestion(g, traffic);
    expect(congestion.length).toBeGreaterThan(0);
    expect(congestion[0].vcRatio).toBeGreaterThanOrEqual(
      congestion[congestion.length - 1].vcRatio,
    );

    const gaps = findGaps(g);
    expect(Array.isArray(gaps)).toBe(true);

    const t0 = performance.now();
    const engine = new SuggestionEngine(g, city);
    const suggestions = engine.suggest(traffic);
    const elapsed = performance.now() - t0;

    expect(suggestions.length).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(2000);
    for (const s of suggestions) {
      expect(s.reason.length).toBeGreaterThan(10);
      expect(s.estimatedImprovement.length).toBeGreaterThan(5);
      expect(["high", "medium", "low"]).toContain(s.priority);
    }

    // Verify ranking deduplicates and orders descending by score
    const ranked = rankSuggestions([suggestions[0], ...suggestions]);
    expect(ranked.length).toBe(suggestions.length);
    for (let i = 1; i < ranked.length; i++) {
      expect(ranked[i - 1].score ?? 0).toBeGreaterThanOrEqual(
        ranked[i].score ?? 0,
      );
    }

    // Shared material pool & disposal
    const pool = new Map<string, MeshStandardMaterial>();
    const g1 = highlightSuggestion(null, suggestions[0], g, pool);
    const g2 = highlightSuggestion(
      null,
      { ...suggestions[0], id: "dup-priority" },
      g,
      pool,
    );
    expect(pool.size).toBe(1);
    const mat = [...pool.values()][0];
    let matDisposed = 0;
    mat.addEventListener("dispose", () => matDisposed++);
    disposeSuggestionHighlights(g1, pool, true);
    expect(matDisposed).toBe(0);
    disposeSuggestionHighlights(g2, pool, false);
    expect(matDisposed).toBe(1);
    expect(pool.size).toBe(0);

    // ConstructionManager & Build panel Suggest button integration
    const manager = new ConstructionManager(g, city);
    const generated = manager.generateSuggestions(traffic);
    expect(generated.length).toBe(suggestions.length);
    expect(manager.getState().showingSuggestions).toBe(true);

    const html = renderToStaticMarkup(
      createElement(Panel, {
        manager,
        plan: manager.getState(),
        traffic,
        onShow: () => {},
        onFocus: () => {},
      }),
    );
    expect(html).toContain("Suggest");
    expect(html).toContain(generated[0].estimatedImprovement);

    manager.clearSuggestions();
    expect(manager.getState().suggestions).toHaveLength(0);
    expect(manager.getState().showingSuggestions).toBe(false);
    manager.dispose();
  });

  it("reroutes vehicles dynamically across a newly built bridge with continuous elevation", () => {
    const city = {
      areas: [],
      ways: [
        {
          id: "loop",
          t: { highway: "primary" },
          path: [
            [0, 0],
            [-50, -10],
            [-50, 220],
            [350, 220],
            [350, 10],
            [300, 0],
          ] as Point[],
        },
      ],
      bounds: [],
      timestamp: "",
      generator: "",
      copyright: "",
    };
    const g = network(city.ways);
    const manager = new ConstructionManager(g, city);
    manager.startConstruction("bridge");
    manager.onMapClick(0);

    const t0 = performance.now();
    manager.onMapClick(5);
    const genMs = performance.now() - t0;
    expect(genMs).toBeLessThan(100);
    expect(manager.confirmConstruction()).toBe(true);

    const base = assign(g, [0, 5], 200);
    const propGraph = integrateIntoNetwork(g, manager.getState().built);
    const prop = assign(propGraph, [0, 5], 200);
    expect(prop.minutes).toBeLessThan(base.minutes);
    // Baseline graph remains untouched
    expect(assign(g, [0, 5], 200)).toEqual(base);

    const sim = new IndoreSimulation(propGraph, city.ways, {
      maxVehiclesOverride: 40,
      maxPedestriansOverride: 0,
      signalsEnabled: false,
      seed: 99,
    });
    let elevatedSeen = false;
    for (let step = 0; step < 300; step++) {
      sim.step(0.05);
      for (const v of sim.vehicles) {
        expect(Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)).toBe(true);
        if (v.y > 4.5) elevatedSeen = true;
      }
    }
    expect(elevatedSeen).toBe(true);

    const bridgeEdge = propGraph.edges.find((e) => e.alignment)!;
    const probe = { ...sim.vehicles[0], laneOffset: 0, s: bridgeEdge.length * 0.5 };
    updateVehicleElevation(probe, bridgeEdge);
    expect(probe.y).toBeGreaterThanOrEqual(0.35);
    manager.dispose();
  });

  it("renders MetricCard with value, unit, color accent, trend and collapsible details", () => {
    const html = renderToStaticMarkup(
      createElement(MetricCard, {
        label: "Peak V/C",
        value: "1.14",
        unit: "ratio",
        color: "#c43e32",
        trend: "up",
        collapsible: true,
        defaultExpanded: true,
        details: [
          { label: "Baseline peak", value: "Jawahar Marg" },
          { label: "Proposal peak", value: "RNT Marg" },
        ],
      }),
    );
    expect(html).toContain("Peak V/C");
    expect(html).toContain("1.14");
    expect(html).toContain("ratio");
    expect(html).toContain("#c43e32");
    expect(html).toContain("Jawahar Marg");
    expect(html).toContain("RNT Marg");
    expect(html).toContain("aria-expanded=\"true\"");
  });
});
