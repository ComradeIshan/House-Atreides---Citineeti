export type WardId = "W1" | "W2" | "W3" | "W4" | "W5" | "W6";
export type BridgeSiteOption = "none" | "siteA" | "siteB";
export type OperatingMode = "status_quo" | "sandbox" | "crisis";
export type ChoroplethLens =
  "traffic" | "youth" | "flood" | "tax" | "sentiment";

export type PreGADStatus =
  | "NOT_APPLICABLE"
  | "DRAFT"
  | "SCREENED"
  | "AGENCIES_AGREED"
  | "READY_FOR_GAD"
  | "BLOCKED_CLASH";

export type EdgeType =
  | "detour"
  | "exit_arterial"
  | "arterial"
  | "lowland"
  | "old_bridge"
  | "ring"
  | "new_bridge";

export type Point2D = [number, number];

export interface RoadEdge {
  id: string;
  from: WardId;
  to: WardId;
  lengthKm: number;
  t0: number;
  volume: number;
  capacity: number;
  type: EdgeType;
}

export interface BridgeSpec {
  id: "siteA" | "siteB";
  label: string;
  designSpeedKmph: number;
  superelevationPct: number;
  lengthKm: number;
  t0: number;
  capacity: number;
  assignedVolume: number;
  centerlineMeters: [Point2D, Point2D, Point2D];
}

export interface AgencyZone {
  id: string;
  agency: string;
  severity: "critical" | "warning";
  polygonMeters: Point2D[];
}

export interface WardConfig {
  id: WardId;
  name: string;
  pop: number;
  popShare: number;
  gdpShare: number;
  elevationM: number;
  centroid: Point2D;
  bottleneck: string;
}

export interface PolicyVector {
  bridgeSite: BridgeSiteOption;
  /** Convenience mirror: true when bridgeSite !== 'none' */
  bridgeW3W2: boolean;
  widenW2Exit: boolean;
  youthCounselingCr: number;
  opexRatio: number;
  floodDrainCr: number;
  extraCapexCr: number;
  taxComplianceBoost: number;
  popGrowth: number;
  capGrantShare: number;
  /** Optional cost inflation multiplier for 18-Run Robustness Grid
(default 1.0) */
  costInflationMult?: number;
}

export interface ShockEvent {
  floodW5?: number; // 0..1 severity
  factoryW2?: number; // 0..0.30 industrial job loss fraction
  migrationW6?: number; // 0..0.25 sudden population inflow
}

export interface CityState {
  year: number;
  pop: number;
  GDP: number;
  g: number;
  Y_ind: number;
  U_youth: number;
  K_skill: number;
  T_comm: number;
  C_freight: number;
  rho_cap: number;
  H_infra: number;
  R_mun: number;
  CapEx: number;
  OpEx: number;
  D_fisc: number;
  CSI: number;
  M_risk: number;
  assetBase: number;
  debt: number;
  backlog: number;
}

export interface EdgeAssignmentResult {
  id: string;
  from: WardId;
  to: WardId;
  type: EdgeType;
  volume: number;
  capacity: number;
  effectiveCapacity: number;
  nominalVc: number;
  effectiveVc: number;
  travelTimeMin: number;
  congestionLevel: "emerald" | "amber" | "crimson";
  isDetour: boolean;
}

export interface NetworkAssignmentSummary {
  edges: EdgeAssignmentResult[];
  w3ToW2Min: number;
  w2ToW1Min: number;
  w2ToW1NominalVc: number;
  allPairsAvgMin: number;
  shortestPaths: Record<WardId, Record<WardId, number>>;
}

export interface AlignmentScreenResult {
  bridgeSite: BridgeSiteOption;
  curveRadiusM: number | null;
  bendAngleDeg: number | null;
  minRequiredRadiusM: number;
  ircCompliant: boolean;
  clashedAgencies: string[];
  clashedZoneIds: string[];
  preGadStatus: PreGADStatus;
  redesignPenaltyCr: number;
}

export interface GuardrailRuleResult {
  ruleId: "G1" | "G2" | "G3" | "G4" | "G5";
  code:
    | "BUDGET_CAP_EXCEEDED"
    | "MAINTENANCE_CLIFF"
    | "DEBT_TRAP"
    | "CORE_PERIPHERY_NEGLECT"
    | "PRE_GAD_CLASH";
  label: string;
  status: "PASS" | "FAIL";
  severity: "critical" | "warning" | "ok";
  observedValue: string;
  thresholdLabel: string;
  message: string;
  remediationHint: string;
}

export interface GuardrailAuditReport {
  overallPass: boolean;
  rules: GuardrailRuleResult[];
  spilloverWarning: {
    triggered: boolean;
    w2ToW1Vc: number;
    message: string;
  };
  floodExclusionWarning: {
    triggered: boolean;
    message: string;
  };
  wardEquityGini: number;
  alignment: AlignmentScreenResult;
}

export interface PainPointItem {
  id:
    | "W3_W2_FREIGHT_DETOUR"
    | "W4_YOUTH_JOBLESSNESS"
    | "W5_MONSOON_EXPOSURE"
    | "W2_EXIT_SPILLOVER"
    | "MAINTENANCE_BACKLOG"
    | "W6_PERI_URBAN_STRAIN";
  rank: number;
  title: string;
  wardTag: string;
  severity: number; // 0..100
  deltaFromPrevYear: number;
  trend: "rising" | "falling" | "stable";
  metricSnapshot: string;
  recommendedActionTag: string;
}

export interface RobustnessSummary {
  totalRuns: number;
  wins: number;
  winRatePct: number;
  minYear10GdpCr: number;
  maxYear10GdpCr: number;
  minYear10DebtCr: number;
  maxYear10DebtCr: number;
  minYear10Csi: number;
  maxPeakDeficitPct: number;
}

export interface RagChunk {
  id: string;
  domain:
    "ENGINEERING_CODE" | "CENTRAL_SCHEME" | "STATE_SCHEME" | "PORTAL_INTEROP";
  authority: string;
  title: string;
  minPopLakhs: number;
  maxPopLakhs: number;
  triggers: string[];
  summary: string;
}

export interface CityRenderSnapshot {
  year: number;
  activeLens: ChoroplethLens;
  preGadStatus: PreGADStatus;
  wards: Array<{
    id: WardId;
    name: string;
    gdpGrowthScale: number;
    populationDensityNorm: number;
    roadHealthNorm: number;
    youthUnemploymentPct: number;
    floodWaterHeightM: number;
    sentimentScore: number;
    choroplethIntensity: number;
  }>;
  edges: Array<{
    id: string;
    from: WardId;
    to: WardId;
    vcRatio: number;
    congestionLevel: "emerald" | "amber" | "crimson";
    freightFlowSpeed: number;
    isDetour: boolean;
  }>;
  bridges: {
    siteA: "hidden" | "under_construction" | "active";
    siteB: "hidden" | "under_construction" | "active" | "clash_rejected";
  };
  agencyClashPolygons: Array<{
    zoneId: string;
    agency: string;
    activeClash: boolean;
    polygonMeters: Point2D[];
  }>;
}
