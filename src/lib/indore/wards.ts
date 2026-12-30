import cityData from "../../data/city.json";
import { clamp, PRESET_POLICIES, runSimulation } from "../engine/simulate";
import type {
  CityState,
  PolicyVector,
  WardConfig,
  WardId,
} from "../engine/types";
import type { Point } from "./geo";

export type TimelineYear = 0 | 1 | 3 | 5 | 10;
export const TIMELINE_YEARS: TimelineYear[] = [0, 1, 3, 5, 10];

export type PolicyPresetId = "statusQuo" | "capexOnly" | "optimal";

export type HeatmapMode =
  | "off"
  | "land_current"
  | "land_projected"
  | "land_change"
  | "economic"
  | "population"
  | "traffic"
  | "infrastructure";

export type IndoreWardDef = {
  id: WardId;
  shortName: string;
  name: string;
  character: "bazaar" | "industrial" | "logistics" | "university" | "riverside" | "residential";
  color: string;
  hex: number;
  centroid: Point;
  polygon: Point[];
  landmarks: string[];
  description: string;
  trafficWeight: number;
  pedWeight: number;
  truckShare: number;
  // Relative base accessibility/land factor calibrated qualitatively (NOT real Rs/sqft!)
  baseLandFactor: number;
};

// Six geographically meaningful, non-overlapping zones covering central Indore's
// mapped OSM extract, aligned to major roads (MG Road, Jawahar Marg, Dhar/MOG Line Rd,
// RNT Marg, Bhawarkuwa/Sapna Sangeeta Rd) and the Saraswati / Kanh river corridor.
// Note: These are indicative study-zone boundaries calibrated to the 6-ward Malwa-Nagar
// simulation model, NOT official Indore Municipal Corporation (IMC) statutory ward polygons.
export const INDORE_WARDS: IndoreWardDef[] = [
  {
    id: "W1",
    shortName: "Old Bazaar",
    name: "Old Bazaar & Rajwada Core",
    character: "bazaar",
    color: "#c87b2d",
    hex: 0xc87b2d,
    centroid: [150, -450],
    polygon: [
      [-850, -1480],
      [1080, -1480],
      [1080, -280],
      [560, -130],
      [120, -120],
      [-550, -220],
      [-850, -420],
    ],
    landmarks: ["Rajwada Square", "Gopal Mandir", "Jawahar Marg", "M.G.ROAD"],
    description:
      "Dense heritage retail & textile bazaar core around Rajwada, Gopal Mandir, and Neema Market.",
    trafficWeight: 1.45,
    pedWeight: 1.65,
    truckShare: 0.03,
    baseLandFactor: 1.32,
  },
  {
    id: "W4",
    shortName: "University",
    name: "University & Transit Cluster",
    character: "university",
    color: "#5b6ea8",
    hex: 0x5b6ea8,
    centroid: [1620, -1100],
    polygon: [
      [1080, -1480],
      [2120, -1480],
      [2120, -560],
      [1080, -560],
    ],
    landmarks: ["Indore Junction Platform 5/6", "Central Library", "Gandhi Hall", "Rajkumar Bridge"],
    description:
      "Institutional & rail transit zone encompassing SGSITS campus departments, Gandhi Hall, and Indore Junction.",
    trafficWeight: 1.15,
    pedWeight: 1.45,
    truckShare: 0.04,
    baseLandFactor: 1.12,
  },
  {
    id: "W2",
    shortName: "Industrial Belt",
    name: "Industrial & Commercial Belt",
    character: "industrial",
    color: "#586e75",
    hex: 0x586e75,
    centroid: [1600, -120],
    polygon: [
      [1080, -560],
      [2120, -560],
      [2120, 420],
      [1080, 420],
      [560, 120],
      [560, -130],
      [1080, -280],
    ],
    landmarks: ["Central Mall", "Tata industry", "Gandhi Pratima Square", "Shastri Flyover"],
    description:
      "Commercial & industrial belt featuring Central Mall, Tata industry (20 m recorded height), and RNT Marg.",
    trafficWeight: 1.35,
    pedWeight: 1.15,
    truckShare: 0.16,
    baseLandFactor: 1.24,
  },
  {
    id: "W3",
    shortName: "Bhawarkuwa Hub",
    name: "Bhawarkuwa & Logistics Hub",
    character: "logistics",
    color: "#2b8a6b",
    hex: 0x2b8a6b,
    centroid: [1220, 960],
    polygon: [
      [560, 120],
      [1080, 420],
      [2120, 420],
      [2120, 1520],
      [560, 1520],
    ],
    landmarks: ["Bhawarkuwa Road", "Sapna Sangeeta Road"],
    description:
      "Southern logistics, market & student-commercial hub spanning Bhawarkuwa ROB and Sapna Sangeeta Road.",
    trafficWeight: 1.28,
    pedWeight: 1.2,
    truckShare: 0.18,
    baseLandFactor: 1.06,
  },
  {
    id: "W5",
    shortName: "Riverside",
    name: "Saraswati–Kanh Riverside",
    character: "riverside",
    color: "#2b87a8",
    hex: 0x2b87a8,
    centroid: [120, 520],
    polygon: [
      [-550, -220],
      [120, -120],
      [560, -130],
      [560, 1520],
      [-550, 1520],
      [-680, 980],
    ],
    landmarks: ["Kanh River"],
    description:
      "Low-lying Saraswati–Kanh river corridor with monsoon inundation exposure and heritage bridge crossings.",
    trafficWeight: 0.92,
    pedWeight: 0.95,
    truckShare: 0.05,
    baseLandFactor: 0.84,
  },
  {
    id: "W6",
    shortName: "Peri-Urban",
    name: "West Residential & Peri-Urban",
    character: "residential",
    color: "#8a6d9c",
    hex: 0x8a6d9c,
    centroid: [-1320, 320],
    polygon: [
      [-2050, -1480],
      [-850, -1480],
      [-850, -420],
      [-550, -220],
      [-680, 980],
      [-550, 1520],
      [-2050, 1520],
    ],
    landmarks: ["Bada Ganapati Temple"],
    description:
      "Western residential neighbourhoods, schools, and growing peri-urban corridor along Dhar & Annapurna roads.",
    trafficWeight: 0.82,
    pedWeight: 0.85,
    truckShare: 0.06,
    baseLandFactor: 0.92,
  },
];

