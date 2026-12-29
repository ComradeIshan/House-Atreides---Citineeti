import * as T from "three";
import type { City, Point, Area } from "./geo";
import { parameters, level } from "./network";

export const palette = {
  recorded: 0x267778,
  levels: 0xd1a46e,
  default: 0xf5f3ec,
  water: 0x78b8cd,
  platform: 0xa99f93,
};
export const street = (t: Record<string, string>) =>
  t.waterway
    ? "#68abc3"
    : t.railway
      ? ["construction", "proposed"].includes(t.railway)
        ? "#ac9f98"
        : "#725f55"
      : t.tunnel === "yes"
        ? "#adbbbe"
        : t.bridge
          ? "#536976"
          : /primary|secondary/.test(t.highway)
            ? "#83979d"
            : "#a7b5b5";

class Batch {
  positions: number[] = [];
  colors: number[] = [];
  add(p: Point, h: number, c: T.Color) {
    this.positions.push(p[0], h, p[1]);
    this.colors.push(c.r, c.g, c.b);
  }
  mesh() {
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.Float32BufferAttribute(this.positions, 3),
    );
    geo.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    return new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
  }
}
function footprint(roof: Batch, walls: Batch, a: Area) {
  const color = new T.Color(palette[a.source]);
  const rings = a.rings.map((r) => r.slice(0, -1));
  const vectors = rings.map((r) => r.map(([x, y]) => new T.Vector2(x, y)));
  const points = rings.flat();
  for (const face of T.ShapeUtils.triangulateShape(
    vectors[0],
    vectors.slice(1),
  )) {
    for (const i of face) roof.add(points[i], a.height, color);
  }
  if (!a.height) return;
  for (const ring of rings)
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      const dx = q[0] - p[0],
        dy = q[1] - p[1];
      const shade = color
        .clone()
        .multiplyScalar(0.42 + (0.18 * (dx - dy)) / (Math.hypot(dx, dy) || 1));
      for (const [v, h] of [
        [p, 0],
        [q, 0],
        [p, a.height],
        [q, 0],
        [q, a.height],
        [p, a.height],
      ] as const)
        walls.add(v, h, shade);
    });
}
export function model(city: City) {
  const scene = new T.Scene(),
    walls = new T.Group();
  scene.background = new T.Color(0xd8dfd9);
  const tiles = new Map<string, Area[]>();
  for (const a of city.areas) {
    const key = a.rings[0][0].map((n) => Math.floor(n / 600)).join();
    if (!tiles.has(key)) tiles.set(key, []);
    tiles.get(key)!.push(a);
  }
  for (const areas of tiles.values()) {
    const roof = new Batch(),
      side = new Batch();
    for (const a of areas) footprint(roof, side, a);
    scene.add(roof.mesh());
    walls.add(side.mesh());
  }
  scene.add(walls);
  const roads = new Batch();
  for (const { path, t } of city.ways) {
    const c = new T.Color(street(t));
    const width = t.waterway
      ? t.waterway === "river"
        ? 9
        : 2
      : t.railway
        ? 2
        : t.highway === "steps" || t.highway === "footway"
          ? 1
          : parameters(t).lanes * 1.65;
    const h = 0.35 + Math.max(-0.2, level(t) * 4);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        dx = b[0] - a[0],
        dy = b[1] - a[1];
      const f = width / (Math.hypot(dx, dy) || 1);
      for (const [p, s] of [
        [a, 1],
        [a, -1],
        [b, 1],
        [b, 1],
        [a, -1],
        [b, -1],
      ] as const)
        roads.add([p[0] + s * dy * f, p[1] - s * dx * f], h, c);
    }
  }
  scene.add(roads.mesh());
  return {
    scene,
    walls,
    dispose() {
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose();
          obj.material.dispose();
        }
      });
    },
  };
}
