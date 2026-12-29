import { getMapProfile, type MapId } from "../../data/maps";
import { assignTrafficNetwork } from "../network/assign";
import type {
  AgencyZone,
  AlignmentScreenResult,
  BridgeSiteOption,
  CityState,
  GuardrailAuditReport,
  GuardrailRuleResult,
  Point2D,
  PolicyVector,
} from "./types";

/** 3-point circumcircle horizontal curve radius (meters) */
export function computeThreePointRadius(
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
): number {
  const a = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  const b = Math.hypot(p3[0] - p2[0], p3[1] - p2[1]);
  const c = Math.hypot(p1[0] - p3[0], p1[1] - p3[1]);
  const cross = Math.abs(
    (p2[0] - p1[0]) * (p3[1] - p1[1]) - (p2[1] - p1[1]) * (p3[0] - p1[0]),
  );
  if (cross < 1e-9) return Infinity;
  return (a * b * c) / (2 * cross);
}

/** Interior bend angle at p2 (180 deg = straight, 90 deg = right
angle) */
export function computeBendAngleDeg(
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
): number {
  const v1x = p1[0] - p2[0];
  const v1y = p1[1] - p2[1];
  const v2x = p3[0] - p2[0];
  const v2y = p3[1] - p2[1];
  const dot = v1x * v2x + v1y * v2y;
  const mag = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (mag < 1e-9) return 180;
  return (Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180) / Math.PI;
}

/** IRC:86-2018 Urban Road Horizontal Curve Min Radius (rounded up
to nearest 5m) */
export function irc86MinRadiusMeters(
  designSpeedKmph: number,
  superelevationPct: number,
): number {
  const e = superelevationPct / 100;
  const f = 0.15;
  const exact = (designSpeedKmph * designSpeedKmph) / (127 * (e + f));
  return Math.ceil(exact / 5) * 5;
}

