import cityData from "./city.json";
import type {
  AgencyZone,
  BridgeSpec,
  CityState,
  Point2D,
  PolicyVector,
  RoadEdge,
  WardConfig,
} from "@/lib/engine/types";

export type MapId = "city" | "coastal" | "beach" | "mountain";

export interface MapGuidelines {
  budgetCapCr: number;
  omFloorRatio: number; // e.g. 0.12 = 12%
  omFloorLabel: string;
  omStandard: string;
  deficitCeiling: number; // e.g. 0.15 = 15%
  giniMax: number; // e.g. 0.34
  preGadLabel: string;
  preGadRuleNote: string;
  rowAgencyNote: string;
  equityHint: string;
  floodLabel: string;
  floodRiskNote: string;
  schemesTag: string;
  shockLabels: [string, string, string];
  sliderLabels: [string, string, string, string, string];
  toggleLabels: [string, string, string];
}

export interface PainPointLabels {
  W3_W2_FREIGHT_DETOUR: { title: string; action: string };
  W4_YOUTH_JOBLESSNESS: { title: string; action: string };
  W5_MONSOON_EXPOSURE: { title: string; action: string };
  W2_EXIT_SPILLOVER: { title: string; action: string };
  MAINTENANCE_BACKLOG: { title: string; action: string };
  W6_PERI_URBAN_STRAIN: { title: string; action: string };
}

export interface MapProfile {
  id: MapId;
  name: string;
  shortName: string;
  region: string;
  tier: string;
  disclaimer: string;
  baseline: CityState;
  discretionaryBudgetCapCr: number;
  /** Economy calibration multipliers applied cleanly inside simulate.ts */
  economy: {
    baseGrowth: number;
    popScaleRef: number;
    gdpScaleRef: number;
    baseRevenueOwn: number;
    baseRevenueGrant: number;
    baseEstabExp: number;
    baseCommuteMin: number;
    baseFreightIndex: number;
    baseAssetHealth: number;
    baseYouthUr: number;
    baseDebtMin: number;
    bridgeCostPerYr: number;
    widenCost: number;
    siteBRsurcharge: number;
    floodDamageMult: number;
    drainMitigation: number;
    popGrowthDefault: number;
    costFactor: number;
  };
  wards: WardConfig[];
  edges: RoadEdge[];
  bridgeOptions: {
    siteA: BridgeSpec;
    siteB: BridgeSpec;
  };
  agencyZones: AgencyZone[];
  presets: Record<"statusQuo" | "capexOnly" | "optimal", PolicyVector>;
  guidelines: MapGuidelines;
  painLabels: PainPointLabels;
  /** Visual road polylines matching each map's scattered ward centroids */
  visualPaths: Record<string, Point2D[]>;
  /** Visual label anchors for W1..W6, Site A, Site B */
  labelAnchors: Point2D[];
  /** W5 flood overlay box [centerX, centerZ, width, depth, baseY] */
  floodBox: [number, number, number, number, number];
}

function buildPairEdges(
  specs: Array<[string, "W1" | "W2" | "W3" | "W4" | "W5" | "W6", "W1" | "W2" | "W3" | "W4" | "W5" | "W6", number, number, number, number, RoadEdge["type"]]>,
): RoadEdge[] {
  const out: RoadEdge[] = [];
  for (const [id, from, to, len, t0, vol, cap, type] of specs) {
    out.push({ id, from, to, lengthKm: len, t0, volume: vol, capacity: cap, type });
    const revId = `e_${to.toLowerCase()}_${from.toLowerCase()}`;
    out.push({ id: revId, from: to, to: from, lengthKm: len, t0, volume: vol, capacity: cap, type });
  }
  return out;
}

