import cityData from "../../data/city.json";
import type {
  BridgeSiteOption,
  EdgeAssignmentResult,
  NetworkAssignmentSummary,
  RoadEdge,
  WardId,
} from "../engine/types";
import {
  allPairsShortestPaths,
  bprDelayMinutes,
  effectiveCapacity,
  type WeightedEdge,
} from "./dijkstra";
const WARD_NODES: WardId[] = ["W1", "W2", "W3", "W4", "W5", "W6"];

export interface AssignmentOptions {
  bridgeSite: BridgeSiteOption;
  bridgeOperational: boolean;
  widenW2Exit: boolean;
  assetHealth: number;
  effectiveFloodSeverity?: number;
  populationRatio?: number;
}

export function assignTrafficNetwork(
  opts: AssignmentOptions,
): NetworkAssignmentSummary {
  const flood = Math.max(0, Math.min(1, opts.effectiveFloodSeverity ?? 0));
  const popScale = Math.max(0.85, opts.populationRatio ?? 1.0);
  const bridgeActive = opts.bridgeOperational && opts.bridgeSite !== "none";

  const baseEdges: RoadEdge[] = (cityData.edges as RoadEdge[]).map((edge) => {
    let volume = edge.volume * (1 + 0.35 * Math.max(0, popScale - 1));
    let capacity = edge.capacity;

    if (bridgeActive && (edge.id === "e_w3_w1" || edge.id === "e_w1_w3")) {
      // Divert 1,250 PCU/hr off congested Old Bazaar detour onto
      //direct river crossing
      volume = Math.max(400, volume - 1250);
    }

    if (edge.id === "e_w2_w1") {
      if (bridgeActive) {
        // Induced industrial freight spillover onto W2->W1 exit
        //arterial (+850 PCU/hr)
        volume += 850;
      }
      if (opts.widenW2Exit) {
        capacity = 3600;
      }
    }

    if (edge.id === "e_w1_w2" && opts.widenW2Exit) {
      capacity = 3600;
    }

    return { ...edge, volume, capacity };
  });

  if (bridgeActive) {
    const spec =
      opts.bridgeSite === "siteB"
        ? cityData.bridgeOptions.siteB
        : cityData.bridgeOptions.siteA;
    const bridgeEdges: RoadEdge[] = [
      {
        id: "e_w3_w2",
        from: "W3",
        to: "W2",
        lengthKm: spec.lengthKm,
        t0: spec.t0,
        volume: spec.assignedVolume * (1 + 0.25 * Math.max(0, popScale - 1)),
        capacity: spec.capacity,
        type: "new_bridge",
      },
      {
        id: "e_w2_w3",
        from: "W2",
        to: "W3",
        lengthKm: spec.lengthKm,
        t0: spec.t0,
        volume: spec.assignedVolume * (1 + 0.25 * Math.max(0, popScale - 1)),
        capacity: spec.capacity,
        type: "new_bridge",
      },
    ];
    baseEdges.push(...bridgeEdges);
  }

  const weightedEdges: WeightedEdge[] = [];
  const edgeResults: EdgeAssignmentResult[] = [];

  for (const edge of baseEdges) {
    const edgeHealth =
      edge.type === "lowland" || edge.type === "old_bridge"
        ? opts.assetHealth * (1 - 0.55 * flood)
        : opts.assetHealth;
    const effCap = effectiveCapacity(edge.capacity, edgeHealth);
    const travelTimeMin = bprDelayMinutes(
      edge.t0,
      edge.volume,
      edge.capacity,
      edgeHealth,
    );
    const nominalVc = edge.volume / Math.max(edge.capacity, 1);
    const effectiveVc = edge.volume / effCap;
    const congestionLevel: "emerald" | "amber" | "crimson" =
      nominalVc > 1.15 ? "crimson" : nominalVc > 0.88 ? "amber" : "emerald";

    weightedEdges.push({ ...edge, weightMinutes: travelTimeMin });
    edgeResults.push({
      id: edge.id,
      from: edge.from,
      to: edge.to,
      type: edge.type,
      volume: Number(edge.volume.toFixed(1)),
      capacity: edge.capacity,
      effectiveCapacity: Number(effCap.toFixed(1)),
      nominalVc: Number(nominalVc.toFixed(2)),
      effectiveVc: Number(effectiveVc.toFixed(2)),
      travelTimeMin: Number(travelTimeMin.toFixed(2)),
      congestionLevel,
      isDetour: edge.type === "detour" && !bridgeActive,
    });
  }

  const { matrix, averageMin } = allPairsShortestPaths(
    WARD_NODES,
    weightedEdges,
  );
  const w2Exit = edgeResults.find((e) => e.id === "e_w2_w1");

  return {
    edges: edgeResults,
    w3ToW2Min: Number(matrix.W3.W2.toFixed(2)),
    w2ToW1Min: Number(matrix.W2.W1.toFixed(2)),
    w2ToW1NominalVc: w2Exit ? w2Exit.nominalVc : 1.08,
    allPairsAvgMin: Number(averageMin.toFixed(2)),
    shortestPaths: matrix,
  };
}
