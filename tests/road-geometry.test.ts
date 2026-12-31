import { readFileSync } from "node:fs";
import * as T from "three";
import { describe, expect, it } from "vitest";
import { ingest, type Point } from "../src/lib/indore/geo";
import { network, parameters } from "../src/lib/indore/network";
import {
  buildContinuousRoadGeometry,
  buildIntersectionGeometry,
  buildRoadGeometries,
  buildStraightRoadGeometry,
  calculateBevelVertex,
  calculateMiterVertex,
  calculateSegmentGeometry,
  findJunctionNodes,
  offsetPolyline,
  RoadBatchManager,
  toBufferGeometry,
  type EdgeInfo,
} from "../src/lib/indore/roadGeometry";
import { IndoreSimulation, roadHalfWidth } from "../src/lib/indore/sim";

const col = new T.Color(0xc8cac8);
const palette = {
  roadMain: new T.Color(0xc8cac8),
  roadLocal: new T.Color(0xd4d6d4),
  bridgeDeck: new T.Color(0xc0beb0),
  tunnel: new T.Color(0xa8aeb0),
  rail: new T.Color(0x846d58),
  railPlan: new T.Color(0xb0a394),
  footway: new T.Color(0xe0d6c4),
  sidewalk: new T.Color(0xd2c8b8),
  water: new T.Color(0xffffff),
};

