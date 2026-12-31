import { it, expect } from "vitest";
import { network } from "../src/lib/indore/network";
import { ConstructionManager } from "../src/lib/indore/constructionManager";
import { type City, type Point } from "../src/lib/indore/geo";
import {
  integrateIntoNetwork,
  updateVehicleElevation,
} from "../src/lib/indore/trafficIntegration";
import { IndoreSimulation } from "../src/lib/indore/sim";
import { assign } from "../src/lib/indore/traffic";
import { readFileSync } from "node:fs";
import { ingest } from "../src/lib/indore/geo";
import { validatePlacement } from "../src/lib/indore/validation";
import { defaults } from "../src/lib/indore/constructionTypes";
import { InstancedMesh, Matrix4, Mesh } from "three";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Panel from "../src/app/indore/InfrastructureConstructionPanel";
import { MeshStandardMaterial } from "three";
function fixture(offset = 0) {
  const path: Point[] = [
    [0, 0],
    [-50, -offset],
    [-50, 200],
    [350, 200],
    [350, offset],
    [300, 0],
  ];
  const city: City = {
    areas: [],
    ways: [{ path, t: { highway: "primary" }, id: "main" }],
    bounds: [],
    timestamp: "",
    generator: "",
    copyright: "",
  };
  const g = network(city.ways);
  const m = new ConstructionManager(g, city);
  m.startConstruction("bridge");
  m.onMapClick(0);
  return { m, g, city };
}
it("aligns curved decks with roads, regenerates previews and releases all meshes", () => {
  const { m } = fixture(15);
  m.onMapClick(5);
  const p = m.getState().preview!;
  expect(m.getState().validation?.errors).toEqual([]);
  expect(p.length).toBeGreaterThan(300);
  expect(p.geometry.centerline[1].z).toBeGreaterThan(0);
  expect(p.geometry.ramps).toHaveLength(2);
  expect(p.geometry.guardrails).toHaveLength(2);
  expect(p.geometry.piers).toHaveLength(1);
  let released = 0;
  p.geometry.deck.geometry.addEventListener("dispose", () => released++);
  m.updateConfig({ lanes: 4 });
  expect(released).toBe(1);
  expect(m.getState().preview?.config.width).toBe(14);
  m.cancelConstruction();
  expect(m.getState().phase).toBe("idle");
  expect(m.confirmConstruction()).toBe(false);
});
it("spans water with straight horizontal alignment and avoids a crossing road", () => {
  const { m, city } = fixture();
  city.ways.push(
    {
      path: [
        [120, -40],
        [120, 40],
      ],
      id: "cross",
      t: { highway: "primary" },
    },
    {
      path: [
        [160, -40],
        [160, 40],
      ],
      id: "river",
      t: { waterway: "river" },
    },
  );
  m.onMapClick(5);
  expect(m.confirmConstruction()).toBe(true);
  const p = m.getState().built[0];
  expect(p.geometry.centerline.every((v) => v.z === 0)).toBe(true);
  expect(p.geometry.bounds.max.y).toBeGreaterThan(6);
  let released = false;
  p.geometry.deck.geometry.addEventListener("dispose", () => (released = true));
  m.remove(p.id);
  expect(released).toBe(true);
});
it("rejects disconnected, coincident and building-conflicting endpoints", () => {
  const { m, city } = fixture();
  m.onMapClick(-1);
  expect(m.getState().phase).toBe("selecting_end");
  m.onMapClick(0);
  expect(m.confirmConstruction()).toBe(false);
  m.startConstruction("bridge");
  city.areas.push({
    rings: [
      [
        [100, 3],
        [110, 3],
        [110, 9],
        [100, 9],
      ],
    ],
    height: 15,
    source: "recorded",
  });
  m.onMapClick(0);
  m.onMapClick(5);
  expect(m.getState().validation?.errors[0].code).toBe("BUILDING");
  expect(m.confirmConstruction()).toBe(false);
});
it("routes both ways over the actual deck and keeps baseline untouched", () => {
  const { m, g, city } = fixture(12);
  m.onMapClick(5);
  expect(m.confirmConstruction()).toBe(true);
  const before = assign(g, [0, 5], 100);
  const plan = integrateIntoNetwork(g, m.getState().built);
  const result = assign(plan, [0, 5], 100);
  expect(result.minutes).toBeLessThan(before.minutes);
  expect(assign(g, [0, 5], 100)).toEqual(before);
  expect(plan.core.length).toBe(plan.points.length);
  const links = plan.edges.slice(g.edges.length);
  expect(links.reduce((s, e) => s + e.length, 0)).toBeCloseTo(
    2 * m.getState().built[0].length,
  );
  const sim = new IndoreSimulation(plan, city.ways, {
    maxVehiclesOverride: 24,
    maxPedestriansOverride: 0,
  });
  const v = { ...sim.vehicles[0], laneOffset: 0 };
  for (const e of links) {
    v.s = e.length;
    updateVehicleElevation(v, e);
    expect(v.y).toBeCloseTo(e.alignment!.at(-1)!.y);
    expect(v.x).toBeCloseTo(plan.points[e.to][0]);
  }
  for (let i = 0; i < 100; i++) sim.step(0.05);
  expect(sim.vehicles.some((v) => v.y > 5)).toBe(true);
  expect(sim.vehicles.some((v) => Math.abs(v.pitch ?? 0) > 0.01)).toBe(true);
});

