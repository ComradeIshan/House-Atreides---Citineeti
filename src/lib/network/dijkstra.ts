import type { RoadEdge, WardId } from "../engine/types";

export const INDIAN_BPR_ALPHA = 0.35;
export const INDIAN_BPR_BETA = 3.2;

export function effectiveCapacity(nominalCap: number, health: number): number {
  const clampedHealth = Math.max(0, Math.min(100, health));
  return Math.max(nominalCap * (0.55 + 0.45 * (clampedHealth / 100)), 1);
}

export function bprDelayMinutes(
  t0: number,
  volume: number,
  nominalCapacity: number,
  health: number,
  alpha = INDIAN_BPR_ALPHA,
  beta = INDIAN_BPR_BETA,
): number {
  const effCap = effectiveCapacity(nominalCapacity, health);
  const ratio = Math.max(0, volume / effCap);
  return t0 * (1 + alpha * Math.pow(ratio, beta));
}

export interface WeightedEdge extends RoadEdge {
  weightMinutes: number;
}

export function dijkstraFromSource(
  nodes: WardId[],
  edges: WeightedEdge[],
  src: WardId,
): Record<WardId, number> {
  const dist = Object.fromEntries(nodes.map((n) => [n, Infinity])) as Record<
    WardId,
    number
  >;
  const visited = new Set<WardId>();
  dist[src] = 0;

  while (visited.size < nodes.length) {
    let current: WardId | null = null;
    for (const node of nodes) {
      if (
        !visited.has(node) &&
        (current === null || dist[node] < dist[current])
      ) {
        current = node;
      }
    }
    if (current === null || dist[current] === Infinity) break;
    visited.add(current);

    for (const edge of edges) {
      if (edge.from !== current) continue;
      const alt = dist[current] + edge.weightMinutes;
      if (alt < dist[edge.to]) {
        dist[edge.to] = alt;
      }
    }
  }
  return dist;
}
export function allPairsShortestPaths(
  nodes: WardId[],
  edges: WeightedEdge[],
): { matrix: Record<WardId, Record<WardId, number>>; averageMin: number } {
  const matrix = {} as Record<WardId, Record<WardId, number>>;
  let sum = 0;
  let count = 0;

  for (const src of nodes) {
    matrix[src] = dijkstraFromSource(nodes, edges, src);
    for (const dst of nodes) {
      if (src !== dst && Number.isFinite(matrix[src][dst])) {
        sum += matrix[src][dst];
        count += 1;
      }
    }
  }

  return {
    matrix,
    averageMin: count > 0 ? sum / count : 0,
  };
}