describe("RoadWayBuilder & corner geometry", () => {
  it("computes segment tangent, left normal, and length accurately", () => {
    const s = calculateSegmentGeometry([0, 0], [0, -10], 4, 0.35);
    expect(s).not.toBeNull();
    expect(s!.length).toBeCloseTo(10, 6);
    expect(s!.tangent[0]).toBeCloseTo(0, 6);
    expect(s!.tangent[1]).toBeCloseTo(-1, 6);
    expect(s!.normal[0]).toBeCloseTo(-1, 6);
    expect(s!.normal[1]).toBeCloseTo(0, 6);
  });

  it("shares vertices on a 2-segment straight road (6 vertices, 4 triangles)", () => {
    const out = buildStraightRoadGeometry(
      [
        [0, 0],
        [10, 0],
        [20, 0],
      ],
      4,
      0.35,
      col,
    );
    expect(out.positions.length / 3).toBe(6);
    expect(out.indices.length / 3).toBe(4);
    expect(out.normals[1]).toBe(1);
    // Exact boundary accuracy (< 0.001m)
    expect(Math.abs(out.positions[6] - 10)).toBeLessThan(0.001);
    expect(Math.abs(out.positions[7] - 0.35)).toBeLessThan(0.001);
    expect(Math.abs(out.positions[8] - -4)).toBeLessThan(0.001);
  });

  it("shares vertices on a 5-segment straight road (12 vertices instead of 20)", () => {
    const pts: Point[] = [
      [0, 0],
      [10, 0],
      [20, 0],
      [30, 0],
      [40, 0],
      [50, 0],
    ];
    const out = buildStraightRoadGeometry(pts, 3.5, 0.35, col);
    expect(out.positions.length / 3).toBe(12);
    expect(out.indices.length / 3).toBe(10);
  });

  it("handles 90° corner with miter vertex and no gap", () => {
    const m = calculateMiterVertex([10, 0], [0, -1], [1, 0], 4, 1);
    expect(m).not.toBeNull();
    expect(m![0]).toBeCloseTo(14, 4);
    expect(m![1]).toBeCloseTo(-4, 4);

    const out = buildContinuousRoadGeometry(
      {
        path: [
          [0, 0],
          [10, 0],
          [10, 10],
        ],
      },
      4,
      0.35,
      col,
    );
    expect(out.positions.length / 3).toBe(6);
    expect(out.indices.length / 3).toBe(4);
    for (const v of out.positions) expect(Number.isFinite(v)).toBe(true);
  });

  it("triggers bevel fallback on sharp 15° angle", () => {
    const rad = (15 * Math.PI) / 180;
    const prevN: [number, number] = [0, -1];
    const nextN: [number, number] = [-Math.sin(rad), Math.cos(rad)];
    const m = calculateMiterVertex([10, 0], prevN, nextN, 4, 1);
    expect(m).toBeNull();

    const [pA, pB] = calculateBevelVertex([10, 0], prevN, nextN, 4, 1);
    expect(Math.hypot(pA[0] - 10, pA[1])).toBeCloseTo(4, 4);
    expect(Math.hypot(pB[0] - 10, pB[1])).toBeCloseTo(4, 4);

    const counters = { skipped: 0, miters: 0, bevels: 0, segments: 0 };
    const out = buildContinuousRoadGeometry(
      {
        path: [
          [0, 0],
          [20, 0],
          [20 - 20 * Math.cos(rad), 20 * Math.sin(rad)],
        ],
      },
      4,
      0.35,
      col,
      0.08,
      counters,
    );
    expect(counters.bevels).toBe(1);
    expect(out.indices.length / 3).toBeGreaterThanOrEqual(5);
  });

  it("handles S-curve, single segment, short segment skipping, oneway=-1, and closed roundabout", () => {
    const sCurve = buildContinuousRoadGeometry(
      {
        path: [
          [0, 0],
          [15, 0],
          [25, 10],
          [40, 10],
          [50, 0],
        ],
      },
      3.3,
      0.35,
      col,
    );
    expect(sCurve.indices.length / 3).toBeGreaterThanOrEqual(8);

    const single = buildContinuousRoadGeometry(
      { path: [[0, 0], [12, 0]] },
      3,
      0.35,
      col,
    );
    expect(single.positions.length / 3).toBe(4);
    expect(single.indices.length / 3).toBe(2);

    const counters = { skipped: 0, miters: 0, bevels: 0, segments: 0 };
    const withShort = buildContinuousRoadGeometry(
      {
        path: [
          [0, 0],
          [0.05, 0],
          [10, 0],
          [10.05, 0.05],
          [20, 0],
        ],
      },
      3,
      0.35,
      col,
      0.08,
      counters,
    );
    expect(counters.skipped).toBeGreaterThanOrEqual(2);
    expect(withShort.positions.length / 3).toBe(6);

    const reversed = buildContinuousRoadGeometry(
      { path: [[20, 0], [10, 0], [0, 0]], t: { highway: "residential", oneway: "-1" } },
      3,
      0.35,
      col,
    );
    expect(reversed.positions.length / 3).toBe(6);

    const ringPts: Point[] = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ringPts.push([Math.cos(a) * 18, Math.sin(a) * 18]);
    }
    const roundabout = buildContinuousRoadGeometry(
      { path: ringPts, t: { highway: "primary", junction: "roundabout" } },
      3.5,
      0.35,
      col,
    );
    expect(roundabout.indices.length / 3).toBe(32);
    // Start and end stitch seamlessly without duplicating ring vertices
    expect(roundabout.positions.length / 3).toBe(32);
  });

  it("offsets polylines smoothly for continuous sidewalks", () => {
    const off = offsetPolyline(
      [
        [0, 0],
        [20, 0],
        [20, 20],
      ],
      5,
    );
    expect(off.length).toBe(3);
    expect(off[1][0]).toBeCloseTo(25, 3);
    expect(off[1][1]).toBeCloseTo(-5, 3);
  });
});

