import { bprDelayMinutes } from "../network/dijkstra";
import type { Graph } from "./network";

// Positive costs. Heap entries may be stale after a shorter path is found.
export function shortest(
  g: Graph,
  out: number[][],
  cost: Float64Array,
  start: number,
  targets: Set<number>,
) {
  const dist = new Float64Array(out.length).fill(Infinity),
    prev = new Int32Array(out.length).fill(-1);
  dist[start] = 0;
  const heap = [[0, start]];
  while (heap.length && targets.size) {
    const [d, u] = heap[0],
      last = heap.pop()!;
    if (heap.length) {
      let k = 0;
      while (k * 2 + 1 < heap.length) {
        let c = k * 2 + 1;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[c][0] >= last[0]) break;
        heap[k] = heap[c];
        k = c;
      }
      heap[k] = last;
    }
    if (d !== dist[u]) continue;
    targets.delete(u);
    for (const i of out[u]) {
      const v = g.edges[i].to,
        next = d + cost[i];
      if (next >= dist[v]) continue;
      dist[v] = next;
      prev[v] = i;
      let j = heap.length;
      while (j > 0 && heap[(j - 1) >> 1][0] > next) {
        heap[j] = heap[(j - 1) >> 1];
        j = (j - 1) >> 1;
      }
      heap[j] = [next, v];
    }
  }
  return prev;
}
// Equal OD demand, loaded incrementally in simultaneous tranches.
export function assign(g: Graph, ids: number[], demand: number) {
  if (ids.length < 2 || !(demand > 0))
    throw Error("Missing demand or terminals");
  const out = g.points.map(() => [] as number[]);
  g.edges.forEach((e, i) => out[e.from].push(i));
  const flow = new Float64Array(g.edges.length),
    cost = flow.slice();
  const update = () =>
    g.edges.forEach(
      (e, i) =>
        (cost[i] = bprDelayMinutes(
          (0.06 * e.length) / e.speed,
          flow[i],
          e.capacity,
          100,
        )),
    );
  const batches = 6,
    load = demand / (ids.length * (ids.length - 1) * batches);
  for (let batch = 0; batch < batches; batch++) {
    update();
    for (const start of ids) {
      const prev = shortest(g, out, cost, start, new Set(ids));
      for (let v of ids)
        while (v !== start) {
          const i = prev[v];
          if (i < 0) throw Error("Unreachable terminal");
          flow[i] += load;
          v = g.edges[i].from;
        }
    }
  }
  update();
  const vc = flow.map((f, i) => f / g.edges[i].capacity);
  let minutes = 0,
    over = 0,
    peak = 0;
  g.edges.forEach((e, i) => {
    minutes += flow[i] * cost[i];
    if (vc[i] >= 1) over += e.length;
    if (vc[i] > vc[peak]) peak = i;
  });
  return { flow, vc, minutes: minutes / demand, over: over / 1000, peak };
}
export type Result = ReturnType<typeof assign>;
