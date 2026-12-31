import { Vector2, Vector3 } from "three";
import { distance, type Area, type City, type Point } from "./geo";
import { parameters, type Graph } from "./network";
import { roadElevation, roadHalfWidth } from "./sim";
import { shortest } from "./traffic";
import {
  utility,
  elevated,
  type InfrastructureConfig,
  type InfrastructureConstructionType as Kind,
  type ProposedInfrastructure,
  type ValidationResult,
} from "./constructionTypes";

export function pointInPolygon([x, z]: Point, ring: Point[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, d] = ring[j];
    if (b > z !== d > z && x < a + ((c - a) * (z - b)) / (d - b))
      inside = !inside;
  }
  return inside;
}
function gap([x, z]: Point, [a, b]: Point, [c, d]: Point) {
  const u = c - a,
    v = d - b,
    t = Math.max(
      0,
      Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)),
    );
  return Math.hypot(x - a - t * u, z - b - t * v);
}
export function checkCollision(p: Point, a: Area, r: number) {
  return (
    a.rings.reduce(
      (inside, ring) => inside !== pointInPolygon(p, ring),
      false,
    ) ||
    a.rings.some((ring) =>
      ring.some((q, i) => gap(p, q, ring[(i + 1) % ring.length]) <= r),
    )
  );
}

type Feature =
  Area | { a: Point; b: Point; r: number; water: boolean; y: number };
// Cache references to nearby footprints and road segments, never a second road graph.
const grids = new WeakMap<City, Map<string, Feature[]>>();
function spatial(city: City) {
  let grid = grids.get(city);
  if (grid) return grid;
  const tiles = new Map<string, Feature[]>();
  function add(feature: Feature, path: Point[], r = 0) {
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity;
    for (const [x, z] of path) {
      x0 = Math.min(x0, x - r);
      z0 = Math.min(z0, z - r);
      x1 = Math.max(x1, x + r);
      z1 = Math.max(z1, z + r);
    }
    for (let x = Math.floor(x0 / 64); x <= Math.floor(x1 / 64); x++)
      for (let z = Math.floor(z0 / 64); z <= Math.floor(z1 / 64); z++) {
        const k = x + "," + z;
        if (!tiles.has(k)) tiles.set(k, []);
        tiles.get(k)!.push(feature);
      }
  }
  for (const a of city.areas)
    if (a.rings[0] && a.source !== "platform") add(a, a.rings[0]);
  for (const { path, t } of city.ways) {
    if (!t.highway && !t.waterway && !t.railway) continue;
    const r = roadHalfWidth(t, parameters(t).lanes);
    for (let i = 1; i < path.length; i++)
      add(
        {
          a: path[i - 1],
          b: path[i],
          r,
          water: !!t.waterway,
          y: roadElevation(t),
        },
        [path[i - 1], path[i]],
        r,
      );
  }
  grids.set(city, tiles);
  return tiles;
}

export function getRoadDirection(g: Graph, id: number, axis: Vector2) {
  let best = axis,
    score = -1;
  for (const e of g.edges) {
    if (e.from !== id && e.to !== id) continue;
    const a = g.points[e.from],
      b = g.points[e.to];
    const v = new Vector2(b[0] - a[0], b[1] - a[1]).normalize();
    const d = v.dot(axis);
    if (v.lengthSq() && Math.abs(d) > score) {
      best = d < 0 ? v.negate() : v;
      score = Math.abs(d);
    }
  }
  return best;
}
export function generateHermiteSpline(
  a: Point,
  b: Point,
  u: Vector2,
  v: Vector2,
  r: number,
) {
  const d = distance(a, b),
    n = Math.max(16, Math.ceil(d / 1.5));
  // Hermite derivatives are three times the equivalent Bezier handle lengths.
  const scale = Math.min(d, Math.sqrt(5 * d * r));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      h = t * t * (3 - 2 * t),
      s = t * (1 - t) * scale;
    return new Vector3(
      a[0] + h * (b[0] - a[0]) + s * ((1 - t) * u.x - t * v.x),
      0,
      a[1] + h * (b[1] - a[1]) + s * ((1 - t) * u.y - t * v.y),
    );
  });
}
export function calculateSplineLength(p: Vector3[]) {
  return p.reduce((d, q, i) => (i ? d + q.distanceTo(p[i - 1]) : 0), 0);
}
function corridor(g: Graph, a: number, b: number) {
  const out = g.points.map(() => [] as number[]);
  g.edges.forEach((e, i) => out[e.from].push(i));
  const prev = shortest(
    g,
    out,
    Float64Array.from(g.edges, (e) => e.length),
    a,
    new Set([b]),
  );
  const route: number[] = [];
  for (let v = b; v !== a;) {
    const i = prev[v];
    if (i < 0) return [];
    route.push(i);
    v = g.edges[i].from;
  }
  return route.reverse();
}