const cityProfile: MapProfile = {
  id: "city",
  name: "Malwa-Nagar",
  shortName: "City",
  region: "Madhya Pradesh",
  tier: cityData.tier,
  disclaimer: cityData.disclaimer,
  baseline: { ...cityData.baseline },
  discretionaryBudgetCapCr: cityData.discretionaryBudgetCapCr,
  economy: {
    baseGrowth: 0.036,
    popScaleRef: 240000,
    gdpScaleRef: 6800,
    baseRevenueOwn: 62,
    baseRevenueGrant: 74,
    baseEstabExp: 52,
    baseCommuteMin: 31.4,
    baseFreightIndex: 118,
    baseAssetHealth: 72,
    baseYouthUr: 0.158,
    baseDebtMin: 20,
    bridgeCostPerYr: 26,
    widenCost: 18,
    siteBRsurcharge: 12,
    floodDamageMult: 1.0,
    drainMitigation: 0.28,
    popGrowthDefault: 0.018,
    costFactor: 1.0,
  },
  wards: cityData.wards as WardConfig[],
  edges: cityData.edges as RoadEdge[],
  bridgeOptions: cityData.bridgeOptions as { siteA: BridgeSpec; siteB: BridgeSpec },
  agencyZones: cityData.agencyZones as AgencyZone[],
  presets: {
    statusQuo: {
      bridgeSite: "none",
      bridgeW3W2: false,
      widenW2Exit: false,
      youthCounselingCr: 0,
      opexRatio: 0.085,
      floodDrainCr: 0,
      extraCapexCr: 28,
      taxComplianceBoost: 0,
      popGrowth: 0.018,
      capGrantShare: 0,
    },
    capexOnly: {
      bridgeSite: "siteA",
      bridgeW3W2: true,
      widenW2Exit: false,
      youthCounselingCr: 0,
      opexRatio: 0.062,
      floodDrainCr: 0,
      extraCapexCr: 58,
      taxComplianceBoost: 0,
      popGrowth: 0.018,
      capGrantShare: 0,
    },
    optimal: {
      bridgeSite: "siteA",
      bridgeW3W2: true,
      widenW2Exit: true,
      youthCounselingCr: 12,
      opexRatio: 0.125,
      floodDrainCr: 14,
      extraCapexCr: 18,
      taxComplianceBoost: 0.12,
      popGrowth: 0.018,
      capGrantShare: 0.5,
    },
  },
  guidelines: {
    budgetCapCr: 100,
    omFloorRatio: 0.12,
    omFloorLabel: "12.0%",
    omStandard: "IRC:130-2020",
    deficitCeiling: 0.15,
    giniMax: 0.34,
    preGadLabel: "Pre-GAD ROW & IRC:86-2018 Curve Gate",
    preGadRuleNote: "IRC:86-2018 · 40 km/h · 60 m at 7% or 70 m at 4%. ",
    rowAgencyNote: "Railways/Metro ROW",
    equityHint: "Rebalance allocation toward Ward 4 youth counseling and Ward 5 flood protection.",
    floodLabel: "W5 Riverside Floodplain",
    floodRiskNote: "Unprotected (~7,700 Homes at Risk)",
    schemesTag: "UCF · AMRUT 2.0 · 16th FC · NAPS",
    shockLabels: ["Flood", "Job loss", "Influx"],
    sliderLabels: ["Roads & junctions", "Preventive O&M", "W5 drainage", "W4 youth skilling", "Strategic grants"],
    toggleLabels: ["W2 exit widening", "GIS property tax", "W5 flood protection"],
  },
  painLabels: {
    W3_W2_FREIGHT_DETOUR: {
      title: "W3–W2 Agricultural Freight Detour & Spoilage",
      action: "Build Bridge Site A (IRC Compliant)",
    },
    W4_YOUTH_JOBLESSNESS: {
      title: "W4 Graduate Skill Mismatch & Youth Joblessness",
      action: "Fund W4 Counseling + NAPS Subsidies",
    },
    W5_MONSOON_EXPOSURE: {
      title: "W5 Riverside Monsoon Inundation Exposure",
      action: "Build W5 Storm-Water Drainage",
    },
    W2_EXIT_SPILLOVER: {
      title: "W2 → W1 Industrial Exit Arterial Spillover",
      action: "Bundle ₹18 Cr W2 Junction Widening",
    },
    MAINTENANCE_BACKLOG: {
      title: "Unfunded Road & Asset Maintenance Backlog",
      action: "Ring-Fence 12% IRC:130 O&M Floor",
    },
    W6_PERI_URBAN_STRAIN: {
      title: "W6 Peri-Urban Growth & Radial Transit Strain",
      action: "Claim 16th FC Urbanisation Premium",
    },
  },
  visualPaths: {
    e_w3_w1: [[240, 520], [324, 520], [360, 485], [360, 365], [340, 342]],
    e_w2_w1: [[230, 260], [280, 260], [340, 320], [340, 342]],
    e_w1_w4: [[340, 342], [480, 342], [480, 460], [510, 460]],
    e_w3_w4: [[240, 520], [480, 520], [480, 460], [510, 460]],
    e_w2_w5: [[230, 260], [230, 201], [250, 165]],
    e_w5_w1: [[250, 165], [340, 165], [340, 342]],
    e_w4_w6: [[510, 460], [577, 460], [577, 260], [560, 260]],
    e_w5_w6: [[250, 165], [490, 165], [560, 235], [560, 260]],
    e_w3_w2: [[240, 520], [240, 470], [255.2, 417], [250, 390], [255.2, 363], [255, 285], [230, 260]],
  },
  labelAnchors: [
    [414, 325],
    [192, 266],
    [214, 526],
    [445, 490],
    [239, 148],
    [570, 231],
    [250, 390],
    [610, 410],
  ],
  floodBox: [250, 166, 257, 90, 2],
};

