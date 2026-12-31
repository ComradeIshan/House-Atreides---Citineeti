import * as T from "three";
import { distance, type City, type Point } from "./geo";
import type { Graph } from "./network";
import type { Result } from "./traffic";
import { bprDelayMinutes } from "../network/dijkstra";
import {
  type BridgeSuggestion,
  type CongestionPoint,
  type ConnectivityGap,
  type InfrastructureConstructionType,
  type Suggestion,
} from "./constructionTypes";

const PRIORITY_COLORS: Record<Suggestion["priority"], number> = {
  high: 0xd93829,
  medium: 0xe68a19,
  low: 0x168474,
};

const TYPE_ELEVATION: Record<InfrastructureConstructionType, number> = {
  bridge: 7.5,
  flyover: 8.5,
  footbridge: 6.5,
  road: 2.2,
  road_widening: 2.0,
  pipeline: 1.4,
  drainage: 1.4,
};

function priorityFromScore(score: number): Suggestion["priority"] {
  if (score >= 70) return "high";
  if (score >= 42) return "medium";
  return "low";
}

function edgeDelayMinutes(graph: Graph, edgeIndex: number, vcRatio: number): number {
  const e = graph.edges[edgeIndex];
  const freeFlow = (0.06 * e.length) / Math.max(1, e.speed);
  const flow = vcRatio * e.capacity;
  return Math.max(0, bprDelayMinutes(freeFlow, flow, e.capacity, 100) - freeFlow);
}

/** Identify congested road links ranked by Volume/Capacity ratio. */
export function analyzeCongestion(
  graph: Graph,
  traffic: Result,
  minVc = 0.65,
  limit = 12,
): CongestionPoint[] {
  const points: CongestionPoint[] = [];
  for (let i = 0; i < graph.edges.length; i++) {
    const vcRatio = traffic.vc[i] ?? 0;
    if (vcRatio < minVc) continue;
    points.push({
      edgeIndex: i,
      vcRatio,
      avgDelay: edgeDelayMinutes(graph, i, vcRatio),
    });
  }
  points.sort((a, b) => b.vcRatio - a.vcRatio || b.avgDelay - a.avgDelay);
  return points.slice(0, limit);
}

/**
 * Sample major road vertices to detect connectivity gaps where the actual graph
 * shortest-path distance greatly exceeds straight-line distance.
 */
export function findGaps(
  graph: Graph,
  limit = 6,
  minDetourRatio = 1.65,
): ConnectivityGap[] {
  const coreSet = new Set(graph.core);
  const degree = new Map<number, number>();
  const majorSet = new Set<number>();
  const adj: number[][] = Array.from({ length: graph.points.length }, () => []);

  for (let i = 0; i < graph.edges.length; i++) {
    const e = graph.edges[i];
    if (!coreSet.has(e.from) || !coreSet.has(e.to)) continue;
    adj[e.from].push(i);
    degree.set(e.from, (degree.get(e.from) ?? 0) + 1);
    if (/^(primary|secondary|tertiary)/.test(e.way.t.highway ?? "")) {
      majorSet.add(e.from);
      majorSet.add(e.to);
    }
  }

  // Pick a spatially distributed sample of major nodes (max 18) to stay lightweight.
  const candidates = [...majorSet].filter((id) => (degree.get(id) ?? 0) >= 2);
  const sample: number[] = [];
  const minSampleSpacing = 260;
  for (const id of candidates) {
    const p = graph.points[id];
    if (sample.every((other) => distance(p, graph.points[other]) >= minSampleSpacing)) {
      sample.push(id);
      if (sample.length >= 18) break;
    }
  }

  const gaps: ConnectivityGap[] = [];
  const dist = new Float64Array(graph.points.length);

  for (let si = 0; si < sample.length; si++) {
    const src = sample[si];
    dist.fill(Infinity);
    dist[src] = 0;
    const heap: [number, number][] = [[0, src]];
    while (heap.length) {
      const [d, u] = heap[0];
      const last = heap.pop()!;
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
      for (const ei of adj[u]) {
        const e = graph.edges[ei];
        const nd = d + e.length;
        if (nd < dist[e.to]) {
          dist[e.to] = nd;
          let j = heap.length;
          while (j > 0 && heap[(j - 1) >> 1][0] > nd) {
            heap[j] = heap[(j - 1) >> 1];
            j = (j - 1) >> 1;
          }
          heap[j] = [nd, e.to];
        }
      }
    }

    for (let ti = si + 1; ti < sample.length; ti++) {
      const dst = sample[ti];
      const direct = distance(graph.points[src], graph.points[dst]);
      const pathLen = dist[dst];
      if (!Number.isFinite(pathLen) || direct < 120 || direct > 900) continue;
      const ratio = pathLen / direct;
      if (ratio >= minDetourRatio) {
        gaps.push({
          area1: src,
          area2: dst,
          detourLength: Math.round(pathLen - direct),
          directDistance: Math.round(direct),
          startVertex: src,
          endVertex: dst,
        });
      }
    }
  }

  gaps.sort((a, b) => b.detourLength - a.detourLength);
  return gaps.slice(0, limit);
}