export const WARD_BY_ID: Record<WardId, IndoreWardDef> = Object.fromEntries(
  INDORE_WARDS.map((w) => [w.id, w]),
) as Record<WardId, IndoreWardDef>;

export const WARD_IDS: WardId[] = ["W1", "W2", "W3", "W4", "W5", "W6"];

// Clip ward polygons to map boundaries (3200m × 2800m platform)
const MAP_BOUNDS = {
  minX: -1600,
  maxX: +1600,
  minZ: -1400,
  maxZ: +1400,
};

function clipPolygonToBounds(polygon: Point[]): Point[] {
  // Sutherland-Hodgman polygon clipping algorithm
  let output = [...polygon];
  
  // Clip against each edge of the bounding rectangle
  const edges: Array<[string, number]> = [
    ['left', MAP_BOUNDS.minX],
    ['right', MAP_BOUNDS.maxX],
    ['bottom', MAP_BOUNDS.minZ],
    ['top', MAP_BOUNDS.maxZ],
  ];
  
  for (const [edge, bound] of edges) {
    const input = output;
    output = [];
    
    for (let i = 0; i < input.length; i++) {
      const current = input[i];
      const next = input[(i + 1) % input.length];
      
      const currentInside = isInsideEdge(current, edge, bound);
      const nextInside = isInsideEdge(next, edge, bound);
      
      if (currentInside && nextInside) {
        // Both inside: add next point
        output.push(next);
      } else if (currentInside && !nextInside) {
        // Leaving: add intersection
        const intersection = getIntersection(current, next, edge, bound);
        if (intersection) output.push(intersection);
      } else if (!currentInside && nextInside) {
        // Entering: add intersection and next
        const intersection = getIntersection(current, next, edge, bound);
        if (intersection) output.push(intersection);
        output.push(next);
      }
      // Both outside: add nothing
    }
  }
  
  return output;
}

function isInsideEdge(point: Point, edge: string, bound: number): boolean {
  const [x, z] = point;
  switch (edge) {
    case 'left': return x >= bound;
    case 'right': return x <= bound;
    case 'bottom': return z >= bound;
    case 'top': return z <= bound;
    default: return false;
  }
}

function getIntersection(p1: Point, p2: Point, edge: string, bound: number): Point | null {
  const [x1, z1] = p1;
  const [x2, z2] = p2;
  
  if (edge === 'left' || edge === 'right') {
    if (x1 === x2) return null; // Parallel to edge
    const t = (bound - x1) / (x2 - x1);
    if (t < 0 || t > 1) return null;
    return [bound, z1 + t * (z2 - z1)];
  } else {
    if (z1 === z2) return null; // Parallel to edge
    const t = (bound - z1) / (z2 - z1);
    if (t < 0 || t > 1) return null;
    return [x1 + t * (x2 - x1), bound];
  }
}