const coastalProfile: MapProfile = {
  id: "coastal",
  name: "Samudra-Bandar",
  shortName: "Coastal",
  region: "Konkan Estuary",
  tier: "Major Port Municipal Corporation (Estuary & Sea Trade Twin)",
  disclaimer:
    "Synthetic port city calibrated to Indian coastal & Sagarmala benchmarks — illustrative scenario, not an audited forecast.",
  baseline: {
    year: 0,
    pop: 320000,
    GDP: 9400,
    g: 0.058,
    Y_ind: 3200,
    U_youth: 0.134,
    K_skill: 0.46,
    T_comm: 34.2,
    C_freight: 132,
    rho_cap: 0.88,
    H_infra: 68,
    R_mun: 188,
    CapEx: 48,
    OpEx: 52,
    D_fisc: 0.084,
    CSI: 60,
    M_risk: 0.25,
    assetBase: 580,
    debt: 92,
    backlog: 0,
  },
  discretionaryBudgetCapCr: 140,
  economy: {
    baseGrowth: 0.041,
    popScaleRef: 320000,
    gdpScaleRef: 9400,
    baseRevenueOwn: 92,
    baseRevenueGrant: 96,
    baseEstabExp: 72,
    baseCommuteMin: 34.2,
    baseFreightIndex: 132,
    baseAssetHealth: 68,
    baseYouthUr: 0.134,
    baseDebtMin: 30,
    bridgeCostPerYr: 36,
    widenCost: 24,
    siteBRsurcharge: 18,
    floodDamageMult: 1.25, // Higher cyclone/storm-surge exposure!
    drainMitigation: 0.24,
    popGrowthDefault: 0.022,
    costFactor: 1.12, // Marine-grade concrete cost premium
  },
  // Scattered across the full 1200x1000 coastal peninsula!
  wards: [
    { id: "W1", name: "Harbour Market & Customs Hub", pop: 68000, popShare: 0.213, gdpShare: 0.23, elevationM: 9.0, centroid: [530, 290], bottleneck: "Heavy container truck spillover crossing harbour market" },
    { id: "W2", name: "Deep-Sea Port & Container Yard", pop: 52000, popShare: 0.163, gdpShare: 0.34, elevationM: 6.5, centroid: [210, 195], bottleneck: "Saturated port gate exit arterial (north quay)" },
    { id: "W3", name: "Fishing Harbour & Cold Chain", pop: 38000, popShare: 0.119, gdpShare: 0.14, elevationM: 5.5, centroid: [240, 650], bottleneck: "Estuary separation forces 48-min catch detour" },
    { id: "W4", name: "Maritime University & Logistics", pop: 48000, popShare: 0.15, gdpShare: 0.1, elevationM: 12.0, centroid: [675, 690], bottleneck: "Maritime & shipyard certification gap" },
    { id: "W5", name: "Tidal Creek Settlement", pop: 46000, popShare: 0.144, gdpShare: 0.05, elevationM: 2.2, centroid: [265, 25], bottleneck: "High cyclone storm-surge exposure (~10,500 homes)" },
    { id: "W6", name: "East Coastal Township", pop: 68000, popShare: 0.211, gdpShare: 0.14, elevationM: 14.5, centroid: [855, 225], bottleneck: "Rapid port-corridor commuter sprawl" },
  ],
  edges: buildPairEdges([
    ["e_w3_w1", "W3", "W1", 8.9, 18.0, 2650, 2300, "detour"],
    ["e_w2_w1", "W2", "W1", 7.1, 15.5, 2950, 2650, "exit_arterial"],
    ["e_w1_w4", "W1", "W4", 6.8, 15.8, 2200, 2400, "arterial"],
    ["e_w3_w4", "W3", "W4", 9.6, 20.5, 1900, 2200, "ring"],
    ["e_w2_w5", "W2", "W5", 5.2, 12.8, 1300, 2050, "lowland"],
    ["e_w5_w1", "W5", "W1", 5.8, 13.0, 1280, 2050, "old_bridge"],
    ["e_w4_w6", "W4", "W6", 7.6, 16.5, 2050, 2250, "arterial"],
    ["e_w5_w6", "W5", "W6", 8.1, 17.5, 1850, 2100, "lowland"],
  ]),
  bridgeOptions: {
    siteA: {
      id: "siteA",
      label: "Estuary Crossing A — Clear Shipping Span (W3 <-> W2)",
      designSpeedKmph: 40,
      superelevationPct: 4,
      lengthKm: 3.6,
      t0: 8.0,
      capacity: 3800,
      assignedVolume: 2450,
      centerlineMeters: [[233.2, 417], [228, 390], [233.2, 363]],
    },
    siteB: {
      id: "siteB",
      label: "Estuary Crossing B — Customs & Navy Radar Clash",
      designSpeedKmph: 40,
      superelevationPct: 4,
      lengthKm: 3.9,
      t0: 10.6,
      capacity: 2500,
      assignedVolume: 2450,
      centerlineMeters: [[752, 434], [774, 410], [752, 386]],
    },
  },
  agencyZones: [
    { id: "port_customs_row", agency: "Port Customs & Bonded ROW", severity: "critical", polygonMeters: [[745, 355], [820, 355], [820, 465], [745, 465]] },
    { id: "navy_radar_buffer", agency: "Naval Radar Safety Zone", severity: "critical", polygonMeters: [[752, 380], [805, 380], [805, 440], [752, 440]] },
    { id: "w5_tidal_creek", agency: "W5 Storm-Surge Creek Zone", severity: "warning", polygonMeters: [[155, -55], [405, -55], [405, 95], [155, 95]] },
  ],
  presets: {
    statusQuo: { bridgeSite: "none", bridgeW3W2: false, widenW2Exit: false, youthCounselingCr: 0, opexRatio: 0.088, floodDrainCr: 0, extraCapexCr: 38, taxComplianceBoost: 0, popGrowth: 0.022, capGrantShare: 0 },
    capexOnly: { bridgeSite: "siteA", bridgeW3W2: true, widenW2Exit: false, youthCounselingCr: 0, opexRatio: 0.068, floodDrainCr: 0, extraCapexCr: 82, taxComplianceBoost: 0, popGrowth: 0.022, capGrantShare: 0 },
    optimal: { bridgeSite: "siteA", bridgeW3W2: true, widenW2Exit: true, youthCounselingCr: 16, opexRatio: 0.135, floodDrainCr: 22, extraCapexCr: 24, taxComplianceBoost: 0.14, popGrowth: 0.022, capGrantShare: 0.5 },
  },
  guidelines: {
    budgetCapCr: 140,
    omFloorRatio: 0.13,
    omFloorLabel: "13.0%",
    omStandard: "Sagarmala / IRC Marine",
    deficitCeiling: 0.16,
    giniMax: 0.36,
    preGadLabel: "Port Customs & Navy Clearance Gate",
    preGadRuleNote: "Sagarmala Clearance · 40 km/h · R ≥ 70 m & clear radar cone. ",
    rowAgencyNote: "Port Customs / Navy Radar ROW",
    equityHint: "Rebalance port surplus toward W4 maritime skilling and W5 sea-walls.",
    floodLabel: "W5 Cyclone Surge Creek",
    floodRiskNote: "Exposed (~10,500 Creek Homes at Risk)",
    schemesTag: "Sagarmala · MoPSW · AMRUT 2.0 · 16th FC",
    shockLabels: ["Cyclone", "Trade dip", "Influx"],
    sliderLabels: ["Quay & freight roads", "Marine-grade O&M", "W5 sea-walls & drains", "W4 maritime skilling", "Sagarmala grants"],
    toggleLabels: ["Port gate widening", "Port-zone GIS tax", "W5 storm-surge wall"],
  },
  painLabels: {
    W3_W2_FREIGHT_DETOUR: { title: "W3–W2 Cold-Chain & Container Estuary Detour", action: "Build Estuary Bridge Site A" },
    W4_YOUTH_JOBLESSNESS: { title: "W4 Maritime Logistics & Shipyard Skill Gap", action: "Fund Maritime Skilling & Apprenticeships" },
    W5_MONSOON_EXPOSURE: { title: "W5 Cyclone Storm-Surge & Creek Flooding", action: "Build W5 Breakwater Sea-Walls" },
    W2_EXIT_SPILLOVER: { title: "W2 → W1 Port Gate Truck Arterial Spillover", action: "Widen Port Freight Corridor" },
    MAINTENANCE_BACKLOG: { title: "Salt-Air Corrosion & Quay Maintenance Backlog", action: "Ring-Fence 13% Marine O&M Floor" },
    W6_PERI_URBAN_STRAIN: { title: "W6 Coastal Township Commuter Strain", action: "Invest in East Radial Transit" },
  },
  visualPaths: {
    e_w3_w1: [[240, 650], [410, 650], [530, 520], [530, 290]],
    e_w2_w1: [[210, 195], [380, 195], [530, 290]],
    e_w1_w4: [[530, 290], [600, 480], [675, 690]],
    e_w3_w4: [[240, 650], [460, 690], [675, 690]],
    e_w2_w5: [[210, 195], [210, 85], [265, 25]],
    e_w5_w1: [[265, 25], [460, 25], [530, 290]],
    e_w4_w6: [[675, 690], [820, 620], [855, 225]],
    e_w5_w6: [[265, 25], [760, 25], [855, 225]],
    e_w3_w2: [[240, 650], [235, 510], [233.2, 417], [228, 390], [233.2, 363], [220, 240], [210, 195]],
  },
  labelAnchors: [
    [530, 290],
    [210, 195],
    [240, 650],
    [675, 690],
    [265, 25],
    [855, 225],
    [228, 390],
    [774, 410],
  ],
  floodBox: [265, 25, 280, 120, 2],
};