/** Suggest bridges across mapped waterways where detours or corridors warrant a link. */
export function suggestBridges(
  graph: Graph,
  city: City,
  traffic?: Result,
  limit = 2,
): BridgeSuggestion[] {
  const coreSet = new Set(graph.core);
  const waterPoints: Point[] = [];
  for (const w of city.ways) {
    if (!w.t.waterway) continue;
    for (let i = 0; i < w.path.length; i += Math.max(1, Math.floor(w.path.length / 8))) {
      waterPoints.push(w.path[i]);
    }
  }
  if (!waterPoints.length) return [];

  const majorVerts = new Set<number>();
  const incidentVc = new Map<number, number>();
  graph.edges.forEach((e, i) => {
    if (!coreSet.has(e.from) || !coreSet.has(e.to)) return;
    if (/^(primary|secondary|tertiary)/.test(e.way.t.highway ?? "")) {
      majorVerts.add(e.from);
      majorVerts.add(e.to);
    }
    const vc = traffic?.vc[i] ?? 0;
    if (vc > (incidentVc.get(e.from) ?? 0)) incidentVc.set(e.from, vc);
    if (vc > (incidentVc.get(e.to) ?? 0)) incidentVc.set(e.to, vc);
  });

  const majorList = [...majorVerts];
  const results: BridgeSuggestion[] = [];
  const usedPairs = new Set<string>();

  for (const center of waterPoints) {
    if (results.length >= limit) break;
    const near = majorList.filter((id) => distance(graph.points[id], center) <= 210);
    if (near.length < 2) continue;

    let bestPair: { a: number; b: number; span: number; score: number } | null = null;
    for (let i = 0; i < Math.min(near.length, 24); i++) {
      const a = near[i];
      const pa = graph.points[a];
      for (let j = i + 1; j < Math.min(near.length, 24); j++) {
        const b = near[j];
        const pb = graph.points[b];
        const span = distance(pa, pb);
        if (span < 95 || span > 340) continue;
        const mid: Point = [(pa[0] + pb[0]) * 0.5, (pa[1] + pb[1]) * 0.5];
        const midDist = distance(mid, center);
        if (midDist > 85) continue;
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        if (usedPairs.has(key)) continue;
        const vcBonus = Math.min(40, ((incidentVc.get(a) ?? 0) + (incidentVc.get(b) ?? 0)) * 20);
        const score = Math.round(58 + vcBonus + Math.max(0, 80 - midDist) * 0.25);
        if (!bestPair || score > bestPair.score) {
          bestPair = { a, b, span, score };
        }
      }
    }

    if (bestPair) {
      usedPairs.add(
        bestPair.a < bestPair.b
          ? `${bestPair.a}-${bestPair.b}`
          : `${bestPair.b}-${bestPair.a}`,
      );
      const shortcutLength = Math.round(bestPair.span * 1.45);
      const savedMin = Math.max(0.8, (shortcutLength / 650) * 1.5).toFixed(1);
      results.push({
        id: `sug-bridge-${bestPair.a}-${bestPair.b}`,
        type: "bridge",
        startVertex: bestPair.a,
        endVertex: bestPair.b,
        crossesWater: true,
        shortcutLength,
        score: bestPair.score,
        priority: priorityFromScore(bestPair.score),
        reason: `Creates a ${Math.round(bestPair.span)} m river crossing linking two arterial approaches.`,
        estimatedImprovement: `Saves ~${savedMin} min cross-corridor travel`,
      });
    }
  }
  return results;
}

