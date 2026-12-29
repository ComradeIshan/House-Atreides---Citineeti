import cityData from "../../data/city.json";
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
): AlignmentScreenResult {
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
      ? cityData.bridgeOptions.siteA
      : cityData.bridgeOptions.siteB;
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
  for (const zone of cityData.agencyZones as AgencyZone[]) {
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
    redesignPenaltyCr: hasClash ? 12.0 : 0.0,
  };
}

export function computeWardBenefitGini(policy: PolicyVector): number {
  const wards = cityData.wards;
  const hasBridge = policy.bridgeW3W2 || policy.bridgeSite !== "none";
  const baseOmPerWard = (policy.opexRatio * 420) / 6;
  const coreShare = Math.max(0, policy.extraCapexCr);

  // Allocate annual benefit flow across W1..W6 (in ₹ Cr
  //equivalent)
  const wardSpendCr = [
    baseOmPerWard + 0.35 * coreShare,
    // W1 Old Bazaar
    baseOmPerWard +
      0.3 * coreShare +
      (hasBridge ? 13 : 0) +
      (policy.widenW2Exit ? 9 : 0), // W2 Industrial
    baseOmPerWard + 0.05 * coreShare + (hasBridge ? 13 : 0),
    // W3 Mandi
    baseOmPerWard + 0.05 * coreShare + policy.youthCounselingCr,
    // W4 University
    baseOmPerWard + 0.05 * coreShare + policy.floodDrainCr,
    // W5 Riverside
    baseOmPerWard + 0.2 * coreShare,
    // W6 Peri-Urban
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
): GuardrailAuditReport {
  const peakDeficit = peakCashDeficit(history);
  const minHealth = Math.min(...history.map((s) => s.H_infra));
  const y1 = history[1] ?? history[0];
  const hasBridge = policy.bridgeW3W2 || policy.bridgeSite !== "none";

  // Net ULB annual discretionary development commitment in peak
  //Year 1:
  // Net CapEx after strategic grants + W4 counseling + incremental
  //preventive O&M above ₹36 Cr baseline
  const peakStrategicGrant =
    policy.capGrantShare *
    ((hasBridge ? 26 : 0) +
      (policy.widenW2Exit ? 18 : 0) +
      policy.floodDrainCr);
  const incrementalOmCr = Math.max(0, y1.OpEx - cityData.baseline.OpEx);
  const netAnnualDiscretionaryCr =
    y1.CapEx - peakStrategicGrant + policy.youthCounselingCr + incrementalOmCr;

  const gini = computeWardBenefitGini(policy);
  const alignment = screenBridgeAlignment(
    policy.bridgeSite !== "none"
      ? policy.bridgeSite
      : policy.bridgeW3W2
        ? "siteA"
        : "none",
  );

  const networkCheck = assignTrafficNetwork({
    bridgeSite: alignment.bridgeSite,
    bridgeOperational: hasBridge,
    widenW2Exit: policy.widenW2Exit,
    assetHealth: history[Math.min(5, history.length - 1)].H_infra,
  });

  const rules: GuardrailRuleResult[] = [
    {
      ruleId: "G1",
      code: "BUDGET_CAP_EXCEEDED",
      label: "₹100 Cr Annual Envelope Cap",
      status:
        netAnnualDiscretionaryCr <= cityData.discretionaryBudgetCapCr
          ? "PASS"
          : "FAIL",
      severity:
        netAnnualDiscretionaryCr <= cityData.discretionaryBudgetCapCr
          ? "ok"
          : "critical",
      observedValue: `₹${netAnnualDiscretionaryCr.toFixed(1)} Cr`,
      thresholdLabel: `≤
₹${cityData.discretionaryBudgetCapCr.toFixed(0)} Cr`,
      message:
        netAnnualDiscretionaryCr <= cityData.discretionaryBudgetCapCr
          ? "Net ULB discretionary commitments stay within the ₹100 Cr annual development envelope."
          : `Peak Year-1 net commitment
(₹${netAnnualDiscretionaryCr.toFixed(1)} Cr) exceeds the ₹100 Cr
municipal cap.`,
      remediationHint:
        "Trim extra CapEx or mobilize 25–50% Urban Challenge Fund / AMRUT 2.0 co-financing.",
    },
    {
      ruleId: "G2",
      code: "MAINTENANCE_CLIFF",
      label: "12% O&M Maintenance Floor (IRC:130-2020)",
      status: policy.opexRatio >= 0.12 ? "PASS" : "FAIL",
      severity: policy.opexRatio >= 0.12 ? "ok" : "critical",
      observedValue: `${(policy.opexRatio * 100).toFixed(1)}%`,
      thresholdLabel: "≥ 12.0%",
      message:
        policy.opexRatio >= 0.12
          ? "Preventive O&M ring-fence meets IRC:130-2020 lifecycle preservation standards."
          : `OpEx at ${(policy.opexRatio * 100).toFixed(1)}% falls
below the 12.0% floor; asset health drops to
${minHealth.toFixed(1)}.`,
      remediationHint:
        "Ring-fence at least ₹0.12 Cr O&M per ₹1 Cr active asset base before adding new CapEx.",
    },
    {
      ruleId: "G3",
      code: "DEBT_TRAP",
      label: "Fiscal Deficit Ceiling",
      status: peakDeficit <= 0.15 ? "PASS" : "FAIL",
      severity: peakDeficit <= 0.15 ? "ok" : "critical",
      observedValue: `${(peakDeficit * 100).toFixed(1)}%`,
      thresholdLabel: "≤ 15.0% of R_mun",
      message:
        peakDeficit <= 0.15
          ? `Peak fiscal deficit ratio (${(peakDeficit * 100).toFixed(
              1,
            )}%) remains safely bankable.`
          : `Peak fiscal deficit ratio hits ${(peakDeficit * 100).toFixed(
              1,
            )}% (limit: 15.0%), risking a municipal debt trap.`,
      remediationHint:
        "Enable GIS property-tax digitization and pair strategic assets with UCF / AMRUT 2.0 municipal bonds.",
    },
    {
      ruleId: "G4",
      code: "CORE_PERIPHERY_NEGLECT",
      label: "Spatial Ward Equity Guardrail",
      status: gini <= 0.34 ? "PASS" : "FAIL",
      severity: gini <= 0.34 ? "ok" : "warning",
      observedValue: `Gini ${gini.toFixed(3)}`,
      thresholdLabel: "≤ 0.340",
      message:
        gini <= 0.34
          ? `Inter-ward per-capita benefit distribution (Gini
${gini.toFixed(3)}) satisfies equity bounds.`
          : `Inter-ward spending skew (Gini ${gini.toFixed(3)})
neglects peripheral and low-income wards.`,
      remediationHint:
        "Rebalance allocation toward Ward 4 youth counseling and Ward 5 flood protection.",
    },
    {
      ruleId: "G5",
      code: "PRE_GAD_CLASH",
      label: "Pre-GAD ROW & IRC:86-2018 Curve Gate",
      status: alignment.preGadStatus !== "BLOCKED_CLASH" ? "PASS" : "FAIL",
      severity: alignment.preGadStatus !== "BLOCKED_CLASH" ? "ok" : "critical",
      observedValue:
        alignment.curveRadiusM === null
          ? "No Bridge"
          : `R=${alignment.curveRadiusM}m,
${alignment.clashedAgencies.length} Clashes`,
      thresholdLabel: `R ≥ ${alignment.minRequiredRadiusM}m & 0 ROW
Clashes`,
      message:
        alignment.preGadStatus !== "BLOCKED_CLASH"
          ? alignment.bridgeSite === "none"
            ? "No bridge corridor selected; Pre-GAD alignment screen idle."
            : `Site A passes IRC:86-2018
(R=${alignment.curveRadiusM}m ≥ ${alignment.minRequiredRadiusM}m)
with zero Railways/Metro clashes.`
          : `Site B BLOCKED: ${alignment.bendAngleDeg}° bend
(R=${alignment.curveRadiusM}m < ${alignment.minRequiredRadiusM}m)
overlaps ${alignment.clashedAgencies.join(" & ")} (Aishbagh ROB
precedent).`,
      remediationHint:
        "Switch alignment to Site A corridor to clear Railways/Metro ROW and restore IRC:86-2018 curve geometry.",
    },
  ];

  const spilloverTriggered =
    hasBridge && !policy.widenW2Exit && networkCheck.w2ToW1NominalVc > 1.15;
  const floodExclusionTriggered =
    policy.extraCapexCr > 35 && policy.floodDrainCr <= 0;

  return {
    overallPass: rules.every((r) => r.status === "PASS") && !spilloverTriggered,
    rules,
    spilloverWarning: {
      triggered: spilloverTriggered,
      w2ToW1Vc: networkCheck.w2ToW1NominalVc,
      message: spilloverTriggered
        ? `W3-W2 bridge induces +850 PCU/hr onto W2-W1 exit
arterial (V/C=${networkCheck.w2ToW1NominalVc.toFixed(2)}). Bundle
₹18 Cr W2 junction widening to restore V/C to 0.99.`
        : `W2-W1 exit arterial operating at
V/C=${networkCheck.w2ToW1NominalVc.toFixed(2)}.`,
    },
    floodExclusionWarning: {
      triggered: floodExclusionTriggered,
      message: floodExclusionTriggered
        ? "Climate Asset Stranding Risk: High capital expenditure without Ward 5 storm-water drainage leaves low-lying assets exposed to 10% monsoon GDP drawdown."
        : "Ward 5 flood-exclusion safeguard satisfied.",
    },
    wardEquityGini: gini,
    alignment,
  };
}