const beachProfile: MapProfile = {
  id: "beach",
  name: "Kinarapuri",
  shortName: "Beach",
  region: "Malabar Coast",
  tier: "Eco-Tourism Coastal Council (Lagoon & Resort Twin)",
  disclaimer:
    "Synthetic beach town calibrated to coastal tourism & CRZ guidelines — illustrative scenario, not an audited forecast.",
  baseline: {
    year: 0,
    pop: 165000,
    GDP: 4900,
    g: 0.049,
    Y_ind: 1120,
    U_youth: 0.182,
    K_skill: 0.38,
    T_comm: 26.8,
    C_freight: 94,
    rho_cap: 0.78,
    H_infra: 74,
    R_mun: 98,
    CapEx: 24,
    OpEx: 26,
    D_fisc: 0.064,
    CSI: 62,
    M_risk: 0.31,
    assetBase: 310,
    debt: 44,
    backlog: 0,
  },
  discretionaryBudgetCapCr: 80,
  economy: {
    baseGrowth: 0.034,
    popScaleRef: 165000,
    gdpScaleRef: 4900,
    baseRevenueOwn: 46,
    baseRevenueGrant: 52,
    baseEstabExp: 38,
    baseCommuteMin: 26.8,
    baseFreightIndex: 94,
    baseAssetHealth: 74,
    baseYouthUr: 0.182,
    baseDebtMin: 14,
    bridgeCostPerYr: 20,
    widenCost: 14,
    siteBRsurcharge: 10,
    floodDamageMult: 1.15,
    drainMitigation: 0.3,
    popGrowthDefault: 0.016,
    costFactor: 0.96,
  },
  wards: [
    { id: "W1", name: "Beach Market & Cafe Strip", pop: 36000, popShare: 0.218, gdpShare: 0.26, elevationM: 7.5, centroid: [480, 265], bottleneck: "Peak tourist shuttle congestion along promenade" },
    { id: "W2", name: "Solar, Wind & Food Hub", pop: 24000, popShare: 0.145, gdpShare: 0.22, elevationM: 9.0, centroid: [200, 175], bottleneck: "Grid export & cold-storage corridor pinch" },
    { id: "W3", name: "Fish & Produce Market", pop: 21000, popShare: 0.127, gdpShare: 0.14, elevationM: 5.8, centroid: [305, 650], bottleneck: "Lagoon gap delays daily fresh-catch supply" },
    { id: "W4", name: "Tourism & Hospitality College", pop: 28000, popShare: 0.17, gdpShare: 0.12, elevationM: 10.5, centroid: [645, 700], bottleneck: "18.2% off-season youth underemployment" },
    { id: "W5", name: "Low Shore Sandbar Homes", pop: 22000, popShare: 0.133, gdpShare: 0.06, elevationM: 2.0, centroid: [225, 25], bottleneck: "Tidal king-tide flooding (~4,800 shore homes)" },
    { id: "W6", name: "East Resorts & Coastal Villas", pop: 34000, popShare: 0.207, gdpShare: 0.2, elevationM: 12.0, centroid: [855, 215], bottleneck: "High-season water & transit demand surge" },
  ],
  edges: buildPairEdges([
    ["e_w3_w1", "W3", "W1", 6.4, 14.5, 2150, 1950, "detour"],
    ["e_w2_w1", "W2", "W1", 5.8, 12.8, 2250, 2100, "exit_arterial"],
    ["e_w1_w4", "W1", "W4", 6.2, 13.5, 1750, 2000, "arterial"],
    ["e_w3_w4", "W3", "W4", 7.4, 16.0, 1550, 1950, "ring"],
    ["e_w2_w5", "W2", "W5", 4.1, 10.2, 950, 1750, "lowland"],
    ["e_w5_w1", "W5", "W1", 4.9, 11.4, 980, 1750, "old_bridge"],
    ["e_w4_w6", "W4", "W6", 6.8, 14.8, 1650, 1900, "arterial"],
    ["e_w5_w6", "W5", "W6", 7.1, 15.2, 1500, 1850, "lowland"],
  ]),
  bridgeOptions: {
    siteA: {
      id: "siteA",
      label: "Lagoon Crossing A — Low-Impact Eco Span (W3 <-> W2)",
      designSpeedKmph: 40,
      superelevationPct: 4,
      lengthKm: 2.8,
      t0: 6.5,
      capacity: 3000,
      assignedVolume: 1850,
      centerlineMeters: [[255.2, 417], [250, 390], [255.2, 363]],
    },
    siteB: {
      id: "siteB",
      label: "Lagoon Crossing B — CRZ-IA Dune & Turtle Clash",
      designSpeedKmph: 40,
      superelevationPct: 4,
      lengthKm: 3.1,
      t0: 8.8,
      capacity: 2050,
      assignedVolume: 1850,
      centerlineMeters: [[748, 430], [768, 408], [748, 386]],
    },
  },
  agencyZones: [
    { id: "crz_dune_setback", agency: "CRZ-IA Dune Setback Zone", severity: "critical", polygonMeters: [[742, 356], [816, 356], [816, 460], [742, 460]] },
    { id: "turtle_nesting_zone", agency: "Turtle Nesting Buffer", severity: "critical", polygonMeters: [[748, 382], [802, 382], [802, 436], [748, 436]] },
    { id: "w5_tidal_flat", agency: "W5 Protected Sandbar Flat", severity: "warning", polygonMeters: [[130, -50], [360, -50], [360, 95], [130, 95]] },
  ],
  presets: {
    statusQuo: { bridgeSite: "none", bridgeW3W2: false, widenW2Exit: false, youthCounselingCr: 0, opexRatio: 0.078, floodDrainCr: 0, extraCapexCr: 22, taxComplianceBoost: 0, popGrowth: 0.016, capGrantShare: 0 },
    capexOnly: { bridgeSite: "siteA", bridgeW3W2: true, widenW2Exit: false, youthCounselingCr: 0, opexRatio: 0.056, floodDrainCr: 0, extraCapexCr: 48, taxComplianceBoost: 0, popGrowth: 0.016, capGrantShare: 0 },
    optimal: { bridgeSite: "siteA", bridgeW3W2: true, widenW2Exit: true, youthCounselingCr: 10, opexRatio: 0.115, floodDrainCr: 12, extraCapexCr: 14, taxComplianceBoost: 0.12, popGrowth: 0.016, capGrantShare: 0.5 },
  },
  guidelines: {
    budgetCapCr: 80,
    omFloorRatio: 0.11,
    omFloorLabel: "11.0%",
    omStandard: "Coastal Eco-Road Norm",
    deficitCeiling: 0.14,
    giniMax: 0.32,
    preGadLabel: "CRZ-IA Setback & Dune Protection Gate",
    preGadRuleNote: "CRZ-2019 · Zero encroachment on active turtle nesting dunes. ",
    rowAgencyNote: "CRZ-IA Dune / Nesting Buffer",
    equityHint: "Shift resort revenues toward W4 off-season skilling and W5 dune barriers.",
    floodLabel: "W5 Low Sandbar Flats",
    floodRiskNote: "Exposed (~4,800 Shore Homes at Risk)",
    schemesTag: "Swadesh Darshan · CRZ · AMRUT 2.0 · NAPS",
    shockLabels: ["King tide", "Off-season", "Surge"],
    sliderLabels: ["Promenade & lanes", "Coastal O&M", "W5 bioswale & dunes", "W4 hospitality skilling", "Eco-tourism grants"],
    toggleLabels: ["Cafe loop widening", "Resort GIS tax", "W5 living shoreline"],
  },
  painLabels: {
    W3_W2_FREIGHT_DETOUR: { title: "W3–W2 Fresh-Catch Lagoon Detour & Loss", action: "Build Low-Impact Lagoon Bridge A" },
    W4_YOUTH_JOBLESSNESS: { title: "W4 Off-Season Tourism Youth Underemployment", action: "Fund Year-Round Hospitality Skilling" },
    W5_MONSOON_EXPOSURE: { title: "W5 King-Tide & Sandbar Shore Inundation", action: "Build W5 Living Shoreline & Dunes" },
    W2_EXIT_SPILLOVER: { title: "W2 → W1 Promenade & Solar Hub Congestion", action: "Widen Eco-Transit Loop" },
    MAINTENANCE_BACKLOG: { title: "Boardwalk & Promenade Maintenance Backlog", action: "Ring-Fence 11% Coastal O&M Floor" },
    W6_PERI_URBAN_STRAIN: { title: "W6 Resort Corridor Water & Peak Transit Strain", action: "Expand Off-Peak Shuttle Links" },
  },
  visualPaths: {
    e_w3_w1: [[305, 650], [450, 620], [480, 440], [480, 265]],
    e_w2_w1: [[200, 175], [340, 175], [480, 265]],
    e_w1_w4: [[480, 265], [560, 500], [645, 700]],
    e_w3_w4: [[305, 650], [490, 690], [645, 700]],
    e_w2_w5: [[200, 175], [200, 90], [225, 25]],
    e_w5_w1: [[225, 25], [410, 45], [480, 265]],
    e_w4_w6: [[645, 700], [820, 600], [855, 215]],
    e_w5_w6: [[225, 25], [750, 25], [855, 215]],
    e_w3_w2: [[305, 650], [268, 510], [255.2, 417], [250, 390], [255.2, 363], [220, 250], [200, 175]],
  },
  labelAnchors: [
    [480, 265],
    [200, 175],
    [305, 650],
    [645, 700],
    [225, 25],
    [855, 215],
    [250, 390],
    [768, 408],
  ],
  floodBox: [225, 25, 250, 115, 2],
};