/** Suggest grade-separated flyovers over congested arterial junctions. */
export function suggestFlyovers(
  graph: Graph,
  traffic: Result,
  limit = 2,
): Suggestion[] {
  const coreSet = new Set(graph.core);
  const nodeScore = new Map<number, { vcSum: number; deg: number; maxEdge: number }>();

  for (let i = 0; i < graph.edges.length; i++) {
    const e = graph.edges[i];
    if (!coreSet.has(e.from) || !coreSet.has(e.to)) continue;
    const vc = traffic.vc[i] ?? 0;
    for (const v of [e.from, e.to]) {
      const cur = nodeScore.get(v) ?? { vcSum: 0, deg: 0, maxEdge: i };
      cur.vcSum += vc;
      cur.deg += 1;
      if (vc > (traffic.vc[cur.maxEdge] ?? 0)) cur.maxEdge = i;
      nodeScore.set(v, cur);
    }
  }

  const hotNodes = [...nodeScore.entries()]
    .filter(([, s]) => s.deg >= 4 && s.vcSum >= 1.2)
    .sort((a, b) => b[1].vcSum - a[1].vcSum)
    .slice(0, 12);

  const suggestions: Suggestion[] = [];
  const used = new Set<number>();

  for (const [node, stats] of hotNodes) {
    if (suggestions.length >= limit) break;
    if (used.has(node)) continue;
    const np = graph.points[node];
    // Find two distinct connected arterial vertices ~140-320 m apart spanning this junction.
    let start = -1;
    let end = -1;
    let bestSpan = Infinity;

    const candidates = graph.core.filter((id) => {
      const d = distance(graph.points[id], np);
      return id !== node && d >= 80 && d <= 200;
    });
    for (let i = 0; i < Math.min(candidates.length, 20); i++) {
      const a = candidates[i];
      const pa = graph.points[a];
      const va = [pa[0] - np[0], pa[1] - np[1]];
      const la = Math.hypot(va[0], va[1]) || 1;
      for (let j = i + 1; j < Math.min(candidates.length, 20); j++) {
        const b = candidates[j];
        const pb = graph.points[b];
        const vb = [pb[0] - np[0], pb[1] - np[1]];
        const lb = Math.hypot(vb[0], vb[1]) || 1;
        const cos = (va[0] * vb[0] + va[1] * vb[1]) / (la * lb);
        if (cos > -0.65) continue; // Prefer nearly opposite sides across junction
        const span = distance(pa, pb);
        if (span >= 140 && span < bestSpan) {
          bestSpan = span;
          start = a;
          end = b;
        }
      }
    }

    if (start >= 0 && end >= 0) {
      used.add(node);
      used.add(start);
      used.add(end);
      const avgVc = stats.vcSum / Math.max(1, stats.deg);
      const score = Math.min(98, Math.round(52 + avgVc * 36));
      const delayCut = Math.min(35, Math.max(12, Math.round(avgVc * 22)));
      suggestions.push({
        id: `sug-flyover-${start}-${end}`,
        type: "flyover",
        startVertex: start,
        endVertex: end,
        score,
        priority: priorityFromScore(score),
        reason: `Grade-separates a congested junction (avg V/C ${avgVc.toFixed(2)}, ${stats.deg} links).`,
        estimatedImprovement: `Cuts junction delay by ~${delayCut}%`,
      });
    }
  }

  return suggestions;
}

/** Suggest widening for congested ground-level road segments with fewer than 6 lanes. */
export function suggestRoadWidening(
  graph: Graph,
  traffic: Result,
  limit = 2,
): Suggestion[] {
  const congested = analyzeCongestion(graph, traffic, 0.72, 20);
  const suggestions: Suggestion[] = [];
  const seenWays = new Set<string>();

  for (const cp of congested) {
    if (suggestions.length >= limit) break;
    const e = graph.edges[cp.edgeIndex];
    if (e.lanes >= 6 || seenWays.has(e.way.id)) continue;
    if (e.length < 30) continue;
    seenWays.add(e.way.id);
    const nextLanes = Math.min(6, e.lanes + 2);
    const score = Math.min(92, Math.round(45 + cp.vcRatio * 34));
    const capGain = Math.round(((nextLanes - e.lanes) / e.lanes) * 100);
    const name = e.way.t.name || "arterial segment";
    suggestions.push({
      id: `sug-widen-${e.from}-${e.to}`,
      type: "road_widening",
      startVertex: e.from,
      endVertex: e.to,
      widenedLanes: nextLanes,
      score,
      priority: priorityFromScore(score),
      reason: `High demand on ${name} (V/C ${cp.vcRatio.toFixed(2)}); expand ${e.lanes} → ${nextLanes} lanes.`,
      estimatedImprovement: `Adds +${capGain}% corridor capacity`,
    });
  }
  return suggestions;
}

