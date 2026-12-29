import { getMapProfile, type MapId } from "../../data/maps";
import { clamp } from "./simulate";
import type { CityState, PainPointItem, PolicyVector } from "./types";

function scorePainPointsAtState(
  state: CityState,
  policy: PolicyVector,
  mapId: MapId = "city",
): Omit<PainPointItem, "rank" | "deltaFromPrevYear" | "trend">[] {
  const profile = getMapProfile(mapId);
  const pl = profile.painLabels;
  const t = state.year;
  const hasBridge = policy.bridgeW3W2 || policy.bridgeSite !== "none";
  const bridgeOpenYear = policy.bridgeSite === "siteB" ? 4 : 3;
  const bridgeActive = hasBridge && t >= bridgeOpenYear;
  const widenActive = policy.widenW2Exit && t >= 2;
  const drainActive = policy.floodDrainCr > 0 && t >= 2;
  const w2Vc = bridgeActive && widenActive ? 0.99 : bridgeActive ? 1.42 : 1.08;

  return [
    {
      id: "W3_W2_FREIGHT_DETOUR",
      title: pl.W3_W2_FREIGHT_DETOUR.title,
      wardTag: "W3 ↔ W2",
      severity: Number(
        clamp(
          ((state.C_freight - profile.economy.baseFreightIndex * 0.5) / 1.25) *
            (bridgeActive ? 0.28 : 1.0),
          8,
          99,
        ).toFixed(1),
      ),
      metricSnapshot: `Freight Index ${state.C_freight.toFixed(1)} (${
        bridgeActive ? "Direct Bridge Active" : "Detour Active"
      })`,
      recommendedActionTag: pl.W3_W2_FREIGHT_DETOUR.action,
    },
    {
      id: "W4_YOUTH_JOBLESSNESS",
      title: pl.W4_YOUTH_JOBLESSNESS.title,
      wardTag: profile.wards[3].id + " Campus",
      severity: Number(
        clamp(((state.U_youth - 0.06) / 0.14) * 88, 10, 99).toFixed(1),
      ),
      metricSnapshot: `Youth UR ${(state.U_youth * 100).toFixed(2)}% | K_skill ${state.K_skill.toFixed(2)}`,
      recommendedActionTag: pl.W4_YOUTH_JOBLESSNESS.action,
    },
    {
      id: "W5_MONSOON_EXPOSURE",
      title: pl.W5_MONSOON_EXPOSURE.title,
      wardTag: profile.guidelines.floodLabel.split(" ").slice(0, 2).join(" "),
      severity: Number(
        clamp(
          (drainActive ? 22 : 76) + Math.max(0, (70 - state.H_infra) * 0.45),
          10,
          99,
        ).toFixed(1),
      ),
      metricSnapshot: drainActive
        ? "Protection Active (-72% Surge Damage)"
        : profile.guidelines.floodRiskNote,
      recommendedActionTag: pl.W5_MONSOON_EXPOSURE.action,
    },
    {
      id: "W2_EXIT_SPILLOVER",
      title: pl.W2_EXIT_SPILLOVER.title,
      wardTag: "W2 → W1",
      severity: Number(clamp((w2Vc - 0.75) * 135, 12, 99).toFixed(1)),
      metricSnapshot: `Exit Arterial Load V/C = ${w2Vc.toFixed(2)} (${
        w2Vc > 1.15 ? "Jammed" : "Manageable"
      })`,
      recommendedActionTag: pl.W2_EXIT_SPILLOVER.action,
    },
    {
      id: "MAINTENANCE_BACKLOG",
      title: pl.MAINTENANCE_BACKLOG.title,
      wardTag: profile.shortName + "wide",
      severity: Number(
        clamp(
          state.backlog * 0.65 + Math.max(0, (70 - state.H_infra) * 1.15),
          5,
          99,
        ).toFixed(1),
      ),
      metricSnapshot: `Asset Health ${state.H_infra.toFixed(1)}/100 | Backlog ₹${state.backlog.toFixed(1)} Cr`,
      recommendedActionTag: pl.MAINTENANCE_BACKLOG.action,
    },
    {
      id: "W6_PERI_URBAN_STRAIN",
      title: pl.W6_PERI_URBAN_STRAIN.title,
      wardTag: "W6 Corridor",
      severity: Number(
        clamp(
          18 +
            Math.max(0, (state.pop / profile.economy.popScaleRef - 1) * 240) +
            Math.max(0, (state.rho_cap - 0.72) * 45),
          10,
          99,
        ).toFixed(1),
      ),
      metricSnapshot: `Pop ${Math.round(state.pop).toLocaleString("en-IN")} | Network V/C ${state.rho_cap.toFixed(2)}`,
      recommendedActionTag: pl.W6_PERI_URBAN_STRAIN.action,
    },
  ];
}

export function getTemporalPainPoints(
  history: CityState[],
  policy: PolicyVector,
  year: number,
  topN = 4,
  mapId: MapId = "city",
): PainPointItem[] {
  const idx = clamp(Math.round(year), 0, history.length - 1);
  const current = scorePainPointsAtState(history[idx], policy, mapId);
  const prevScores = new Map(
    scorePainPointsAtState(history[Math.max(0, idx - 1)], policy, mapId).map(
      (p) => [p.id, p.severity],
    ),
  );

  return current
    .map((item) => {
      const prev = prevScores.get(item.id) ?? item.severity;
      const delta = Number((item.severity - prev).toFixed(1));
      const trend: "rising" | "falling" | "stable" =
        delta > 1.5 ? "rising" : delta < -1.5 ? "falling" : "stable";
      return { ...item, rank: 0, deltaFromPrevYear: delta, trend };
    })
    .sort((a, b) => b.severity - a.severity)
    .slice(0, topN)
    .map((item, i) => ({ ...item, rank: i + 1 }));
}
