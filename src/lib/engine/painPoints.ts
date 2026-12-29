import { clamp } from "./simulate";
import type { CityState, PainPointItem, PolicyVector } from "./types";

function scorePainPointsAtState(
  state: CityState,
  policy: PolicyVector,
): Omit<PainPointItem, "rank" | "deltaFromPrevYear" | "trend">[] {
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
      title: "W3–W2 Agricultural Freight Detour & Spoilage",
      wardTag: "W3 ↔ W2",
      severity: Number(
        clamp(
          ((state.C_freight - 60) / 1.25) * (bridgeActive ? 0.28 : 1.0),
          8,
          99,
        ).toFixed(1),
      ),
      metricSnapshot: `Freight Index ${state.C_freight.toFixed(1)}
(${bridgeActive ? "Direct Bridge Active" : "52.6m Bazaar Detour"})`,
      recommendedActionTag: "Build Bridge Site A (IRC Compliant)",
    },
    {
      id: "W4_YOUTH_JOBLESSNESS",
      title: "W4 Graduate Skill Mismatch & Youth Joblessness",
      wardTag: "W4 University",
      severity: Number(
        clamp(((state.U_youth - 0.06) / 0.14) * 88, 10, 99).toFixed(1),
      ),
      metricSnapshot: `Youth UR ${(state.U_youth * 100).toFixed(
        2,
      )}% | K_skill ${state.K_skill.toFixed(2)}`,
      recommendedActionTag: "Fund W4 Counseling + NAPS Subsidies",
    },
    {
      id: "W5_MONSOON_EXPOSURE",
      title: "W5 Riverside Monsoon Inundation Exposure",
      wardTag: "W5 Riverside",
      severity: Number(
        clamp(
          (drainActive ? 22 : 76) + Math.max(0, (70 - state.H_infra) * 0.45),
          10,
          99,
        ).toFixed(1),
      ),
      metricSnapshot: drainActive
        ? "Drainage Active (-72% Flood Damage)"
        : "Unprotected (~7,700 Homes at Risk)",
      recommendedActionTag: "Build W5 Storm-Water Drainage",
    },
    {
      id: "W2_EXIT_SPILLOVER",
      title: "W2 → W1 Industrial Exit Arterial Spillover",
      wardTag: "W2 → W1",
      severity: Number(clamp((w2Vc - 0.75) * 135, 12, 99).toFixed(1)),
      metricSnapshot: `Exit Arterial Load V/C = ${w2Vc.toFixed(2)}
(${w2Vc > 1.15 ? "Jammed" : "Manageable"})`,
      recommendedActionTag: "Bundle ₹18 Cr W2 Junction Widening",
    },
    {
      id: "MAINTENANCE_BACKLOG",
      title: "Unfunded Road & Asset Maintenance Backlog",
      wardTag: "Citywide",
      severity: Number(
        clamp(
          state.backlog * 0.65 + Math.max(0, (70 - state.H_infra) * 1.15),
          5,
          99,
        ).toFixed(1),
      ),
      metricSnapshot: `Asset Health ${state.H_infra.toFixed(1)}/100
| Backlog ₹${state.backlog.toFixed(1)} Cr`,
      recommendedActionTag: "Ring-Fence 12% IRC:130 O&M Floor",
    },
    {
      id: "W6_PERI_URBAN_STRAIN",
      title: "W6 Peri-Urban Growth & Radial Transit Strain",
      wardTag: "W6 Corridor",
      severity: Number(
        clamp(
          18 +
            Math.max(0, (state.pop / 240000 - 1) * 240) +
            Math.max(0, (state.rho_cap - 0.72) * 45),
          10,
          99,
        ).toFixed(1),
      ),
      metricSnapshot: `Pop
${Math.round(state.pop).toLocaleString("en-IN")} | Network V/C
${state.rho_cap.toFixed(2)}`,
      recommendedActionTag: "Claim 16th FC Urbanisation Premium",
    },
  ];
}

export function getTemporalPainPoints(
  history: CityState[],
  policy: PolicyVector,
  year: number,
  topN = 4,
): PainPointItem[] {
  const idx = clamp(Math.round(year), 0, history.length - 1);
  const current = scorePainPointsAtState(history[idx], policy);
  const prevScores = new Map(
    scorePainPointsAtState(history[Math.max(0, idx - 1)], policy).map((p) => [
      p.id,
      p.severity,
    ]),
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