/** Suggest underground pipeline & drainage corridors plus pedestrian footbridge. */
export function suggestSupportingInfrastructure(
  graph: Graph,
  city: City,
  traffic: Result,
): Suggestion[] {
  const out: Suggestion[] = [];
  const coreSet = new Set(graph.core);

  // Drainage along mapped waterway or W5 riverside low-lying corridor
  const waterWay = city.ways.find((w) => w.t.waterway);
  if (waterWay && waterWay.path.length >= 2) {
    const aRef = waterWay.path[0];
    const bRef = waterWay.path[waterWay.path.length - 1];
    let bestA = -1,
      bestB = -1,
      da = Infinity,
      db = Infinity;
    for (const id of graph.core) {
      const p = graph.points[id];
      const d1 = distance(p, aRef);
      const d2 = distance(p, bRef);
      if (d1 < da) {
        da = d1;
        bestA = id;
      }
      if (d2 < db) {
        db = d2;
        bestB = id;
      }
    }
    if (bestA >= 0 && bestB >= 0 && bestA !== bestB && distance(graph.points[bestA], graph.points[bestB]) >= 60) {
      out.push({
        id: `sug-drainage-${bestA}-${bestB}`,
        type: "drainage",
        startVertex: bestA,
        endVertex: bestB,
        score: 64,
        priority: "medium",
        reason: "Parallel stormwater drainage along the mapped river corridor reduces monsoon waterlogging.",
        estimatedImprovement: "Reduces flood bottleneck risk in W5",
      });
    }
  }

  // Water/utility pipeline linking a high-demand arterial corridor
  const topEdgeIdx = traffic.peak;
  const peakEdge = graph.edges[topEdgeIdx];
  if (peakEdge && coreSet.has(peakEdge.from)) {
    const start = peakEdge.from;
    const sp = graph.points[start];
    let end = -1;
    let bestScore = Infinity;
    for (const id of graph.core) {
      if (id === start) continue;
      const d = distance(sp, graph.points[id]);
      if (d >= 180 && d <= 420 && Math.abs(d - 280) < bestScore) {
        bestScore = Math.abs(d - 280);
        end = id;
      }
    }
    if (end >= 0) {
      out.push({
        id: `sug-pipeline-${start}-${end}`,
        type: "pipeline",
        startVertex: start,
        endVertex: end,
        score: 48,
        priority: "medium",
        reason: "Sub-surface water/utility trunk aligned beneath an existing arterial corridor.",
        estimatedImprovement: "Zero surface traffic disruption post-build",
      });
    }
  }

  // Pedestrian footbridge over the highest V/C primary/secondary crossing
  const hot = analyzeCongestion(graph, traffic, 0.5, 10);
  for (const cp of hot) {
    const e = graph.edges[cp.edgeIndex];
    if (!/^(primary|secondary|tertiary)/.test(e.way.t.highway ?? "")) continue;
    if (e.length < 35) continue;
    out.push({
      id: `sug-footbridge-${e.from}-${e.to}`,
      type: "footbridge",
      startVertex: e.from,
      endVertex: e.to,
      score: Math.min(82, Math.round(40 + cp.vcRatio * 28)),
      priority: cp.vcRatio >= 0.9 ? "high" : "medium",
      reason: `High vehicular flow (V/C ${cp.vcRatio.toFixed(2)}) creates pedestrian crossing conflict.`,
      estimatedImprovement: "Separates pedestrians from peak traffic",
    });
    break;
  }

  return out;
}