export function validatePlacement(
  g: Graph,
  city: City,
  a: number,
  b: number,
  c: InfrastructureConfig,
  type: Kind,
  built: ProposedInfrastructure[] = [],
) {
  const validation: ValidationResult = {
    valid: true,
    errors: [],
    warnings: [],
  };
  const fail = (code: string, message: string) => {
    if (!validation.errors.some((e) => e.code === code))
      validation.errors.push({ code, message, severity: "error" });
    validation.valid = false;
  };
  const piers: Vector3[] = [],
    widened: number[] = [];
  let line: Vector3[] = [];
  let water = false;
  const result = () => ({ validation, piers, widened, line, water });
  if (!g.core.includes(a) || !g.core.includes(b)) {
    fail("NOT_CONNECTED", "Choose points on the connected network.");
    return result();
  }
  if (a === b) {
    fail("SAME_POINT", "Choose two different road vertices.");
    return result();
  }
  const start = g.points[a],
    end = g.points[b],
    d = distance(start, end);
  if (d < 20) fail("TOO_SHORT", "Choose endpoints at least 20 m apart.");
  const axis = new Vector2(end[0] - start[0], end[1] - start[1]).normalize();
  const underground = utility(type),
    raised = elevated(type);
  if (
    !Number.isInteger(c.lanes) ||
    c.lanes < 1 ||
    c.lanes > 6 ||
    ![c.elevation, c.width, c.curveRadius].every(Number.isFinite) ||
    c.width <= 0 ||
    c.curveRadius < 20 ||
    c.curveRadius > 200 ||
    (raised && (c.elevation < 3 || c.elevation > 15)) ||
    (underground && c.elevation + c.width / 2 >= 0)
  ) {
    fail("CONFIG", "Check lane count, width, height and curve radius.");
    return result();
  }
  const ground = roadElevation({});
  function height(id: number) {
    let y = Infinity;
    for (const e of g.edges)
      if (e.from === id || e.to === id) y = Math.min(y, roadElevation(e.way.t));
    return y;
  }
  const y0 = height(a),
    y1 = height(b);
  if (type === "road_widening") {
    const route = corridor(g, a, b);
    const selected = new Set(route);
    const keys = new Set(route.map((i) => g.edges[i].way));
    const segments = new Set(
      route.map((i) => g.edges[i].way.id + ":" + g.edges[i].segment),
    );
    g.edges.forEach((e, i) => {
      if (keys.has(e.way) && segments.has(e.way.id + ":" + e.segment))
        selected.add(i);
    });
    widened.push(...selected);
    if (
      !route.length ||
      route.some(
        (i) =>
          g.edges[i].lanes >= c.lanes ||
          roadElevation(g.edges[i].way.t) !== ground,
      )
    )
      fail("WIDTH", "Choose more lanes than the current ground road has.");
    const path = [start, ...route.map((i) => g.points[g.edges[i].to])];
    line = [new Vector3(start[0], ground, start[1])];
    for (let i = 1; i < path.length; i++) {
      const n = Math.ceil(distance(path[i - 1], path[i]) / 2);
      for (let j = 1; j <= n; j++) {
        const p = path[i - 1],
          q = path[i];
        line.push(
          new Vector3(
            p[0] + ((q[0] - p[0]) * j) / n,
            ground,
            p[1] + ((q[1] - p[1]) * j) / n,
          ),
        );
      }
    }
  } else {
    line = generateHermiteSpline(
      start,
      end,
      getRoadDirection(g, a, axis),
      getRoadDirection(g, b, axis),
      c.curveRadius,
    );
    if (!underground && !raised && (y0 !== ground || y1 !== ground))
      fail("LEVEL", "Choose ground-level roads.");
  }
  const total = calculateSplineLength(line);
  const rise = c.elevation + Math.abs(y1 - y0);
  // Keep shared approaches at grade until the alignment leaves the connecting road.
  function landing(points: Vector3[]) {
    if (!raised || type === "footbridge") return 0;
    let length = 0;
    for (let j = 1; j < points.length; j++) {
      const p = points[j],
        prev = points[j - 1];
      const dist = Math.hypot(p.x - prev.x, p.z - prev.z);
      if (length + dist > Math.min(50, total * 0.2)) break;
      const q: Point = [p.x, p.z];
      const r = c.width / 2;
      let shared = false;
      for (
        let x = Math.floor((p.x - r) / 64);
        x <= Math.floor((p.x + r) / 64);
        x++
      )
        for (
          let z = Math.floor((p.z - r) / 64);
          z <= Math.floor((p.z + r) / 64);
          z++
        ) {
          if (
            grid
              .get(x + "," + z)
              ?.some(
                (f) =>
                  !("rings" in f) &&
                  !f.water &&
                  gap(q, f.a, f.b) < f.r + r + 0.15,
              )
          )
            shared = true;
        }
      if (!shared) break;
      length += dist;
    }
    return length;
  }
  const grid = spatial(city);
  const entry = landing(line),
    exit = landing(line.slice().reverse());
  const ramp = Math.min(
    (total - entry - exit) * 0.45,
    type === "footbridge" ? rise * 2 : Math.max(30, rise * 14),
  );
  if (raised && type !== "footbridge" && (1.5 * rise) / ramp > 0.18)
    fail("GRADE", "Ramps too steep. Increase span or lower elevation.");
  let along = 0,
    nextPier = Math.max(20, Math.min(40, total / 4));
  const spacing = nextPier;
  for (let i = 0; i < line.length; i++) {
    const p = line[i],
      prev = line[i - 1],
      next = line[i + 1];
    if (prev) along += Math.hypot(p.x - prev.x, p.z - prev.z);
    if (prev && next && type !== "road_widening") {
      const u = new Vector2(p.x - prev.x, p.z - prev.z),
        v = new Vector2(next.x - p.x, next.z - p.z);
      const radius =
        (u.length() * v.length() * u.clone().add(v).length()) /
        (2 * Math.abs(u.cross(v)));
      if (radius < c.curveRadius - 0.01)
        fail(
          "RADIUS",
          "Curve too tight. Reduce minimum radius or move endpoints.",
        );
    }
    const approach = Math.max(0, Math.min(along - entry, total - along - exit));
    const t = Math.min(1, approach / (ramp || 1));
    const base = along - entry < total - along - exit ? y0 : y1;
    p.y = underground
      ? c.elevation
      : raised
        ? base +
          0.06 * (1 - t) * (1 - t) +
          (Math.max(y0, y1) + c.elevation - base) * t * t * (3 - 2 * t)
        : ground + 0.145;
    const q: Point = [p.x, p.z],
      r = c.width / 2 + 0.15;
    let blocked = false;
    for (
      let x = Math.floor((p.x - r) / 64);
      x <= Math.floor((p.x + r) / 64);
      x++
    )
      for (
        let z = Math.floor((p.z - r) / 64);
        z <= Math.floor((p.z + r) / 64);
        z++
      ) {
        for (const f of grid.get(x + "," + z) ?? []) {
          if ("rings" in f) {
            if (!checkCollision(q, f, r)) continue;
            if (f.source === "water") water = true;
            else {
              blocked = true;
              if (!underground && p.y - 0.7 < f.height)
                fail(
                  "BUILDING",
                  "Alignment intersects " +
                    (f.name || "a building") +
                    ". Move endpoints or narrow the deck.",
                );
            }
          } else {
            const dist = gap(q, f.a, f.b) - f.r;
            if (f.water) {
              if (dist <= r) water = true;
              continue;
            }
            if (dist < 1.6) blocked = true;
            if (
              raised &&
              dist < r &&
              approach > (type === "footbridge" ? Math.max(10, r + f.r) : 2) &&
              Math.abs(f.y - p.y) < 4.7
            )
              fail(
                "CLEARANCE",
                "Insufficient clearance above an existing crossing.",
              );
          }
        }
      }
    if (
      raised &&
      along >= nextPier &&
      total - along > 12 &&
      !blocked &&
      !built.some(
        (old) =>
          !utility(old.type) &&
          old.geometry.centerline.some(
            (q) =>
              q.y < p.y &&
              Math.hypot(q.x - p.x, q.z - p.z) < old.config.width / 2 + 1.6,
          ),
      ) &&
      p.y > 1.6
    ) {
      piers.push(p);
      nextPier = along + spacing;
    }
  }
  if (water && !raised && !underground && type !== "road_widening")
    fail("WATER", "Use a bridge for a water crossing.");
  if (
    raised &&
    total > 50 &&
    (!piers.length ||
      total - exit - nextPier + spacing > 80 ||
      piers.some(
        (p, i) => p.distanceTo(piers[i - 1] ?? line[0]) > 80 + (i ? 0 : entry),
      ))
  )
    fail(
      "PIERS",
      "Insufficient clear pier locations. Move the span away from existing roads.",
    );
  for (const old of built) {
    const otherUtility = utility(old.type);
    if (otherUtility !== underground) continue;
    if (
      !underground &&
      old.geometry.supports.some((q) =>
        line.some(
          (p) =>
            p.y < q.y && Math.hypot(q.x - p.x, q.z - p.z) < c.width / 2 + 1.6,
        ),
      )
    )
      fail("SUPPORT", "Alignment intersects a confirmed support column.");
    const separation = (old.config.width + c.width) / 2;
    if (
      line.some(
        (p, i) =>
          i > 2 &&
          i < line.length - 3 &&
          old.geometry.centerline.some(
            (q) =>
              Math.abs(p.y - q.y) < (underground ? separation : 4.7) &&
              Math.hypot(p.x - q.x, p.z - q.z) < separation,
          ),
      )
    )
      fail("OVERLAP", "Alignment overlaps an existing proposal.");
  }
  return result();
}