// Create clipped versions of ward polygons that stay within map bounds
export const CLIPPED_WARD_POLYGONS: Record<WardId, Point[]> = Object.fromEntries(
  INDORE_WARDS.map((w) => [w.id, clipPolygonToBounds(w.polygon)])
) as Record<WardId, Point[]>;

export function pointInPolygon(x: number, z: number, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function wardForPoint(x: number, z: number): WardId {
  for (const w of INDORE_WARDS) {
    if (pointInPolygon(x, z, w.polygon)) return w.id;
  }
  // Fallback to nearest ward centroid for far-edge road segments extending past central extract
  let best: WardId = "W1";
  let bestD = Infinity;
  for (const w of INDORE_WARDS) {
    const d = Math.hypot(x - w.centroid[0], z - w.centroid[1]);
    if (d < bestD) {
      bestD = d;
      best = w.id;
    }
  }
  return best;
}

export function wardAreaKm2(w: IndoreWardDef): number {
  let area = 0;
  const p = w.polygon;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    area += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]);
  }
  return Math.max(0.1, Math.abs(area) / 2 / 1_000_000);
}

export type WardEconomySnapshot = {
  id: WardId;
  shortName: string;
  name: string;
  color: string;
  year: number;
  // Directly from existing runSimulation() + city.json shares
  population: number;
  popShare: number;
  popGrowthPct: number;
  netPopChangeYear: number;
  // Engine-level model proxies (explicitly labeled as shared/allocated from municipal engine)
  gdpCr: number;
  gdpShare: number;
  industrialSharePct: number;
  commercialSharePct: number;
  municipalInflowCr: number; // allocated R_mun (revenue)
  municipalOutflowCr: number; // allocated CapEx + OpEx
  fiscalDeficitPct: number;
  infraHealth: number; // H_infra (0..100)
  commuteMin: number; // T_comm
  youthUnempPct: number;
  sentimentCSI: number;
  floodRiskScore: number; // 0..100
  // Density per ward study area
  densityPerKm2: number;
  // Derived land-value index (base 100 = city Y0 average; NOT actual Rs/sqft!)
  landValueCurrentIndex: number;
  landValueProjectedIndex: number;
  landValueChangePct: number;
  // Normalized heatmap intensities [0..1]
  metrics: Record<Exclude<HeatmapMode, "off">, number>;
  // Exact engine bottleneck text from city.json
  bottleneck: string;
  areaKm2: number;
};

export type CityEconomyBundle = {
  year: TimelineYear;
  preset: PolicyPresetId;
  history: CityState[];
  current: CityState;
  baselineY0: CityState;
  wards: Record<WardId, WardEconomySnapshot>;
};