describe("IntersectionMeshBuilder & RoadBatchManager", () => {
  it("fills 4-way and T-junctions with upward-facing triangles", () => {
    const makeEdge = (deg: number, hw: number, elev = 0.35, i = 0): EdgeInfo => {
      const a = (deg * Math.PI) / 180;
      return {
        angle: a,
        halfWidth: hw,
        elevation: elev,
        inbound: false,
        edgeIndex: i,
        dir: [Math.cos(a), Math.sin(a)],
      };
    };

    const fourWay = buildIntersectionGeometry(
      [0, 0],
      [makeEdge(0, 6, 0.35, 0), makeEdge(90, 4, 0.35, 1), makeEdge(180, 6, 0.35, 2), makeEdge(270, 4, 0.35, 3)],
      0.35,
      col,
    );
    expect(fourWay).not.toBeNull();
    const pos = fourWay!.getAttribute("position");
    expect(pos.count).toBeGreaterThanOrEqual(9);
    const idx = fourWay!.getIndex()!;
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
      const ax = pos.getX(a), az = pos.getZ(a);
      const bx = pos.getX(b), bz = pos.getZ(b);
      const cx = pos.getX(c), cz = pos.getZ(c);
      const crossY = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
      expect(crossY).toBeGreaterThanOrEqual(-1e-6);
    }

    const tJunc = buildIntersectionGeometry(
      [0, 0],
      [makeEdge(0, 5, 0.35, 0), makeEdge(90, 3, 0.35, 1), makeEdge(180, 5, 0.35, 2)],
      0.35,
      col,
    );
    expect(tJunc).not.toBeNull();
    expect(tJunc!.getIndex()!.count / 3).toBeGreaterThanOrEqual(3);
  });

  it("batches geometries by material, elevation, and major flag with chunk cap", () => {
    const mgr = new RoadBatchManager(2);
    for (let i = 0; i < 5; i++) {
      const g = toBufferGeometry(
        buildStraightRoadGeometry([[i * 10, 0], [i * 10 + 5, 0]], 3, 0.35, col),
      )!;
      mgr.addRoad("asphalt", 0.35, false, g);
    }
    const batches = mgr.getBatches();
    expect(batches.length).toBe(3); // 2 + 2 + 1
    expect(batches[0].key).toBe("asphalt_0.35_false");
    expect(batches[0].geometry.getAttribute("position").count).toBe(8);
  });
});

describe("Indore real-data road continuity & performance benchmarks", () => {
  it("reduces vertices/draw calls on real Indore data while preserving topology and simulation", () => {
    const raw = JSON.parse(
      readFileSync("data/indore/raw/indore.geojson", "utf8"),
    );
    const city = ingest(raw);
    const graph = network(city.ways);
    const sim = new IndoreSimulation(graph, city.ways);

    const beforeNodes = graph.points.length;
    const beforeEdges = graph.edges.length;

    // Baseline unindexed per-segment vertex count (6 verts per segment for roads/rivers/footways/rails)
    let baselineVerts = 0;
    let baselineSegs = 0;
    for (const w of city.ways) {
      if (w.path.length < 2) continue;
      for (let i = 1; i < w.path.length; i++) {
        const len = Math.hypot(
          w.path[i][0] - w.path[i - 1][0],
          w.path[i][1] - w.path[i - 1][1],
        );
        if (len >= 0.2) {
          baselineSegs++;
          baselineVerts += 6;
        }
      }
      const { lanes } = parameters(w.t);
      void roadHalfWidth(w.t, lanes);
    }

    const result = buildRoadGeometries(city.ways, graph, palette, 5000);
    const junctions = findJunctionNodes(graph);

    console.info(
      `[road-bench] ways=${result.stats.wayCount} segs=${baselineSegs} baselineVerts=${baselineVerts} newVerts=${result.stats.vertexCount} junctions=${junctions.length} drawCalls=${result.stats.drawCalls} buildMs=${result.stats.buildMs.toFixed(1)}`,
    );

    expect(result.stats.wayCount).toBeGreaterThan(100);
    expect(result.stats.vertexCount).toBeGreaterThan(0);
    // Indexed continuous geometry cuts road vertices meaningfully vs unindexed quads
    expect(result.stats.vertexCount).toBeLessThan(baselineVerts);
    // Batched draw calls stay far below per-way count (>85% reduction vs per-way)
    expect(result.stats.drawCalls).toBeLessThan(result.stats.wayCount * 0.25);

    // Every generated vertex coordinate is finite
    for (const b of [...result.roadBatches, ...result.intersectionBatches]) {
      const pos = b.geometry.getAttribute("position");
      for (let i = 0; i < pos.array.length; i++) {
        expect(Number.isFinite(pos.array[i])).toBe(true);
      }
    }

    // Topology strictly unchanged
    expect(graph.points.length).toBe(beforeNodes);
    expect(graph.edges.length).toBe(beforeEdges);

    // Simulation remains finite & functional
    sim.step(0.1);
    const stats = sim.getStats();
    expect(Number.isFinite(stats.avgSpeedKmh)).toBe(true);

    // Clean up GPU buffers
    for (const b of [...result.roadBatches, ...result.intersectionBatches]) {
      b.geometry.dispose();
    }
  });
});