/** Rank suggestions deterministically by heuristic priority score. */
export function rankSuggestions(suggestions: Suggestion[]): Suggestion[] {
  const seen = new Set<string>();
  const unique: Suggestion[] = [];
  for (const s of suggestions) {
    const key = `${s.type}:${Math.min(s.startVertex, s.endVertex)}-${Math.max(s.startVertex, s.endVertex)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(s);
  }
  return unique.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
}

/** Build a lightweight 3D highlight group for one suggestion using shared materials. */
export function highlightSuggestion(
  scene: T.Scene | null,
  suggestion: Suggestion,
  graph: Graph,
  materialPool?: Map<string, T.MeshStandardMaterial>,
): T.Group {
  const group = new T.Group();
  group.name = `suggestion-${suggestion.id}`;
  const a = graph.points[suggestion.startVertex];
  const b = graph.points[suggestion.endVertex];
  if (!a || !b) return group;

  const y = TYPE_ELEVATION[suggestion.type] ?? 4;
  const color = PRIORITY_COLORS[suggestion.priority];
  const matKey = `sug:${color}`;
  let mat = materialPool?.get(matKey);
  if (!mat) {
    mat = new T.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    });
    mat.userData.poolKey = matKey;
    if (materialPool) materialPool.set(matKey, mat);
  }

  const p0 = new T.Vector3(a[0], y, a[1]);
  const p2 = new T.Vector3(b[0], y, b[1]);
  const mid = new T.Vector3((a[0] + b[0]) * 0.5, y + 6, (a[1] + b[1]) * 0.5);
  const curve = new T.QuadraticBezierCurve3(p0, mid, p2);
  const tube = new T.Mesh(new T.TubeGeometry(curve, 20, 2.2, 6, false), mat);
  tube.renderOrder = 200;
  group.add(tube);

  const markerGeo = new T.CylinderGeometry(3.2, 3.2, y + 8, 8);
  const markers = new T.InstancedMesh(markerGeo, mat, 2);
  markers.renderOrder = 201;
  const m = new T.Matrix4();
  m.makeTranslation(a[0], (y + 8) * 0.5, a[1]);
  markers.setMatrixAt(0, m);
  m.makeTranslation(b[0], (y + 8) * 0.5, b[1]);
  markers.setMatrixAt(1, m);
  group.add(markers);

  if (scene) scene.add(group);
  return group;
}

/** Dispose all geometry/instanced buffers in a suggestion highlight group. */
export function disposeSuggestionHighlights(
  root: T.Group,
  sharedPool?: Map<string, T.MeshStandardMaterial>,
  preservePooledMaterials = false,
) {
  root.removeFromParent();
  const mats = new Set<T.Material>();
  root.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      if (o instanceof T.InstancedMesh) o.dispose();
      mats.add(o.material);
    }
  });
  mats.forEach((m) => {
    if ((preservePooledMaterials || sharedPool) && m.userData.poolKey) return;
    m.dispose();
  });
  if (sharedPool && !preservePooledMaterials) {
    sharedPool.forEach((m) => m.dispose());
    sharedPool.clear();
  }
}

export class SuggestionEngine {
  constructor(
    private graph: Graph,
    private city: City,
  ) {}

  analyze(traffic: Result): {
    congestion: CongestionPoint[];
    gaps: ConnectivityGap[];
    suggestions: Suggestion[];
  } {
    const congestion = analyzeCongestion(this.graph, traffic);
    const gaps = findGaps(this.graph);
    const bridges = suggestBridges(this.graph, this.city, traffic, 2);
    const flyovers = suggestFlyovers(this.graph, traffic, 2);
    const widenings = suggestRoadWidening(this.graph, traffic, 2);
    const supporting = suggestSupportingInfrastructure(this.graph, this.city, traffic);

    const gapRoads: Suggestion[] = gaps.slice(0, 1).map((gap) => {
      const savedMin = Math.max(0.5, (gap.detourLength / 700) * 1.4).toFixed(1);
      const score = Math.min(88, Math.round(44 + gap.detourLength / 18));
      return {
        id: `sug-road-${gap.startVertex}-${gap.endVertex}`,
        type: "road",
        startVertex: gap.startVertex,
        endVertex: gap.endVertex,
        score,
        priority: priorityFromScore(score),
        reason: `Closes a ${gap.detourLength} m detour gap between two major corridors.`,
        estimatedImprovement: `Reduces avg. detour time by ~${savedMin} min`,
      };
    });

    const suggestions = rankSuggestions([
      ...bridges,
      ...flyovers,
      ...widenings,
      ...gapRoads,
      ...supporting,
    ]).slice(0, 8);

    return { congestion, gaps, suggestions };
  }

  suggest(traffic: Result): Suggestion[] {
    return this.analyze(traffic).suggestions;
  }
}
