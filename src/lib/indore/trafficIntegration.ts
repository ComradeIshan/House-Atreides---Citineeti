import { component, type Graph, type Edge } from "./network";
import type { Point, Way } from "./geo";
import type { Vehicle } from "./sim";
import type { ProposedInfrastructure } from "./constructionTypes";

// Only proposal arrays change. Existing edges retain their indices for density overlays.
export function integrateIntoNetwork(
  g: Graph,
  items: ProposedInfrastructure[],
  settings = { capacity: 900, speed: 50 },
): Graph {
  const points = g.points.slice(),
    edges = g.edges.slice();
  for (const p of items) {
    const { lanes } = p.config;
    if (p.type === "road_widening") {
      for (const i of p.widened) {
        const e = edges[i];
        edges[i] = {
          ...e,
          lanes,
          surfaceY: p.geometry.centerline[0].y,
          capacity: (e.capacity * lanes) / e.lanes,
        };
      }
      continue;
    }
    if (!["road", "flyover", "bridge"].includes(p.type)) continue;
    const line = p.geometry.centerline;
    const path: Point[] = line.map((v) => [v.x, v.z]);
    const way: Way = {
      id: p.id,
      path,
      t: {
        highway: "primary",
        name: "Proposed " + p.type,
        lanes: String(lanes),
        oneway: lanes === 1 ? "yes" : "no",
        ...(p.type === "road" ? {} : { bridge: "yes" }),
      },
    };
    // Split at roughly 40 m, preserving every surface sample inside each edge.
    let from = p.start,
      begin = 0,
      length = 0;
    for (let i = 1; i < line.length; i++) {
      length += line[i].distanceTo(line[i - 1]);
      const last = i === line.length - 1;
      if (!last && (length < 40 || line[i].distanceTo(line.at(-1)!) < 15))
        continue;
      const to = last ? p.end : points.push(path[i]) - 1;
      const alignment = line.slice(begin, i + 1);
      const link = {
        way,
        segment: begin,
        lanes,
        length,
        speed: settings.speed,
        capacity: settings.capacity * Math.max(1, lanes / 2),
      };
      edges.push({ ...link, from, to, alignment });
      if (lanes > 1)
        edges.push({
          ...link,
          from: to,
          to: from,
          alignment: alignment.slice().reverse(),
        });
      begin = i;
      from = to;
      length = 0;
    }
  }
  const original = new Set(g.core);
  const added = component(points.length, edges).filter((i) => !original.has(i));
  return { edges, points, core: g.core.concat(added) };
}

// Distance along the mesh, including slope. No vector allocations in the tick.
export function updateVehicleElevation(v: Vehicle, edge: Edge) {
  const path = edge.alignment!;
  let s = Math.max(0, v.s);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      len = a.distanceTo(b);
    if (s > len && i < path.length - 1) {
      s -= len;
      continue;
    }
    const t = Math.min(1, s / (len || 1)),
      dx = b.x - a.x,
      dz = b.z - a.z,
      run = Math.hypot(dx, dz) || 1;
    const off = v.laneOffset / run;
    v.x = a.x + dx * t + dz * off;
    v.z = a.z + dz * t - dx * off;
    v.y = a.y + (b.y - a.y) * t;
    v.heading = Math.atan2(dx, dz);
    v.pitch = -Math.atan2(b.y - a.y, run);
    return;
  }
}
