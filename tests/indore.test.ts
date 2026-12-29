import { model } from "../src/lib/indore/model";
import { Mesh } from "three";
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  ingest,
  mass,
  project,
  distance,
  type Way,
  type Point,
} from "../src/lib/indore/geo";
import { network, snap } from "../src/lib/indore/network";
import { scenario, terminals } from "../src/lib/indore/scenario";
import { assign } from "../src/lib/indore/traffic";
const way = (path: Point[], t: Record<string, string> = {}): Way => ({
  path,
  id: "test",
  t: { highway: "residential", ...t },
});
const spec = { speed: 50, lanes: 1, capacity: 900 };
describe("Indore", () => {
  it("projects local metres and separates height sources", () => {
    expect(project([75.854, 22.715])).toEqual([0, 0]);
    expect(distance(project([75.855, 22.715]), [0, 0])).toBeCloseTo(102.74);
    expect(project([75.854, 22.716])[1]).toBeCloseTo(-110.74);
    expect(
      mass({ building: "yes", height: "20 metres", "building:levels": "5" }),
    ).toEqual({ height: 20, source: "recorded" });
    expect(mass({ building: "yes", "building:levels": "5" }).height).toBe(15);
    expect(mass({ building: "yes" }).source).toBe("default");
  });
  it("respects direction and separates grade crossings", () => {
    const ground = way([
      [0, 0],
      [1, 0],
      [2, 0],
    ]);
    const elevated = way(
      [
        [1, -1],
        [1, 0],
        [1, 1],
      ],
      { layer: "1" },
    );
    expect(network([ground, elevated]).core.length).toBe(3);
    expect(network([ground, { ...elevated, t: ground.t }]).core.length).toBe(5);
    expect(
      network([
        way(
          [
            [0, 0],
            [1, 0],
          ],
          { oneway: "-1" },
        ),
      ]).edges.map((e) => e.from),
    ).toEqual([1]);
  });
  it("preserves baseline and loads both bridge directions", () => {
    const g = network([
      way([
        [0, 0],
        [0, 500],
        [100, 500],
        [100, 0],
      ]),
    ]);
    expect(snap(g, [98, 2])).toBe(3);
    expect(snap(g, [800, 2])).toBe(-1);
    const alt = scenario(g, 0, 3, spec);
    const base = assign(g, [0, 3], 600),
      result = assign(alt, [0, 3], 600);
    expect(g.edges.length).toBe(6);
    expect(alt.edges[6].length).toBe(100);
    expect(result.minutes).toBeLessThan(base.minutes);
    expect([...result.flow.slice(-2)]).toEqual([300, 300]);
    expect(
      assign(scenario(g, 0, 3, { ...spec, speed: 1 }), [0, 3], 600).flow[6],
    ).toBe(0);
  });
  it("routes the supplied extract", () => {
    const city = ingest(
      JSON.parse(readFileSync("data/indore/raw/indore.geojson", "utf8")),
    );
    const g = network(city.ways),
      ids = terminals(g);
    const base = assign(g, ids, 12000),
      alt = assign(scenario(g, ids[0], ids[8], spec), ids, 12000);
    expect(alt.flow.at(-1)).toBeGreaterThan(0);
    expect(g.edges.some((_, i) => alt.flow[i] > base.flow[i])).toBe(true);
    expect(g.edges.some((_, i) => alt.flow[i] < base.flow[i])).toBe(true);
    expect(ids.length).toBe(9);
    expect(base.minutes).toBeGreaterThan(0);
    expect(Number.isFinite(alt.minutes)).toBe(true);
  });
  it("batches the supplied footprints and streets into finite Three.js geometry", () => {
    const city = ingest(
      JSON.parse(readFileSync("data/indore/raw/indore.geojson", "utf8")),
    );
    const world = model(city);
    let triangles = 0;
    world.scene.traverse((obj) => {
      if (!(obj instanceof Mesh)) return;
      const vertices = obj.geometry.getAttribute("position");
      expect(vertices.array.every(Number.isFinite)).toBe(true);
      triangles += vertices.count / 3;
    });
    expect(triangles).toBeGreaterThan(city.areas.length * 3);
    expect(world.walls.children.length).toBeLessThan(150);
    world.dispose();
  });
});
