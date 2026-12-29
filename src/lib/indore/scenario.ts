import { distance } from "./geo";
import { snap, type Graph } from "./network";
export type Spec = { lanes: number; capacity: number; speed: number };
export function scenario(g: Graph, a: number, b: number, s: Spec): Graph {
  if (
    a === b ||
    !g.core.includes(a) ||
    !g.core.includes(b) ||
    ![s.lanes, s.capacity, s.speed].every((x) => Number.isFinite(x) && x > 0) ||
    !Number.isInteger(s.lanes)
  )
    throw Error("Invalid bridge");
  const path = [g.points[a], g.points[b]];
  const link = {
    ...s,
    capacity: s.lanes * s.capacity,
    length: distance(path[0], path[1]),
    segment: 0,
    way: {
      id: "proposal",
      path,
      t: { name: "Proposed bridge", bridge: "yes", highway: "primary" },
    },
  };
  return {
    ...g,
    edges: [
      ...g.edges,
      { ...link, from: a, to: b },
      { ...link, from: b, to: a },
    ],
  };
}
export function terminals(g: Graph) {
  const ids = new Set<number>();
  for (const x of [-1400, 0, 1400])
    for (const y of [-950, 0, 950]) ids.add(snap(g, [x, y], Infinity));
  ids.delete(-1);
  return [...ids];
}