const mountainProfile: MapProfile = {
  id: "mountain",
  name: "Parvat-Nagar",
  shortName: "Mountain",
  region: "Himalayan Valley",
  tier: "Hill Municipal Board (Alpine Lake & Hydro Twin)",
  disclaimer:
    "Synthetic hill town calibrated to mountain-road & hydro benchmarks — illustrative scenario, not an audited forecast.",
  baseline: {
    year: 0,
    pop: 140000,
    GDP: 4200,
    g: 0.044,
    Y_ind: 1280,
    U_youth: 0.169,
    K_skill: 0.4,
    T_comm: 38.6,
    C_freight: 148,
    rho_cap: 0.86,
    H_infra: 64,
    R_mun: 86,
    CapEx: 28,
    OpEx: 31,
    D_fisc: 0.078,
    CSI: 55,
    M_risk: 0.34,
    assetBase: 360,
    debt: 52,
    backlog: 0,
  },
  discretionaryBudgetCapCr: 90,
  economy: {
    baseGrowth: 0.031,
    popScaleRef: 140000,
    gdpScaleRef: 4200,
    baseRevenueOwn: 38,
    baseRevenueGrant: 48,
    baseEstabExp: 36,
    baseCommuteMin: 38.6,
    baseFreightIndex: 148,
    baseAssetHealth: 64,
    baseYouthUr: 0.169,
    baseDebtMin: 16,
    bridgeCostPerYr: 24,
    widenCost: 16,
    siteBRsurcharge: 14,
    floodDamageMult: 1.3, // Flash-flood & debris-flow risk!
    drainMitigation: 0.26,
    popGrowthDefault: 0.012,
    costFactor: 1.22, // High-altitude slope construction premium!
  },
  wards: [
    { id: "W1", name: "Hill Bazaar Terrace", pop: 31000, popShare: 0.221, gdpShare: 0.22, elevationM: 1250, centroid: [515, 240], bottleneck: "Single-lane switchbacks jammed with orchard trucks" },
    { id: "W2", name: "Mine & Hydro Powerhouse", pop: 22000, popShare: 0.157, gdpShare: 0.32, elevationM: 1310, centroid: [155, 195], bottleneck: "Steep gorge cliff road limits ore & turbine hauling" },
    { id: "W3", name: "Orchard Mandi & Cold Storage", pop: 18000, popShare: 0.129, gdpShare: 0.18, elevationM: 1180, centroid: [185, 665], bottleneck: "Alpine lake gap adds 55-min apple spoilage detour" },
    { id: "W4", name: "Polytechnic & Hill University", pop: 23000, popShare: 0.164, gdpShare: 0.09, elevationM: 1340, centroid: [645, 695], bottleneck: "Out-migration of engineering graduates to plains" },
    { id: "W5", name: "Valley-Floor Meadows", pop: 19000, popShare: 0.136, gdpShare: 0.05, elevationM: 1090, centroid: [330, 40], bottleneck: "Cloudburst flash-flood exposure (~4,100 homes)" },
    { id: "W6", name: "Inns, Hot Springs & Ridge Homes", pop: 27000, popShare: 0.193, gdpShare: 0.14, elevationM: 1410, centroid: [855, 255], bottleneck: "Landslide-prone ridge access during monsoon" },
  ],
  edges: buildPairEdges([
    ["e_w3_w1", "W3", "W1", 9.8, 22.0, 2100, 1850, "detour"],
    ["e_w2_w1", "W2", "W1", 7.4, 17.5, 2200, 1950, "exit_arterial"],
    ["e_w1_w4", "W1", "W4", 7.0, 16.5, 1700, 1900, "arterial"],
    ["e_w3_w4", "W3", "W4", 8.9, 21.0, 1480, 1800, "ring"],
    ["e_w2_w5", "W2", "W5", 5.6, 13.8, 920, 1650, "lowland"],
    ["e_w5_w1", "W5", "W1", 5.2, 13.0, 960, 1650, "old_bridge"],
    ["e_w4_w6", "W4", "W6", 7.8, 18.2, 1520, 1750, "arterial"],
    ["e_w5_w6", "W5", "W6", 8.4, 19.0, 1400, 1700, "lowland"],
  ]),
  bridgeOptions: {
    siteA: {
      id: "siteA",
      label: "Lake Narrows Bridge A — Stable Bedrock (W3 <-> W2)",
      designSpeedKmph: 40,
      superelevationPct: 4,
      lengthKm: 2.9,
      t0: 8.2,
      capacity: 2900,
      assignedVolume: 1750,
      centerlineMeters: [[187.2, 417], [182, 390], [187.2, 363]],
    },
    siteB: {
      id: "siteB",
      label: "Ridge Crossing B — Forest Reserve & Fault Clash",
      designSpeedKmph: 40,
      superelevationPct: 4,
      lengthKm: 3.4,
      t0: 11.4,
      capacity: 1950,
      assignedVolume: 1750,
      centerlineMeters: [[746, 434], [768, 410], [746, 386]],
    },
  },
  agencyZones: [
    { id: "forest_reserve_row", agency: "Protected Alpine Forest", severity: "critical", polygonMeters: [[740, 355], [818, 355], [818, 465], [740, 465]] },
    { id: "landslide_fault_zone", agency: "Active Landslide Fault Zone", severity: "critical", polygonMeters: [[748, 382], [802, 382], [802, 438], [748, 438]] },
    { id: "w5_flash_flood_valley", agency: "W5 Flash-Flood Alluvial Fan", severity: "warning", polygonMeters: [[220, -40], [455, -40], [455, 105], [220, 105]] },
  ],
  presets: {
    statusQuo: { bridgeSite: "none", bridgeW3W2: false, widenW2Exit: false, youthCounselingCr: 0, opexRatio: 0.092, floodDrainCr: 0, extraCapexCr: 20, taxComplianceBoost: 0, popGrowth: 0.012, capGrantShare: 0 },
    capexOnly: { bridgeSite: "siteA", bridgeW3W2: true, widenW2Exit: false, youthCounselingCr: 0, opexRatio: 0.068, floodDrainCr: 0, extraCapexCr: 52, taxComplianceBoost: 0, popGrowth: 0.012, capGrantShare: 0 },
    optimal: { bridgeSite: "siteA", bridgeW3W2: true, widenW2Exit: true, youthCounselingCr: 10, opexRatio: 0.145, floodDrainCr: 16, extraCapexCr: 12, taxComplianceBoost: 0.12, popGrowth: 0.012, capGrantShare: 0.55 },
  },
  guidelines: {
    budgetCapCr: 90,
    omFloorRatio: 0.14,
    omFloorLabel: "14.0%",
    omStandard: "IRC:SP:48 Hill Roads",
    deficitCeiling: 0.15,
    giniMax: 0.35,
    preGadLabel: "Forest Reserve & Slope-Stability Gate",
    preGadRuleNote: "IRC:SP:48 · Zero blasting in active landslide fault zones. ",
    rowAgencyNote: "Forest Reserve / Landslide Fault",
    equityHint: "Rebalance hydro revenue to W4 polytechnic retention and W5 retaining walls.",
    floodLabel: "W5 Cloudburst Flash-Flood Zone",
    floodRiskNote: "Exposed (~4,100 Valley Homes at Risk)",
    schemesTag: "PMGSY · Special Hill Grant · AMRUT 2.0 · NAPS",
    shockLabels: ["Cloudburst", "Mine dip", "Influx"],
    sliderLabels: ["Switchbacks & tunnels", "Slope-safety O&M", "W5 check-dams & walls", "W4 hydro/tech skilling", "Hill-state grants"],
    toggleLabels: ["Gorge pass widening", "Ridge GIS tax", "W5 slope armor"],
  },
  painLabels: {
    W3_W2_FREIGHT_DETOUR: { title: "W3–W2 Orchard Cold-Chain Lake Detour", action: "Build Lake Narrows Bridge A" },
    W4_YOUTH_JOBLESSNESS: { title: "W4 Hill Polytechnic Graduate Out-Migration", action: "Fund Hydro & Eco-Tech Skilling" },
    W5_MONSOON_EXPOSURE: { title: "W5 Cloudburst Flash-Flood & Debris Exposure", action: "Build W5 Retaining & Check-Dams" },
    W2_EXIT_SPILLOVER: { title: "W2 → W1 Gorge Ore-Truck Bottleneck", action: "Widen Gorge Approach Switchback" },
    MAINTENANCE_BACKLOG: { title: "Landslide & Freeze-Thaw Slope Backlog", action: "Ring-Fence 14% Hill-Road O&M Floor" },
    W6_PERI_URBAN_STRAIN: { title: "W6 Ridge Inns & Hot-Springs Access Strain", action: "Upgrade All-Weather Ridge Transit" },
  },
  visualPaths: {
    e_w3_w1: [[185, 665], [385, 640], [515, 450], [515, 240]],
    e_w2_w1: [[155, 195], [340, 210], [515, 240]],
    e_w1_w4: [[515, 240], [585, 480], [645, 695]],
    e_w3_w4: [[185, 665], [430, 700], [645, 695]],
    e_w2_w5: [[155, 195], [220, 100], [330, 40]],
    e_w5_w1: [[330, 40], [450, 120], [515, 240]],
    e_w4_w6: [[645, 695], [820, 610], [855, 255]],
    e_w5_w6: [[330, 40], [740, 65], [855, 255]],
    e_w3_w2: [[185, 665], [188, 510], [187.2, 417], [182, 390], [187.2, 363], [170, 255], [155, 195]],
  },
  labelAnchors: [
    [515, 240],
    [155, 195],
    [185, 665],
    [645, 695],
    [330, 40],
    [855, 255],
    [182, 390],
    [768, 410],
  ],
  floodBox: [330, 40, 260, 125, 2],
};

export const MAP_PROFILES: Record<MapId, MapProfile> = {
  city: cityProfile,
  coastal: coastalProfile,
  beach: beachProfile,
  mountain: mountainProfile,
};

export function getMapProfile(mapId: MapId = "city"): MapProfile {
  return MAP_PROFILES[mapId] ?? cityProfile;
}
