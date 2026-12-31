import { distance, type Point, type Way, type Tags } from "./geo";
export type Edge = {
  alignment?: import('three').Vector3[];
  surfaceY?: number;
  from: number;
  to: number;
  length: number;
  capacity: number;
  speed: number;
  lanes: number;
  way: Way;
  segment: number;
};
export type Graph = { points: Point[]; edges: Edge[]; core: number[] };
export function level(t: Tags) {
  return Number(
    t.layer ??
      (t.bridge && t.bridge !== "no" ? 1 : t.tunnel === "yes" ? -1 : 0),
  );
}
export function parameters(t: Tags) {
  const one = t.oneway
    ? ["yes", "1", "true", "-1"].includes(t.oneway)
    : t.junction === "roundabout";
  const main = /^(primary|secondary)/.test(t.highway);
  const lanes = Number(t.lanes) || (one ? 1 : main ? 4 : 2);
  const speed =
    Number(t.maxspeed) || (main ? 40 : t.highway === "service" ? 15 : 25);
  return {
    one,
    lanes,
    speed,
    capacity: 900 * Math.max(1, lanes / (one ? 1 : 2)),
  };
}
// Largest mutually reachable component for fixed demand and snapping.
// Iterative Kosaraju avoids recursion on long road chains.
export function component(n: number, edges: Edge[]) {
  const out = Array.from({ length: n }, () => [] as number[]),
    rev = out.map(() => [] as number[]);
  for (const e of edges) {
    out[e.from].push(e.to);
    rev[e.to].push(e.from);
  }
  const seen = new Set<number>(),
    order: number[] = [];
  for (let i = 0; i < n; i++) {
    const stack = [i];
    while (stack.length) {
      const v = stack.pop()!;
      if (v < 0) {
        order.push(~v);
        continue;
      }
      if (seen.has(v)) continue;
      seen.add(v);
      stack.push(~v, ...out[v]);
    }
  }
  seen.clear();
  let best: number[] = [];
  for (const start of order.reverse()) {
    const stack = [start],
      group: number[] = [];
    while (stack.length) {
      const v = stack.pop()!;
      if (seen.has(v)) continue;
      seen.add(v);
      group.push(v);
      stack.push(...rev[v]);
    }
    if (group.length > best.length) best = group;
  }
  return best;
}
export function network(ways: Way[]): Graph {
  const points: Point[] = [],
    edges: Edge[] = [],
    ids = new Map<string, number>();
  const roads = ways.filter(
    ({ t }) =>
      t.highway &&
      !["path", "footway", "steps", "construction"].includes(t.highway) &&
      !["private", "no"].includes(t.motor_vehicle ?? t.vehicle ?? t.access),
  );
  const groundEnds = new Set(
    roads
      .filter((w) => level(w.t) === 0)
      .flatMap((w) => [String(w.path[0]), String(w.path.at(-1))]),
  );
  for (const way of roads) {
    const { path, t } = way,
      { one, lanes, speed, capacity } = parameters(t);
    const nodes = path.map((p, i) => {
      // Allow transitions at shared way ends only. Never planarize crossings.
      const z =
        (i === 0 || i === path.length - 1) && groundEnds.has(String(p))
          ? 0
          : level(t);
      const key = p + "@" + z;
      if (!ids.has(key)) ids.set(key, points.push(p) - 1);
      return ids.get(key)!;
    });
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1],
        b = nodes[i];
      if (a === b) continue;
      const info = {
        length: distance(path[i - 1], path[i]),
        capacity,
        speed,
        lanes,
        way,
        segment: i - 1,
      };
      if (t.oneway !== "-1") edges.push({ ...info, from: a, to: b });
      if (!one || t.oneway === "-1") edges.push({ ...info, from: b, to: a });
    }
  }
  return { points, edges, core: component(points.length, edges) };
}
export function snap(g: Graph, p: Point, limit = 100) {
  let best = -1;
  for (const i of g.core) {
    const d = distance(p, g.points[i]);
    if (d < limit) {
      limit = d;
      best = i;
    }
  }
  return best;
}