it.each(["flyover", "road", "pipeline", "drainage", "footbridge"] as const)(
  "builds finite geometry for %s",
  (type) => {
    const { m, g } = fixture();
    m.startConstruction(type);
    m.onMapClick(0);
    m.onMapClick(5);
    expect(m.confirmConstruction()).toBe(true);
    const p = m.getState().built[0];
    p.geometry.root.traverse((o) => {
      if (o instanceof Mesh)
        expect(
          o.geometry.attributes.position.array.every(Number.isFinite),
        ).toBe(true);
    });
    if (type === "pipeline" || type === "drainage") {
      expect(p.geometry.bounds.max.y).toBeLessThan(0);
      expect(m.getState().underground).toBe(true);
      m.toggleUnderground();
      expect(m.getState().underground).toBe(false);
    }
    if (type === "footbridge")
      expect(
        p.geometry.markers[0].children.some((o) => o instanceof InstancedMesh),
      ).toBe(true);
    expect(integrateIntoNetwork(g, [p]).edges.length > g.edges.length).toBe(
      type === "road" || type === "flyover",
    );
  },
);
it("widens only the chosen corridor and restores baseline on removal", () => {
  const { m, g } = fixture();
  m.startConstruction("road_widening");
  m.onMapClick(1);
  m.onMapClick(2);
  expect(m.confirmConstruction()).toBe(false);
  m.updateConfig({ lanes: 6 });
  expect(m.confirmConstruction()).toBe(true);
  const plan = integrateIntoNetwork(g, m.getState().built);
  expect(plan.edges.filter((e) => e.lanes === 6)).toHaveLength(2);
  expect(plan.edges[2].capacity).toBeGreaterThan(g.edges[2].capacity);
  m.remove(m.getState().built[0].id);
  expect(integrateIntoNetwork(g, m.getState().built)).toEqual(g);
});
it("supports multiple simultaneous proposals and rejects conflicts", () => {
  const { m } = fixture();
  m.onMapClick(5);
  expect(m.confirmConstruction()).toBe(true);
  for (const type of ["bridge", "pipeline"] as const) {
    m.startConstruction(type);
    m.onMapClick(0);
    m.onMapClick(5);
    expect(m.confirmConstruction()).toBe(type === "pipeline");
  }
  expect(m.getState().built).toHaveLength(2);
  m.dispose();
  expect(m.getState().built).toHaveLength(0);
});
it("checks actual pier matrices, radius and minimum distance", () => {
  const { m, city, g } = fixture(25);
  city.ways.push({
    path: [
      [120, -90],
      [120, 90],
    ],
    id: "cross",
    t: { highway: "primary" },
  });
  m.onMapClick(5);
  const posts = m.getState().preview!.geometry.piers[0] as InstancedMesh;
  for (let i = 0; i < posts.count; i++) {
    const mat = new Matrix4();
    posts.getMatrixAt(i, mat);
    expect(Math.abs(mat.elements[12] - 120)).toBeGreaterThan(7.65);
  }
  m.updateConfig({ curveRadius: 200 });
  expect(m.getState().validation?.errors.some((e) => e.code === "RADIUS")).toBe(
    true,
  );
  g.points[5] = [10, 0];
  expect(
    validatePlacement(g, city, 0, 5, defaults("road"), "road").validation
      .errors[0].code,
  ).toBe("TOO_SHORT");
});
it("finds a buildable water crossing on the real Indore graph", async () => {
  const city = ingest(
    JSON.parse(readFileSync("data/indore/raw/indore.geojson", "utf8")),
  );
  const g = network(city.ways);
  const m = new ConstructionManager(g, city);
  m.startConstruction("bridge");
  expect(await m.suggestCrossing()).toBe(true);
  expect(m.confirmConstruction()).toBe(true);
  expect(m.getState().built[0].geometry.piers.length).toBeGreaterThan(0);
  m.dispose();
}, 15000);
it("renders the construction controls, red and green previews and removal", () => {
  const { m } = fixture();
  const render = () =>
    renderToStaticMarkup(
      createElement(Panel, {
        manager: m,
        plan: m.getState(),
        onShow: () => {},
        onFocus: () => {},
      }),
    );
  const color = () =>
    (
      m.getState().preview!.geometry.deck.material as MeshStandardMaterial
    ).color.getHex();
  expect(render()).toContain("Select ending point");
  m.onMapClick(1);
  expect(color()).toBe(0xed3939);
  expect(render()).toMatch(/disabled=""[^>]*>Confirm construction/);
  m.reselectEnd();
  m.onMapClick(5);
  expect(color()).toBe(0x16be70);
  expect(render()).toContain("Unit cost");
  expect(m.confirmConstruction()).toBe(true);
  expect(render()).toContain("Remove bridge");
  expect(render()).toContain("Draw Bridge");
  expect(render()).toContain("Widen road");
});
it("retains pooled materials until the final structure is removed", () => {
  const { city } = fixture();
  city.ways[0].path.splice(
    2,
    2,
    [0, 200],
    [-50, 200],
    [-50, 400],
    [350, 400],
    [350, 200],
    [300, 200],
  );
  const m = new ConstructionManager(network(city.ways), city);
  m.startConstruction("bridge");
  m.onMapClick(0);
  m.onMapClick(9);
  m.confirmConstruction();
  const first = m.getState().built[0];
  let disposed = 0;
  const mat = first.geometry.deck.material as MeshStandardMaterial;
  mat.addEventListener("dispose", () => disposed++);
  m.startConstruction("footbridge");
  m.onMapClick(2);
  m.onMapClick(7);
  m.updateConfig({ elevation: 12, curveRadius: 20 });
  expect(m.confirmConstruction()).toBe(true);
  expect(m.getState().built[1].geometry.deck.material).toBe(mat);
  m.remove(first.id);
  expect(disposed).toBe(0);
  m.dispose();
  expect(disposed).toBe(1);
});

it("drives from an existing approach across every span and back onto a ground road", () => {
  const { m, g, city } = fixture(12);
  m.onMapClick(5);
  m.confirmConstruction(1000);
  const { built } = m.getState();
  expect(built[0].cost).toBeCloseTo(built[0].length * 1000);
  const graph = integrateIntoNetwork(g, built);
  const sim = new IndoreSimulation(graph, city.ways, {
    maxVehiclesOverride: 1,
    maxPedestriansOverride: 0,
    signalsEnabled: false,
  });
  const v = sim.vehicles[0];
  sim.edgeVehicleLists[v.edge].length = 0;
  v.edge = g.edges.findIndex((e) => e.to === 0);
  sim.edgeVehicleLists[v.edge].push(0);
  v.s = 1;
  v.nextEdge = g.edges.length;
  const crossed = new Set<number>();
  for (let i = 0; i < 1800; i++) {
    sim.step(0.05);
    if (graph.edges[v.edge].alignment) crossed.add(v.edge);
    else if (crossed.size) break;
  }
  expect(crossed.size).toBe((graph.edges.length - g.edges.length) / 2);
  expect(graph.edges[v.edge].from).toBe(5);
  expect(v.y).toBeCloseTo(0.35);
});
