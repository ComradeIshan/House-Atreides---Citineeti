import { PRESET_POLICIES, runSimulation } from "./simulate";
import type { PolicyVector } from "./types";

export interface InterventionCandidate {
  id: string;
  label: string;
  wardTag: string;
  severity: number; // 0..10
  affectedPopLakhs: number;
  compoundingMult: number; // 10-year compounding multiplier
  costCr: number; // Marginal rupee cost (₹ Cr)
  probePatch: Partial<PolicyVector>;
}

export interface RankedIntervention extends InterventionCandidate {
  rank: number;
  priorityScore: number;
  marginalGdpLiftPer10Cr: number;
  marginalCsiLiftPer10Cr: number;
}

export const MALWA_TRIAGE_CANDIDATES: InterventionCandidate[] = [
  {
    id: "opex_floor",
    label: "OpEx Maintenance Floor Ring-Fence (12%)",
    wardTag: "Citywide",
    severity: 7.8,
    affectedPopLakhs: 2.4,
    compoundingMult: 2.85,
    costCr: 22.0,
    probePatch: { opexRatio: 0.125 },
  },
  {
    id: "gis_tax",
    label: "GIS Property-Tax Digitization Rollout",
    wardTag: "W1–W2 Core",
    severity: 5.9,
    affectedPopLakhs: 1.2,
    compoundingMult: 2.1,
    costCr: 6.5,
    probePatch: { taxComplianceBoost: 0.12 },
  },
  {
    id: "w4_counseling",
    label: "W4 Youth Career Counseling & NAPS Subsidy",
    wardTag: "W4 University",
    severity: 8.6,
    affectedPopLakhs: 0.38,
    compoundingMult: 2.45,
    costCr: 12.0,
    probePatch: { youthCounselingCr: 12.0 },
  },
  {
    id: "bridge_widening",
    label: "W3–W2 River Bridge (Site A) + W2 Widening",
    wardTag: "W3 ↔ W2",
    severity: 8.2,
    affectedPopLakhs: 0.7,
    compoundingMult: 2.6,
    costCr: 70.0,
    probePatch: { bridgeSite: "siteA", bridgeW3W2: true, widenW2Exit: true },
  },
  {
    id: "w5_drainage",
    label: "W5 Flood Drainage & Storm-Water Pumping",
    wardTag: "W5 Riverside",
    severity: 7.5,
    affectedPopLakhs: 0.34,
    compoundingMult: 2.2,
    costCr: 28.0,
    probePatch: { floodDrainCr: 14.0 },
  },
];

export function rankInterventions(
  basePolicy: PolicyVector = PRESET_POLICIES.statusQuo,
  candidates: InterventionCandidate[] = MALWA_TRIAGE_CANDIDATES,
): RankedIntervention[] {
  const baselineEnd = runSimulation(
    basePolicy,
    { 3: { floodW5: 0.35 } },
    10,
  )[10];

  return candidates
    .map((c) => {
      const probedEnd = runSimulation(
        { ...basePolicy, ...c.probePatch },
        { 3: { floodW5: 0.35 } },
        10,
      )[10];
      const priorityScore =
        (c.severity * c.affectedPopLakhs * c.compoundingMult) /
        Math.max(c.costCr, 0.1);
      const scaleTo10Cr = 10 / Math.max(c.costCr, 1);

      return {
        ...c,
        rank: 0,
        priorityScore: Number(priorityScore.toFixed(3)),
        marginalGdpLiftPer10Cr: Number(
          ((probedEnd.GDP - baselineEnd.GDP) * scaleTo10Cr).toFixed(1),
        ),
        marginalCsiLiftPer10Cr: Number(
          ((probedEnd.CSI - baselineEnd.CSI) * scaleTo10Cr).toFixed(2),
        ),
      };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));
}
