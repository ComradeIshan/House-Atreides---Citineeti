import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { ingest } from "../src/lib/indore/geo";
import { network } from "../src/lib/indore/network";
import {
  IndoreSimulation,
  leftNormal,
  mulberry32,
  VEHICLE_KINDS,
} from "../src/lib/indore/sim";
import {
  computeCityEconomy,
  heatmapColorRGB,
  INDORE_WARDS,
  WARD_IDS,
  wardForPoint,
} from "../src/lib/indore/wards";

describe("Indore traffic simulation", () => {
  it("produces reproducible deterministic PRNG values", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("computes Indian left-hand traffic normals in (east, south) coords", () => {
    // Facing North (0, -1) => Left is West (-1, 0)
    expect(leftNormal(0, -1)).toEqual([-1, -0]);
    // Facing East (1, 0) => Left is North (0, -1)
    expect(leftNormal(1, 0)).toEqual([0, -1]);
    // Facing South (0, 1) => Left is East (1, 0)
    expect(leftNormal(0, 1)).toEqual([1, -0]);
    // Facing West (-1, 0) => Left is South (0, 1)
    expect(leftNormal(-1, 0)).toEqual([0, 1]);
  });

  it("initializes vehicles, signals, crosswalks, and sidewalks on real Indore data", () => {
    const city = ingest(
      JSON.parse(readFileSync("data/indore/raw/indore.geojson", "utf8")),
    );
    const g = network(city.ways);
    const sim = new IndoreSimulation(g, city.ways, {
      seed: 101,
      density: "medium",
    });

    expect(sim.vehicles.length).toBeGreaterThan(200);
    expect(sim.signals.length).toBeGreaterThan(10);
    expect(sim.crosswalks.length).toBeGreaterThan(15);
    expect(sim.sidewalks.length).toBeGreaterThan(50);
    expect(sim.pedestrians.length).toBeGreaterThan(100);

    // Every vehicle type appears in realistic Indian mix
    const stats = sim.computeStats();
    for (const k of VEHICLE_KINDS) {
      expect(stats.byKind[k]).toBeGreaterThan(0);
    }
    expect(stats.byKind.two_wheeler).toBeGreaterThan(stats.byKind.bus);
    expect(stats.activeSignals).toBe(sim.signals.length);
  });

  it("keeps vehicles finite, moving continuously, and updates signals and stats", () => {
    const city = ingest(
      JSON.parse(readFileSync("data/indore/raw/indore.geojson", "utf8")),
    );
    const g = network(city.ways);
    const sim = new IndoreSimulation(g, city.ways, {
      seed: 202,
      density: "low",
    });

    const initialPositions = sim.vehicles.slice(0, 20).map((v) => [v.x, v.z]);
    const initialSigTimers = sim.signals.map((s) => s.timer);

    // Step 20 seconds of simulated time at 1x
    for (let i = 0; i < 400; i++) {
      sim.step(0.05);
    }

    let movedCount = 0;
    for (let i = 0; i < 20; i++) {
      const v = sim.vehicles[i];
      expect(Number.isFinite(v.x)).toBe(true);
      expect(Number.isFinite(v.y)).toBe(true);
      expect(Number.isFinite(v.z)).toBe(true);
      expect(Number.isFinite(v.heading)).toBe(true);
      const dist = Math.hypot(
        v.x - initialPositions[i][0],
        v.z - initialPositions[i][1],
      );
      if (dist > 0.5) movedCount++;
    }
    expect(movedCount).toBeGreaterThan(10);

    // Signals cycled
    expect(
      sim.signals.some((s, i) => Math.abs(s.timer - initialSigTimers[i]) > 0.1),
    ).toBe(true);

    // Density preset scaling works & reset restores initial count/time
    sim.setDensity("high");
    expect(sim.vehicles.length).toBeGreaterThan(500);
    sim.reset();
    expect(sim.simTime).toBe(0);

    // Live stats are calculated from active state
    const stats = sim.computeStats();
    expect(stats.activeVehicles).toBe(sim.vehicles.length);
    expect(stats.avgSpeedKmh).toBeGreaterThanOrEqual(0);
    expect(stats.congestionPct).toBeGreaterThanOrEqual(0);
    expect(stats.congestionPct).toBeLessThanOrEqual(100);
  });

  it("gates traffic signals when signalsEnabled is toggled off", () => {
    const city = ingest(
      JSON.parse(readFileSync("data/indore/raw/indore.geojson", "utf8")),
    );
    const g = network(city.ways);
    const sim = new IndoreSimulation(g, city.ways, {
      seed: 303,
      density: "low",
      signalsEnabled: false,
    });
    for (const sig of sim.signals) {
      expect(sim.getSignalPhaseColor(sig.id, 0)).toBe("green");
      expect(sim.getSignalPhaseColor(sig.id, 1)).toBe("green");
    }
    expect(sim.computeStats().activeSignals).toBe(0);
  });

  it("maintains strict determinism across identical runs", () => {
    const city = ingest(
      JSON.parse(readFileSync("data/indore/raw/indore.geojson", "utf8")),
    );
    const g = network(city.ways);
    const s1 = new IndoreSimulation(g, city.ways, { seed: 77, density: "low" });
    const s2 = new IndoreSimulation(g, city.ways, { seed: 77, density: "low" });
    for (let i = 0; i < 40; i++) {
      s1.step(0.05);
      s2.step(0.05);
    }
    expect(s1.vehicles[0].x).toBeCloseTo(s2.vehicles[0].x, 6);
    expect(s1.vehicles[0].z).toBeCloseTo(s2.vehicles[0].z, 6);
    expect(s1.vehicles[5].speed).toBeCloseTo(s2.vehicles[5].speed, 6);
  });

  it("maps six distinct Indore wards to real engine trajectories", () => {
    expect(INDORE_WARDS.length).toBe(6);
    // Centroids map back to their own wards
    for (const w of INDORE_WARDS) {
      expect(wardForPoint(w.centroid[0], w.centroid[1])).toBe(w.id);
    }
    const y0 = computeCityEconomy(0, "optimal");
    const y5 = computeCityEconomy(5, "optimal");
    const y10 = computeCityEconomy(10, "optimal");
    const y10Sq = computeCityEconomy(10, "statusQuo");

    expect(y5.current.GDP).toBeGreaterThan(y0.current.GDP);
    expect(y10.current.GDP).toBeGreaterThan(y5.current.GDP);
    // Optimal policy yields stronger land-value projection index than Status Quo
    expect(y10.wards.W1.landValueProjectedIndex).toBeGreaterThan(
      y10Sq.wards.W1.landValueProjectedIndex,
    );
    // Population allocations sum cleanly to city total (city.json popShare sums to 1.001)
    const popSum = WARD_IDS.reduce((acc, id) => acc + y5.wards[id].population, 0);
    expect(Math.abs(popSum - y5.current.pop)).toBeLessThan(y5.current.pop * 0.002);

    // Heatmap ramp produces valid normalized RGB values
    for (const v of [0, 0.25, 0.5, 0.75, 1]) {
      const [r, g, b] = heatmapColorRGB(v);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(1);
      expect(g).toBeGreaterThanOrEqual(0);
      expect(g).toBeLessThanOrEqual(1);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThanOrEqual(1);
    }
  });

  it("aggregates live vehicles and pedestrians cleanly across the six wards", () => {
    const city = ingest(
      JSON.parse(readFileSync("data/indore/raw/indore.geojson", "utf8")),
    );
    const g = network(city.ways);
    const sim = new IndoreSimulation(g, city.ways, {
      seed: 404,
      density: "medium",
      pedestrianDensity: "low",
    });
    const stats = sim.computeStats();
    const vSum = WARD_IDS.reduce((a, id) => a + stats.byWard[id].vehicles, 0);
    const pSum = WARD_IDS.reduce((a, id) => a + stats.byWard[id].pedestrians, 0);
    expect(vSum).toBe(stats.activeVehicles);
    expect(pSum).toBe(stats.activePedestrians);
    expect(stats.byKind.truck).toBeGreaterThan(0);
  });
});
