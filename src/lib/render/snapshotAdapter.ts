import { getMapProfile, type MapId } from "../../data/maps";
import { screenBridgeAlignment } from "../engine/guardrails";
import { clamp } from "../engine/simulate";
import type {
  AgencyZone,
  ChoroplethLens,
  CityRenderSnapshot,
  CityState,
  PolicyVector,
  ShockEvent,
  WardConfig,
} from "../engine/types";
import { assignTrafficNetwork } from "../network/assign";

export function buildCityRenderSnapshot(
  state: CityState,
  policy: PolicyVector,
  activeLens: ChoroplethLens,
  activeShock: ShockEvent = {},
  mapId: MapId = "city",
): CityRenderSnapshot {
  const profile = getMapProfile(mapId);
  const hasBridge = policy.bridgeW3W2 || policy.bridgeSite !== "none";
  const site =
    policy.bridgeSite !== "none"
      ? policy.bridgeSite
      : hasBridge
        ? "siteA"
        : "none";
  const alignment = screenBridgeAlignment(site, mapId);
  const bridgeOpenYear = site === "siteB" ? 4 : 3;
  const bridgeActive =
    hasBridge &&
    state.year >= bridgeOpenYear &&
    alignment.preGadStatus !== "BLOCKED_CLASH";
  const drainActive = policy.floodDrainCr > 0 && state.year >= 2;
  const effFlood = (activeShock.floodW5 ?? 0) * (drainActive ? profile.economy.drainMitigation : 1.0);

  const network = assignTrafficNetwork({
    bridgeSite: site,
    bridgeOperational: bridgeActive,
    widenW2Exit: policy.widenW2Exit && state.year >= 2,
    assetHealth: state.H_infra,
    effectiveFloodSeverity: effFlood,
    populationRatio: state.pop / profile.economy.popScaleRef,
    mapId,
  });

  const wards = (profile.wards as WardConfig[]).map((w) => {
    const gdpGrowthScale = Number(
      clamp((state.GDP / profile.economy.gdpScaleRef) * (0.85 + w.gdpShare), 0.75, 2.4).toFixed(2),
    );
    const popDensityNorm = Number(
      clamp((state.pop / profile.economy.popScaleRef) * (w.popShare / 0.217), 0.2, 1.0).toFixed(2),
    );
    const roadHealthNorm = Number(
      clamp(state.H_infra / 100, 0.15, 0.95).toFixed(2),
    );
    const wardYouthUr =
      w.id === "W4" ? state.U_youth * 100 * 1.25 : state.U_youth * 100 * 0.92;
    const floodWaterHeightM =
      w.id === "W5"
        ? Number((effFlood * 2.4 + (drainActive ? 0 : 0.25)).toFixed(2))
        : 0;

    // Map active SlopCity-style spatial choropleth lens to [0..1]
    //intensity (0=Optimal, 1=Critical)
    let choroplethIntensity = 0.2;
    if (activeLens === "traffic") {
      const incidentVc = Math.max(
        ...network.edges
          .filter((e) => e.from === w.id || e.to === w.id)
          .map((e) => e.nominalVc),
        0.5,
      );
      choroplethIntensity = clamp((incidentVc - 0.5) / 0.95, 0, 1);
    } else if (activeLens === "youth") {
      choroplethIntensity = clamp((wardYouthUr - 8) / 16, 0, 1);
    } else if (activeLens === "flood") {
      choroplethIntensity =
        w.id === "W5"
          ? clamp(
              drainActive ? 0.22 + effFlood * 0.45 : 0.78 + effFlood * 0.22,
              0,
              1,
            )
          : 0.12;
    } else if (activeLens === "tax") {
      const taxLift = policy.taxComplianceBoost > 0 ? 0.85 : 0.35;
      choroplethIntensity = clamp(
        1 - taxLift * (w.id === "W1" || w.id === "W2" ? 1.0 : 0.65),
        0,
        1,
      );
    } else {
      choroplethIntensity = clamp(1 - state.CSI / 100, 0, 1);
    }

    return {
      id: w.id,
      name: w.name,
      gdpGrowthScale,
      populationDensityNorm: popDensityNorm,
      roadHealthNorm,
      youthUnemploymentPct: Number(wardYouthUr.toFixed(2)),
      floodWaterHeightM,
      sentimentScore: Number(state.CSI.toFixed(1)),
      choroplethIntensity: Number(choroplethIntensity.toFixed(2)),
    };
  });

  const siteAStatus: "hidden" | "under_construction" | "active" =
    site !== "siteA"
      ? "hidden"
      : state.year >= 3
        ? "active"
        : state.year >= 1
          ? "under_construction"
          : "hidden";

  const siteBStatus:
    "hidden" | "under_construction" | "active" | "clash_rejected" =
    site !== "siteB"
      ? "hidden"
      : alignment.preGadStatus === "BLOCKED_CLASH"
        ? "clash_rejected"
        : state.year >= 4
          ? "active"
          : "under_construction";

  return {
    year: state.year,
    activeLens,
    preGadStatus: alignment.preGadStatus,
    wards,
    edges: network.edges.map((e) => ({
      id: e.id,
      from: e.from,
      to: e.to,
      vcRatio: e.nominalVc,
      congestionLevel: e.congestionLevel,
      freightFlowSpeed: Number(
        clamp(1.6 - e.nominalVc * 0.85, 0.2, 1.5).toFixed(2),
      ),
      isDetour: e.isDetour,
    })),
    bridges: { siteA: siteAStatus, siteB: siteBStatus },
    agencyClashPolygons: (profile.agencyZones as AgencyZone[]).map((z) => ({
      zoneId: z.id,
      agency: z.agency,
      activeClash: alignment.clashedZoneIds.includes(z.id),
      polygonMeters: z.polygonMeters,
    })),
  };
}