function ccw(a: Point2D, b: Point2D, c: Point2D): number {
  return (c[1] - a[1]) * (b[0] - a[0]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function segmentsIntersect(
  a: Point2D,
  b: Point2D,
  c: Point2D,
  d: Point2D,
): boolean {
  const d1 = ccw(a, b, c);
  const d2 = ccw(a, b, d);
  const d3 = ccw(c, d, a);
  const d4 = ccw(c, d, b);
  return (
    ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
    ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
  );
}

function pointInPolygon(pt: Point2D, poly: Point2D[]): boolean {
  const [x, y] = pt;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function polylineIntersectsPolygon(
  polyline: Point2D[],
  poly: Point2D[],
): boolean {
  for (const pt of polyline) {
    if (pointInPolygon(pt, poly)) return true;
  }
  for (let i = 0; i < polyline.length - 1; i++) {
    for (let j = 0; j < poly.length; j++) {
      if (
        segmentsIntersect(
          polyline[i],
          polyline[i + 1],
          poly[j],
          poly[(j + 1) % poly.length],
        )
      ) {
        return true;
      }
    }
  }
  return false;
}

export function screenBridgeAlignment(
  site: BridgeSiteOption,
  mapId: MapId = "city",
): AlignmentScreenResult {
  const profile = getMapProfile(mapId);
  if (site === "none") {
    return {
      bridgeSite: "none",
      curveRadiusM: null,
      bendAngleDeg: null,
      minRequiredRadiusM: 70,
      ircCompliant: true,
      clashedAgencies: [],
      clashedZoneIds: [],
      preGadStatus: "NOT_APPLICABLE",
      redesignPenaltyCr: 0,
    };
  }

  const spec =
    site === "siteA"
      ? profile.bridgeOptions.siteA
      : profile.bridgeOptions.siteB;
  const pts = spec.centerlineMeters as [Point2D, Point2D, Point2D];
  const curveRadiusM = Number(
    computeThreePointRadius(pts[0], pts[1], pts[2]).toFixed(2),
  );
  const bendAngleDeg = Number(
    computeBendAngleDeg(pts[0], pts[1], pts[2]).toFixed(1),
  );
  const minRequiredRadiusM = irc86MinRadiusMeters(
    spec.designSpeedKmph,
    spec.superelevationPct,
  );
  const ircCompliant = curveRadiusM >= minRequiredRadiusM;

  const clashedAgencies: string[] = [];
  const clashedZoneIds: string[] = [];
  for (const zone of profile.agencyZones as AgencyZone[]) {
    if (polylineIntersectsPolygon(pts, zone.polygonMeters)) {
      clashedAgencies.push(zone.agency);
      clashedZoneIds.push(zone.id);
    }
  }

  const hasClash = !ircCompliant || clashedAgencies.length > 0;
  return {
    bridgeSite: site,
    curveRadiusM,
    bendAngleDeg,
    minRequiredRadiusM,
    ircCompliant,
    clashedAgencies,
    clashedZoneIds,
    preGadStatus: hasClash ? "BLOCKED_CLASH" : "READY_FOR_GAD",
    redesignPenaltyCr: hasClash ? profile.economy.siteBRsurcharge : 0.0,
  };
}

export function computeWardBenefitGini(
  policy: PolicyVector,
  mapId: MapId = "city",
): number {
  const profile = getMapProfile(mapId);
  const wards = profile.wards;
  const hasBridge = policy.bridgeW3W2 || policy.bridgeSite !== "none";
  const baseOmPerWard = (policy.opexRatio * profile.baseline.assetBase) / 6;
  const coreShare = Math.max(0, policy.extraCapexCr);
  const halfBridge = profile.economy.bridgeCostPerYr / 2;
  const halfWiden = profile.economy.widenCost / 2;

  const wardSpendCr = [
    baseOmPerWard + 0.35 * coreShare,
    baseOmPerWard + 0.3 * coreShare + (hasBridge ? halfBridge : 0) + (policy.widenW2Exit ? halfWiden : 0),
    baseOmPerWard + 0.05 * coreShare + (hasBridge ? halfBridge : 0),
    baseOmPerWard + 0.05 * coreShare + policy.youthCounselingCr,
    baseOmPerWard + 0.05 * coreShare + policy.floodDrainCr,
    baseOmPerWard + 0.2 * coreShare,
  ];

  const perCapita = wardSpendCr.map((cr, idx) => (cr * 1e7) / wards[idx].pop);
  const n = perCapita.length;
  const sum = perCapita.reduce((acc, v) => acc + v, 0);
  if (sum <= 0) return 0;

  let diffSum = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      diffSum += Math.abs(perCapita[i] - perCapita[j]);
    }
  }
  return Number((diffSum / (2 * n * sum)).toFixed(3));
}

// Positive borrowing measures the cash deficit. Interest is already in total outflow.
// D_fisc includes a further debt-service stress premium for sentiment.
export function peakCashDeficit(history: CityState[]) {
  return Math.max(
    ...history.map((s, i) =>
      i
        ? Math.max(0, s.debt - history[i - 1].debt) / Math.max(1, s.R_mun)
        : s.D_fisc,
    ),
  );
}
export function evaluateGuardrails(
  history: CityState[],
  policy: PolicyVector,
  mapId: MapId = "city",
): GuardrailAuditReport {
  const profile = getMapProfile(mapId);
  const gGuide = profile.guidelines;
  const eco = profile.economy;
  const peakDeficit = peakCashDeficit(history);
  const minHealth = Math.min(...history.map((s) => s.H_infra));
  const y1 = history[1] ?? history[0];
  const hasBridge = policy.bridgeW3W2 || policy.bridgeSite !== "none";

  const peakStrategicGrant =
    policy.capGrantShare *
    ((hasBridge ? eco.bridgeCostPerYr : 0) +
      (policy.widenW2Exit ? eco.widenCost : 0) +
      policy.floodDrainCr);
  const incrementalOmCr = Math.max(0, y1.OpEx - profile.baseline.OpEx);
  const netAnnualDiscretionaryCr =
    y1.CapEx - peakStrategicGrant + policy.youthCounselingCr + incrementalOmCr;

  const gini = computeWardBenefitGini(policy, mapId);
  const alignment = screenBridgeAlignment(
    policy.bridgeSite !== "none"
      ? policy.bridgeSite
      : policy.bridgeW3W2
        ? "siteA"
        : "none",
    mapId,
  );

  const networkCheck = assignTrafficNetwork({
    bridgeSite: alignment.bridgeSite,
    bridgeOperational: hasBridge,
    widenW2Exit: policy.widenW2Exit,
    assetHealth: history[Math.min(5, history.length - 1)].H_infra,
    mapId,
  });

  const capCr = gGuide.budgetCapCr;
  const rules: GuardrailRuleResult[] = [
    {
      ruleId: "G1",
      code: "BUDGET_CAP_EXCEEDED",
      label: `₹${capCr} Cr Annual Envelope Cap`,
      status: netAnnualDiscretionaryCr <= capCr ? "PASS" : "FAIL",
      severity: netAnnualDiscretionaryCr <= capCr ? "ok" : "critical",
      observedValue: `₹${netAnnualDiscretionaryCr.toFixed(1)} Cr`,
      thresholdLabel: `≤ ₹${capCr.toFixed(0)} Cr`,
      message:
        netAnnualDiscretionaryCr <= capCr
          ? `Net ${profile.name} discretionary commitments stay within the ₹${capCr} Cr annual envelope.`
          : `Peak Year-1 net commitment (₹${netAnnualDiscretionaryCr.toFixed(1)} Cr) exceeds the ₹${capCr} Cr cap.`,
      remediationHint: `Trim extra CapEx or mobilize 25–50% ${gGuide.schemesTag} co-financing.`,
    },
    {
      ruleId: "G2",
      code: "MAINTENANCE_CLIFF",
      label: `${gGuide.omFloorLabel} O&M Floor (${gGuide.omStandard})`,
      status: policy.opexRatio >= gGuide.omFloorRatio ? "PASS" : "FAIL",
      severity: policy.opexRatio >= gGuide.omFloorRatio ? "ok" : "critical",
      observedValue: `${(policy.opexRatio * 100).toFixed(1)}%`,
      thresholdLabel: `≥ ${gGuide.omFloorLabel}`,
      message:
        policy.opexRatio >= gGuide.omFloorRatio
          ? `Preventive O&M ring-fence meets ${gGuide.omStandard} standards.`
          : `OpEx at ${(policy.opexRatio * 100).toFixed(1)}% falls below the ${gGuide.omFloorLabel} floor; asset health drops to ${minHealth.toFixed(1)}.`,
      remediationHint: `Ring-fence at least ${gGuide.omFloorLabel} O&M before adding new CapEx.`,
    },
    {
      ruleId: "G3",
      code: "DEBT_TRAP",
      label: "Fiscal Deficit Ceiling",
      status: peakDeficit <= gGuide.deficitCeiling ? "PASS" : "FAIL",
      severity: peakDeficit <= gGuide.deficitCeiling ? "ok" : "critical",
      observedValue: `${(peakDeficit * 100).toFixed(1)}%`,
      thresholdLabel: `≤ ${(gGuide.deficitCeiling * 100).toFixed(1)}% of R_mun`,
      message:
        peakDeficit <= gGuide.deficitCeiling
          ? `Peak fiscal deficit ratio (${(peakDeficit * 100).toFixed(1)}%) remains safely bankable.`
          : `Peak fiscal deficit ratio hits ${(peakDeficit * 100).toFixed(1)}% (limit: ${(gGuide.deficitCeiling * 100).toFixed(1)}%), risking a debt trap.`,
      remediationHint: "Enable GIS property-tax digitization and pair strategic assets with grant co-financing.",
    },
    {
      ruleId: "G4",
      code: "CORE_PERIPHERY_NEGLECT",
      label: "Spatial Ward Equity Guardrail",
      status: gini <= gGuide.giniMax ? "PASS" : "FAIL",
      severity: gini <= gGuide.giniMax ? "ok" : "warning",
      observedValue: `Gini ${gini.toFixed(3)}`,
      thresholdLabel: `≤ ${gGuide.giniMax.toFixed(3)}`,
      message:
        gini <= gGuide.giniMax
          ? `Inter-ward per-capita benefit distribution (Gini ${gini.toFixed(3)}) satisfies equity bounds.`
          : `Inter-ward spending skew (Gini ${gini.toFixed(3)}) neglects peripheral and low-income wards.`,
      remediationHint: gGuide.equityHint,
    },
    {
      ruleId: "G5",
      code: "PRE_GAD_CLASH",
      label: gGuide.preGadLabel,
      status: alignment.preGadStatus !== "BLOCKED_CLASH" ? "PASS" : "FAIL",
      severity: alignment.preGadStatus !== "BLOCKED_CLASH" ? "ok" : "critical",
      observedValue:
        alignment.curveRadiusM === null
          ? "No Bridge"
          : `R=${alignment.curveRadiusM}m, ${alignment.clashedAgencies.length} Clashes`,
      thresholdLabel: `R ≥ ${alignment.minRequiredRadiusM}m & 0 ROW Clashes`,
      message:
        alignment.preGadStatus !== "BLOCKED_CLASH"
          ? alignment.bridgeSite === "none"
            ? "No bridge corridor selected; alignment screen idle."
            : `Site A passes (R=${alignment.curveRadiusM}m ≥ ${alignment.minRequiredRadiusM}m) with zero ${gGuide.rowAgencyNote} clashes.`
          : `Site B BLOCKED: ${alignment.bendAngleDeg}° bend (R=${alignment.curveRadiusM}m < ${alignment.minRequiredRadiusM}m) overlaps ${alignment.clashedAgencies.join(" & ")}.`,
      remediationHint: `Switch alignment to Site A to clear ${gGuide.rowAgencyNote} and meet curve geometry rules.`,
    },
  ];

  const spilloverTriggered =
    hasBridge && !policy.widenW2Exit && networkCheck.w2ToW1NominalVc > 1.15;
  const floodExclusionTriggered =
    policy.extraCapexCr > gGuide.budgetCapCr * 0.35 && policy.floodDrainCr <= 0;

  return {
    overallPass: rules.every((r) => r.status === "PASS") && !spilloverTriggered,
    rules,
    spilloverWarning: {
      triggered: spilloverTriggered,
      w2ToW1Vc: networkCheck.w2ToW1NominalVc,
      message: spilloverTriggered
        ? `W3-W2 bridge induces +850 PCU/hr onto W2-W1 exit arterial (V/C=${networkCheck.w2ToW1NominalVc.toFixed(2)}). Bundle ₹${eco.widenCost} Cr exit widening to relieve spillover.`
        : `W2-W1 exit arterial operating at V/C=${networkCheck.w2ToW1NominalVc.toFixed(2)}.`,
    },
    floodExclusionWarning: {
      triggered: floodExclusionTriggered,
      message: floodExclusionTriggered
        ? `Climate Asset Stranding Risk: High capital expenditure without ${gGuide.floodLabel} protection leaves low-lying assets exposed to severe loss.`
        : `${gGuide.floodLabel} safeguard satisfied.`,
    },
    wardEquityGini: gini,
    alignment,
  };
}