export function computeCityEconomy(
  year: TimelineYear,
  preset: PolicyPresetId = "optimal",
): CityEconomyBundle {
  const policy: PolicyVector = PRESET_POLICIES[preset];
  const history = runSimulation(policy, {}, 10);
  const y0 = history[0];
  const cur = history[year];
  const prev = history[Math.max(0, year - 1)];

  const baseGdp = y0.GDP;
  const wardConfigs = cityData.wards as WardConfig[];

  const wards = {} as Record<WardId, WardEconomySnapshot>;

  for (const def of INDORE_WARDS) {
    const wc = wardConfigs.find((x) => x.id === def.id)!;
    const areaKm2 = wardAreaKm2(def);

    // Engine-backed population & GDP allocation using city.json shares
    const population = Math.round(cur.pop * wc.popShare);
    const prevPop = Math.round(prev.pop * wc.popShare);
    const netPopChangeYear = year === 0 ? Math.round(population * policy.popGrowth) : population - prevPop;
    const popGrowthPct =
      prevPop > 0 ? ((population - prevPop) / prevPop) * 100 : policy.popGrowth * 100;

    const gdpCr = cur.GDP * wc.gdpShare;
    const gdpGrowthMult = cur.GDP / baseGdp;

    // Municipal cash inflow (R_mun) & outflow (CapEx + OpEx) allocated by economic/pop share
    const cashShare = 0.5 * wc.gdpShare + 0.5 * wc.popShare;
    const municipalInflowCr = cur.R_mun * cashShare;
    const municipalOutflowCr = (cur.CapEx + cur.OpEx) * cashShare;

    // Ward-specific economic mix tags (qualitative descriptors consistent with city.json)
    const industrialSharePct =
      def.id === "W2" ? 58 : def.id === "W3" ? 32 : def.id === "W1" ? 12 : def.id === "W6" ? 14 : 8;
    const commercialSharePct =
      def.id === "W1" ? 72 : def.id === "W2" ? 34 : def.id === "W3" ? 48 : def.id === "W4" ? 38 : def.id === "W6" ? 32 : 22;

    const floodRiskScore = def.id === "W5" ? (policy.floodDrainCr > 0 && year >= 2 ? 28 : 82) : 14;
    const youthUnempPct =
      def.id === "W4" ? cur.U_youth * 100 * 1.25 : cur.U_youth * 100 * 0.92;
    const infraAccessScore = clamp(
      cur.H_infra * (def.id === "W5" ? 0.88 : def.id === "W6" ? 0.94 : def.id === "W1" ? 1.04 : 1.0),
      15,
      98,
    );

    // Derived Land-Value Projection Index (Base 100 at city Y0 average).
    // Computed strictly from real engine state trajectories; NOT live Rs/sqft prices.
    const y0AccessBonus = def.baseLandFactor * 100;
    const infraLift = (cur.H_infra - 72) * 0.55;
    const commuteLift = (31.4 - cur.T_comm) * 0.85;
    const sentimentLift = (cur.CSI - 58) * 0.45;
    const floodPenalty = def.id === "W5" ? (policy.floodDrainCr > 0 && year >= 2 ? 3 : 11) : 0;
    const growthMultiplier = Math.pow(gdpGrowthMult, def.id === "W2" || def.id === "W1" ? 0.82 : 0.72);
    const landValueCurrentIndex = Number(
      (y0AccessBonus * (def.id === "W5" ? 0.92 : 1.0)).toFixed(1),
    );
    const landValueProjectedIndex = Number(
      Math.max(
        40,
        (y0AccessBonus * growthMultiplier + infraLift + commuteLift + sentimentLift - floodPenalty),
      ).toFixed(1),
    );
    const landValueChangePct = Number(
      (((landValueProjectedIndex - landValueCurrentIndex) / landValueCurrentIndex) * 100).toFixed(1),
    );

    const densityPerKm2 = Math.round(population / areaKm2);

    wards[def.id] = {
      id: def.id,
      shortName: def.shortName,
      name: def.name,
      color: def.color,
      year,
      population,
      popShare: wc.popShare,
      popGrowthPct,
      netPopChangeYear,
      gdpCr,
      gdpShare: wc.gdpShare,
      industrialSharePct,
      commercialSharePct,
      municipalInflowCr,
      municipalOutflowCr,
      fiscalDeficitPct: cur.D_fisc * 100,
      infraHealth: infraAccessScore,
      commuteMin: cur.T_comm * (def.id === "W3" && preset === "statusQuo" ? 1.18 : 1.0),
      youthUnempPct,
      sentimentCSI: cur.CSI,
      floodRiskScore,
      densityPerKm2,
      landValueCurrentIndex,
      landValueProjectedIndex,
      landValueChangePct,
      metrics: {
        land_current: clamp((landValueCurrentIndex - 75) / 68, 0, 1),
        land_projected: clamp((landValueProjectedIndex - 75) / 145, 0, 1),
        land_change: clamp(landValueChangePct / 85, 0, 1),
        economic: clamp(wc.gdpShare / 0.31, 0, 1),
        population: clamp(densityPerKm2 / 30000, 0, 1),
        traffic: clamp((def.trafficWeight - 0.65) / 0.9, 0, 1),
        infrastructure: clamp(1 - infraAccessScore / 100, 0, 1),
      },
      bottleneck: wc.bottleneck,
      areaKm2,
    };
  }

  return {
    year,
    preset,
    history,
    current: cur,
    baselineY0: y0,
    wards,
  };
}

// Smooth cool-green -> yellow -> orange -> red heatmap ramp (per user spec)
export function heatmapColorRGB(t: number): [number, number, number] {
  const x = clamp(t, 0, 1);
  if (x < 0.33) {
    const k = x / 0.33;
    return [0.16 + 0.78 * k, 0.72 + 0.14 * k, 0.42 - 0.24 * k]; // cool green -> yellow
  }
  if (x < 0.66) {
    const k = (x - 0.33) / 0.33;
    return [0.94 + 0.02 * k, 0.86 - 0.32 * k, 0.18 - 0.06 * k]; // yellow -> orange
  }
  const k = (x - 0.66) / 0.34;
  return [0.96 - 0.12 * k, 0.54 - 0.34 * k, 0.12 + 0.04 * k]; // orange -> red
}
