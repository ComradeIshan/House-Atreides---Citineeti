import { updateVehicleElevation } from './trafficIntegration';
import type { Point, Way } from "./geo";
import { level, type Graph } from "./network";
import type { WardId } from "../engine/types";
import { WARD_BY_ID, WARD_IDS, wardForPoint } from "./wards";

export type VehicleKind = "car" | "two_wheeler" | "auto" | "bus" | "delivery" | "truck";
export type DensityPreset = "low" | "medium" | "high";
export type SimSpeed = 1 | 2 | 5;
export type SignalColor = "green" | "yellow" | "red";

export type VehicleSpec = {
  length: number;
  width: number;
  height: number;
  maxSpeedFactor: number;
  accel: number;
  decel: number;
  gap: number;
  weight: number;
  colors: number[];
};

// Realistic Indian urban vehicle specifications & muted everyday palette (Indore).
export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  two_wheeler: {
    length: 2.1,
    width: 0.78,
    height: 1.35,
    maxSpeedFactor: 0.96,
    accel: 3.1,
    decel: 5.5,
    gap: 1.4,
    weight: 0.41,
    colors: [0x26292e, 0x3b4148, 0x6b2824, 0x1f3d5a, 0xc7ccd1, 0x4b4238],
  },
  car: {
    length: 4.2,
    width: 1.78,
    height: 1.48,
    maxSpeedFactor: 1.0,
    accel: 2.4,
    decel: 5.0,
    gap: 2.1,
    weight: 0.27,
    colors: [0xe6e7e3, 0xb8bec2, 0x5c646b, 0x2c3e50, 0x6e2d2d, 0xa89b87, 0x364940],
  },
  auto: {
    length: 2.9,
    width: 1.35,
    height: 1.75,
    maxSpeedFactor: 0.76,
    accel: 2.0,
    decel: 4.6,
    gap: 1.6,
    weight: 0.16,
    colors: [0x2c6e49, 0x276242, 0x1f5338], // Indore green-yellow auto-rickshaws
  },
  delivery: {
    length: 4.8,
    width: 1.9,
    height: 2.25,
    maxSpeedFactor: 0.78,
    accel: 1.6,
    decel: 4.2,
    gap: 2.5,
    weight: 0.08,
    colors: [0xdad8d0, 0xc8c4b8, 0x4c6273, 0x8a6d43],
  },
  truck: {
    length: 7.4,
    width: 2.35,
    height: 3.25,
    maxSpeedFactor: 0.62,
    accel: 1.0,
    decel: 3.4,
    gap: 3.5,
    weight: 0.05,
    colors: [0x9e5d38, 0x48627a, 0x5c6e55, 0xc2954b],
  },
  bus: {
    length: 10.6,
    width: 2.45,
    height: 3.1,
    maxSpeedFactor: 0.68,
    accel: 1.2,
    decel: 3.8,
    gap: 3.2,
    weight: 0.06,
    colors: [0x235963, 0x8c342f, 0xd4cfc2, 0x2e5e4e], // Indore city/iBus-inspired muted tones
  },
};

export const VEHICLE_KINDS: VehicleKind[] = [
  "car",
  "two_wheeler",
  "auto",
  "bus",
  "delivery",
  "truck",
];

// Deterministic PRNG (Mulberry32) so simulations are reproducible.
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// In local coordinates (x = east, z = south), looking along unit tangent (tx, tz),
// the Indian LEFT-hand side normal is (tz, -tx).
export function leftNormal(tx: number, tz: number): Point {
  return [tz, -tx];
}

export function roadElevation(t: Record<string, string>) {
  return 0.35 + Math.max(-0.2, level(t) * 4);
}

export function roadHalfWidth(t: Record<string, string>, lanes: number) {
  if (t.waterway) return t.waterway === "river" ? 9 : 2;
  if (t.railway) return 2;
  if (t.highway === "steps" || t.highway === "footway" || t.highway === "path")
    return 1.2;
  return Math.max(2.6, lanes * 1.65);
}

function isMajorWay(t: Record<string, string>) {
  return /^(primary|secondary|tertiary)/.test(t.highway ?? "");
}

function isOneWay(t: Record<string, string>) {
  return t.oneway
    ? ["yes", "1", "true", "-1"].includes(t.oneway)
    : t.junction === "roundabout";
}

function angleDiff(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

export type EdgeGeom = {
  index: number;
  from: number;
  to: number;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  tx: number;
  tz: number;
  length: number;
  elevation: number;
  halfWidth: number;
  oneWay: boolean;
  major: boolean;
  rank: number; // 3 primary, 2 secondary, 1 tertiary, 0 local
  lanesPerDir: number;
  speedMs: number;
  wayId: string;
  angle: number;
};

export type SignalArm = {
  edgeIndex: number;
  phase: 0 | 1; // 0 = axis A, 1 = axis B
  stopDist: number; // distance from `to` node back along edge
  heading: number; // incoming travel direction angle
  normalX: number;
  normalZ: number;
  elevation: number;
  poleX: number;
  poleZ: number;
};

export type TrafficSignal = {
  id: number;
  node: number;
  x: number;
  z: number;
  elevation: number;
  arms: SignalArm[];
  cycle: number;
  green0: number;
  green1: number;
  yellow: number;
  allRed: number;
  timer: number;
  phase: 0 | 1;
  state: "green" | "yellow" | "all-red";
  major: boolean;
};

export type Vehicle = {
  pitch?: number;
  id: number;
  kind: VehicleKind;
  color: number;
  edge: number;
  nextEdge: number; // -1 if undecided
  s: number; // distance along current edge [0, length]
  lane: number; // 0 = leftmost lane, 1 = inner lane (on wider roads)
  laneOffset: number; // current lateral left offset from centerline (m)
  targetLaneOffset: number;
  speed: number; // m/s
  desiredSpeedFactor: number;
  x: number;
  y: number;
  z: number;
  heading: number; // radians, atan2(dx, dz)
  braking: boolean;
  waiting: boolean;
  turnProgress: number; // <0 when travelling on edge, [0,1] during smooth intersection turn
  turnStartX: number;
  turnStartZ: number;
  turnStartY: number;
  turnCtrlX: number;
  turnCtrlZ: number;
  turnEndX: number;
  turnEndZ: number;
  turnEndY: number;
  turnLength: number;
  prevEdge: number;
};

export type SidewalkEdge = {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  tx: number;
  tz: number;
  length: number;
  y: number;
  side: -1 | 1;
  next: number[];
  crossAtNode?: number; // signal node id if connected to a crosswalk
  signalNodeId?: number;
};

export type Crosswalk = {
  id: number;
  signalIndex: number;
  edgeIndex: number;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  cx: number;
  cz: number;
  tx: number;
  tz: number;
  length: number;
  y: number;
  phaseBlockedBy: 0 | 1; // pedestrians cross only when this vehicular phase is RED
};

export type Pedestrian = {
  id: number;
  mode: "sidewalk" | "crossing" | "waiting";
  sidewalk: number;
  crosswalk: number;
  dir: 1 | -1;
  s: number;
  speed: number;
  phase: number; // walk stride phase
  color: number;
  x: number;
  y: number;
  z: number;
  heading: number;
};

export type WardLiveStats = {
  vehicles: number;
  pedestrians: number;
  avgSpeedKmh: number;
  congestionPct: number;
};

export type SimStats = {
  activeVehicles: number;
  byKind: Record<VehicleKind, number>;
  activePedestrians: number;
  avgSpeedKmh: number;
  congestionPct: number;
  congestionLevel: "Smooth" | "Moderate" | "Heavy" | "Congested";
  waitingAtSignals: number;
  trafficDensity: number; // vehicles per active km
  activeSignals: number;
  simTimeSec: number;
  simulatingOnKm: number;
  byWard: Record<WardId, WardLiveStats>;
};

export type SimOptions = {
  seed?: number;
  density?: DensityPreset;
  pedestrianDensity?: DensityPreset;
  signalsEnabled?: boolean;
  pedestriansEnabled?: boolean;
  maxVehiclesOverride?: number;
  maxPedestriansOverride?: number;
  // Spatial focus bbox (in local metres) for concentrating activity around mapped buildings
  focusBounds?: [number, number, number, number];
};

const PED_COLORS = [
  0x2c4a6e, 0x7c3b36, 0x3b6653, 0xb8863e, 0xd4cdc0, 0x5c476b, 0x8f5b3a,
  0x4d5b66, 0xa34d55,
];

function densityTargets(preset: DensityPreset): {
  vehicles: number;
  pedestrians: number;
} {
  // Massively increased density for vibrant, busy city feel
  if (preset === "low") return { vehicles: 1200, pedestrians: 2400 };
  if (preset === "high") return { vehicles: 2800, pedestrians: 5600 };  // VERY DENSE!
  return { vehicles: 2000, pedestrians: 4000 };  // DENSE default
}

function wayRank(t: Record<string, string>) {
  const h = t.highway ?? "";
  if (/^primary/.test(h)) return 3;
  if (/^secondary/.test(h)) return 2;
  if (/^tertiary/.test(h)) return 1;
  return 0;
}

export class IndoreSimulation {
  readonly graph: Graph;
  readonly edgeGeoms: EdgeGeom[];
  readonly outEdges: number[][];
  readonly inEdges: number[][];
  readonly coreSet: Set<number>;
  readonly signals: TrafficSignal[];
  readonly signalByNode: Map<number, number>;
  readonly signalArmByEdge: Map<number, { signalIndex: number; arm: SignalArm }>;
  readonly crosswalks: Crosswalk[];
  readonly sidewalks: SidewalkEdge[];
  readonly activeEdgePool: number[];
  readonly majorEdgePool: number[];
  readonly activeRoadKm: number;

  // Live mutable arrays
  vehicles: Vehicle[] = [];
  pedestrians: Pedestrian[] = [];
  edgeVehicleLists: number[][]; // per edge list of vehicle indices in `vehicles`
  edgeDensity: Float32Array; // smoothed [0..1.5+] density ratio per edge
  edgeTier: Uint8Array; // 0 green, 1 yellow, 2 red
  edgeAvgSpeed: Float32Array; // m/s per edge

  // Settings
  running = true;
  speedMultiplier: SimSpeed = 1;
  density: DensityPreset;
  pedestrianDensity: DensityPreset;
  signalsEnabled: boolean;
  pedestriansEnabled: boolean;
  simTime = 0;

  private rng: () => number;
  private seed: number;
  private maxVehiclesOverride?: number;
  private maxPedestriansOverride?: number;
  private focusBounds: [number, number, number, number];
  private statsTimer = 0;
  private cachedStats: SimStats;

  constructor(graph: Graph, ways: Way[] = [], options: SimOptions = {}) {
    this.graph = graph;
    this.seed = options.seed ?? 20260417;
    this.rng = mulberry32(this.seed);
    this.density = options.density ?? "medium";
    this.pedestrianDensity = options.pedestrianDensity ?? options.density ?? "medium";
    this.signalsEnabled = options.signalsEnabled ?? true;
    this.pedestriansEnabled = options.pedestriansEnabled ?? true;
    this.maxVehiclesOverride = options.maxVehiclesOverride;
    this.maxPedestriansOverride = options.maxPedestriansOverride;
    // Focus primarily around the dense Indore building extract (-2000..2100, -1600..1600)
    this.focusBounds = options.focusBounds ?? [-2150, -1650, 2200, 1650];

    this.coreSet = new Set(graph.core);
    this.outEdges = graph.points.map(() => []);
    this.inEdges = graph.points.map(() => []);

    this.edgeGeoms = graph.edges.map((e, index) => {
      const a = graph.points[e.from];
      const b = graph.points[e.to];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const length = Math.max(0.01, Math.hypot(dx, dz));
      const oneWay = isOneWay(e.way.t);
      const lanesPerDir = Math.max(
        1,
        Math.min(3, Math.floor(e.lanes / (oneWay ? 1 : 2))),
      );
      const rank = wayRank(e.way.t);
      this.outEdges[e.from].push(index);
      this.inEdges[e.to].push(index);
      return {
        index,
        from: e.from,
        to: e.to,
        ax: a[0],
        az: a[1],
        bx: b[0],
        bz: b[1],
        tx: dx / length,
        tz: dz / length,
        length: e.alignment ? e.length : length,
        elevation: e.alignment?.[0].y ?? e.surfaceY ?? roadElevation(e.way.t),
        halfWidth: roadHalfWidth(e.way.t, e.lanes),
        oneWay,
        major: isMajorWay(e.way.t),
        rank,
        lanesPerDir,
        speedMs: Math.max(3.5, Math.min(13.9, (e.speed || 25) / 3.6)),
        wayId: e.way.id,
        angle: Math.atan2(dx, dz),
      };
    });

    // Build weighted pools of core edges inside the visible urban focus area
    this.activeEdgePool = [];
    this.majorEdgePool = [];
    let activeMeters = 0;
    const seenUndir = new Set<string>();
    const [fx0, fz0, fx1, fz1] = this.focusBounds;
    for (const eg of this.edgeGeoms) {
      if (!this.coreSet.has(eg.from) || !this.coreSet.has(eg.to)) continue;
      if (eg.length < 6) continue;
      const mx = (eg.ax + eg.bx) * 0.5;
      const mz = (eg.az + eg.bz) * 0.5;
      const inFocus = mx >= fx0 && mx <= fx1 && mz >= fz0 && mz <= fz1;
      if (!inFocus && !eg.major) continue;
      if (inFocus) {
        const uk = eg.from < eg.to ? `${eg.from}-${eg.to}` : `${eg.to}-${eg.from}`;
        if (!seenUndir.has(uk)) {
          seenUndir.add(uk);
          activeMeters += eg.length;
        }
      }
      // Weight by road rank and segment length so main Indore corridors carry realistic density
      const copies = inFocus
        ? eg.rank === 3
          ? 6
          : eg.rank === 2
            ? 5
            : eg.rank === 1
              ? 3
              : eg.length > 20
                ? 1
                : 0
        : eg.rank >= 2
          ? 1
          : 0;
      for (let c = 0; c < copies; c++) {
        this.activeEdgePool.push(eg.index);
        if (eg.major) this.majorEdgePool.push(eg.index);
      }
    }
    // Fallback if a tiny synthetic test graph lies outside default focus bounds
    if (!this.activeEdgePool.length) {
      for (const eg of this.edgeGeoms) {
        if (this.coreSet.has(eg.from) && this.coreSet.has(eg.to)) {
          this.activeEdgePool.push(eg.index);
          if (eg.major) this.majorEdgePool.push(eg.index);
          activeMeters += eg.length;
        }
      }
    }
    if (!this.majorEdgePool.length) this.majorEdgePool = [...this.activeEdgePool];
    this.activeRoadKm = Math.max(0.1, activeMeters / 1000);

    this.edgeVehicleLists = this.edgeGeoms.map(() => []);
    this.edgeDensity = new Float32Array(this.edgeGeoms.length);
    this.edgeTier = new Uint8Array(this.edgeGeoms.length);
    this.edgeAvgSpeed = new Float32Array(this.edgeGeoms.length);

    // Build signalized intersections & crosswalks
    const { signals, signalByNode, signalArmByEdge, crosswalks } =
      this.buildSignals();
    this.signals = signals;
    this.signalByNode = signalByNode;
    this.signalArmByEdge = signalArmByEdge;
    this.crosswalks = crosswalks;

    // Build sidewalk network from real footways + curbs of mapped major streets
    this.sidewalks = this.buildSidewalks(ways);

    // Populate initial state
    this.spawnEntities();
    this.cachedStats = this.computeStats();
  }

  private buildSignals() {
    const signals: TrafficSignal[] = [];
    const signalByNode = new Map<number, number>();
    const signalArmByEdge = new Map<number, { signalIndex: number; arm: SignalArm }>();
    const crosswalks: Crosswalk[] = [];

    const [fx0, fz0, fx1, fz1] = this.focusBounds;
    // Rank candidate nodes by total incident way count + road hierarchy
    const candidates: { node: number; score: number; major: boolean; elev: number }[] = [];

    for (const node of this.graph.core) {
      const p = this.graph.points[node];
      if (
        p[0] < fx0 + 60 ||
        p[0] > fx1 - 60 ||
        p[1] < fz0 + 60 ||
        p[1] > fz1 - 60
      )
        continue;
      const ins = this.inEdges[node].filter(i => !this.graph.edges[i].alignment);
      const outs = this.outEdges[node].filter(i => !this.graph.edges[i].alignment);
      if (ins.length < 2 || ins.length + outs.length < 4) continue;
      const distinctWays = new Set<string>();
      let maxRank = 0;
      let elev = 0.35;
      let elevMismatch = false;
      for (const ei of ins) {
        const eg = this.edgeGeoms[ei];
        distinctWays.add(eg.wayId);
        if (eg.rank > maxRank) maxRank = eg.rank;
        if (eg.elevation > elev) elev = eg.elevation;
        if (Math.abs(eg.elevation - 0.35) > 1.5) elevMismatch = true;
      }
      for (const ei of outs) {
        distinctWays.add(this.edgeGeoms[ei].wayId);
      }
      // Skip flyover ramps/grade-separated crossings and tiny alleys
      if (elevMismatch) continue;
      if (distinctWays.size < 2) continue;
      if (maxRank === 0 && ins.length < 4) continue;
      // Avoid very short stub junctions
      const hasDecentArm = ins.some((ei) => this.edgeGeoms[ei].length > 14);
      if (!hasDecentArm) continue;
      const score = maxRank * 10 + distinctWays.size * 3 + ins.length;
      candidates.push({ node, score, major: maxRank >= 2, elev });
    }

    candidates.sort((a, b) => b.score - a.score);

    // Spatial grid to enforce minimum spacing (~145 m) between simulated signals
    const cellSize = 150;
    const placed = new Map<string, Point[]>();
    const minDist = 145;
    const maxSignals = 48;

    for (const c of candidates) {
      if (signals.length >= maxSignals) break;
      const p = this.graph.points[c.node];
      const gx = Math.floor(p[0] / cellSize);
      const gz = Math.floor(p[1] / cellSize);
      let tooClose = false;
      for (let dx = -1; dx <= 1 && !tooClose; dx++) {
        for (let dz = -1; dz <= 1 && !tooClose; dz++) {
          const arr = placed.get(`${gx + dx},${gz + dz}`);
          if (!arr) continue;
          for (const q of arr) {
            if (Math.hypot(p[0] - q[0], p[1] - q[1]) < minDist) {
              tooClose = true;
              break;
            }
          }
        }
      }
      if (tooClose) continue;

      const ins = this.inEdges[c.node].filter(i => !this.graph.edges[i].alignment);
      if (ins.length < 2) continue;
      // Dominant incoming direction sets phase 0 axis (axis-aligned modulo PI)
      const refEdge =
        [...ins]
          .map((ei) => this.edgeGeoms[ei])
          .sort((a, b) => b.rank - a.rank || b.length - a.length)[0];
      const refAxis = refEdge.angle;

      const arms: SignalArm[] = [];
      let count0 = 0;
      let count1 = 0;
      for (const ei of ins) {
        const eg = this.edgeGeoms[ei];
        // Measure deviation from reference axis (either same direction or opposite)
        const dSame = angleDiff(eg.angle, refAxis);
        const dOpp = angleDiff(eg.angle, refAxis + Math.PI);
        const d = Math.min(dSame, dOpp);
        const phase: 0 | 1 = d <= Math.PI * 0.28 ? 0 : 1;
        if (phase === 0) count0++;
        else count1++;
        const ln = leftNormal(eg.tx, eg.tz);
        const stopDist = Math.min(eg.length * 0.42, eg.halfWidth + 4.8);
        const sx = eg.bx - eg.tx * stopDist;
        const sz = eg.bz - eg.tz * stopDist;
        // Signal pole placed on the left curb edge slightly past stop line
        const poleX = sx + ln[0] * (eg.halfWidth + 1.3);
        const poleZ = sz + ln[1] * (eg.halfWidth + 1.3);
        arms.push({
          edgeIndex: ei,
          phase,
          stopDist,
          heading: eg.angle,
          normalX: ln[0],
          normalZ: ln[1],
          elevation: eg.elevation,
          poleX,
          poleZ,
        });
      }
      // Require both phases to have at least one incoming arm
      if (count0 === 0 || count1 === 0) continue;

      const key = `${gx},${gz}`;
      if (!placed.has(key)) placed.set(key, []);
      placed.get(key)!.push(p);

      const green0 = c.major ? 22 : 16;
      const green1 = c.major ? 14 : 14;
      const yellow = 3.2;
      const allRed = 1.6;
      const cycle = green0 + yellow + allRed + green1 + yellow + allRed;
      const timer = this.rng() * cycle;
      const sigIdx = signals.length;

      const sig: TrafficSignal = {
        id: sigIdx,
        node: c.node,
        x: p[0],
        z: p[1],
        elevation: c.elev,
        arms,
        cycle,
        green0,
        green1,
        yellow,
        allRed,
        timer,
        phase: 0,
        state: "green",
        major: c.major,
      };
      this.syncSignalState(sig);
      signals.push(sig);
      signalByNode.set(c.node, sigIdx);

      for (const arm of arms) {
        signalArmByEdge.set(arm.edgeIndex, { signalIndex: sigIdx, arm });
        const eg = this.edgeGeoms[arm.edgeIndex];
        // Build zebra crosswalk directly in front of stop line
        if (eg.length >= 16) {
          const cwDist = Math.max(2.6, arm.stopDist - 2.3);
          const cx = eg.bx - eg.tx * cwDist;
          const cz = eg.bz - eg.tz * cwDist;
          const halfSpan = eg.halfWidth + 0.9;
          const ax = cx + arm.normalX * halfSpan;
          const az = cz + arm.normalZ * halfSpan;
          const bx = cx - arm.normalX * halfSpan;
          const bz = cz - arm.normalZ * halfSpan;
          crosswalks.push({
            id: crosswalks.length,
            signalIndex: sigIdx,
            edgeIndex: arm.edgeIndex,
            ax,
            az,
            bx,
            bz,
            cx,
            cz,
            tx: (bx - ax) / (halfSpan * 2),
            tz: (bz - az) / (halfSpan * 2),
            length: halfSpan * 2,
            y: eg.elevation + 0.03,
            phaseBlockedBy: arm.phase,
          });
        }
      }
    }

    return { signals, signalByNode, signalArmByEdge, crosswalks };
  }

  private syncSignalState(sig: TrafficSignal) {
    const t = sig.timer % sig.cycle;
    const p0End = sig.green0;
    const y0End = p0End + sig.yellow;
    const r0End = y0End + sig.allRed;
    const p1End = r0End + sig.green1;
    const y1End = p1End + sig.yellow;
    if (t < p0End) {
      sig.phase = 0;
      sig.state = "green";
    } else if (t < y0End) {
      sig.phase = 0;
      sig.state = "yellow";
    } else if (t < r0End) {
      sig.phase = 0;
      sig.state = "all-red";
    } else if (t < p1End) {
      sig.phase = 1;
      sig.state = "green";
    } else if (t < y1End) {
      sig.phase = 1;
      sig.state = "yellow";
    } else {
      sig.phase = 1;
      sig.state = "all-red";
    }
  }

  getSignalColorForEdge(edgeIndex: number): SignalColor {
    if (!this.signalsEnabled) return "green";
    const info = this.signalArmByEdge.get(edgeIndex);
    if (!info) return "green";
    const sig = this.signals[info.signalIndex];
    if (sig.state === "all-red" || sig.phase !== info.arm.phase) return "red";
    return sig.state;
  }

  getSignalPhaseColor(signalIndex: number, phase: 0 | 1): SignalColor {
    const sig = this.signals[signalIndex];
    if (!sig || !this.signalsEnabled) return "green";
    if (sig.state === "all-red" || sig.phase !== phase) return "red";
    return sig.state;
  }

  private buildSidewalks(ways: Way[]): SidewalkEdge[] {
    const sidewalks: SidewalkEdge[] = [];
    const [fx0, fz0, fx1, fz1] = this.focusBounds;
    const nodeBuckets = new Map<string, number[]>();
    const addBucket = (x: number, z: number, idx: number) => {
      const k = `${Math.round(x / 6)},${Math.round(z / 6)}`;
      let arr = nodeBuckets.get(k);
      if (!arr) nodeBuckets.set(k, (arr = []));
      arr.push(idx);
    };

    // 1. Add real mapped pedestrian ways (footway, path, steps, living_street)
    for (const w of ways) {
      const hw = w.t.highway;
      if (hw !== "footway" && hw !== "path" && hw !== "steps" && hw !== "living_street")
        continue;
      const y = roadElevation(w.t) + 0.08;
      for (let i = 1; i < w.path.length; i++) {
        const a = w.path[i - 1];
        const b = w.path[i];
        const mx = (a[0] + b[0]) * 0.5;
        const mz = (a[1] + b[1]) * 0.5;
        if (mx < fx0 || mx > fx1 || mz < fz0 || mz > fz1) continue;
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 4) continue;
        const idx = sidewalks.length;
        sidewalks.push({
          ax: a[0],
          az: a[1],
          bx: b[0],
          bz: b[1],
          tx: dx / len,
          tz: dz / len,
          length: len,
          y,
          side: 1,
          next: [],
        });
        addBucket(a[0], a[1], idx);
        addBucket(b[0], b[1], idx);
      }
    }

    // 2. Derived sidewalks along mapped primary/secondary/tertiary corridors (outside carriageway)
    const seenPairs = new Set<string>();
    for (const eg of this.edgeGeoms) {
      if (eg.rank < 1 && !eg.major) continue;
      if (eg.length < 10) continue;
      if (this.graph.edges[eg.index].alignment || Math.abs(eg.elevation - 0.35) > 1.5) continue; // skip elevated flyovers
      const mx = (eg.ax + eg.bx) * 0.5;
      const mz = (eg.az + eg.bz) * 0.5;
      if (mx < fx0 || mx > fx1 || mz < fz0 || mz > fz1) continue;
      const uk = eg.from < eg.to ? `${eg.from}-${eg.to}` : `${eg.to}-${eg.from}`;
      if (seenPairs.has(uk)) continue;
      seenPairs.add(uk);

      const ln = leftNormal(eg.tx, eg.tz);
      const offset = eg.halfWidth + 1.05;
      for (const side of [-1, 1] as const) {
        const ax = eg.ax + ln[0] * offset * side;
        const az = eg.az + ln[1] * offset * side;
        const bx = eg.bx + ln[0] * offset * side;
        const bz = eg.bz + ln[1] * offset * side;
        const idx = sidewalks.length;
        const sigNode = this.signalByNode.has(eg.to)
          ? eg.to
          : this.signalByNode.has(eg.from)
            ? eg.from
            : undefined;
        sidewalks.push({
          ax,
          az,
          bx,
          bz,
          tx: eg.tx,
          tz: eg.tz,
          length: eg.length,
          y: eg.elevation + 0.14,
          side,
          next: [],
          signalNodeId: sigNode,
        });
        addBucket(ax, az, idx);
        addBucket(bx, bz, idx);
      }
    }

    // Wire local connectivity between adjacent sidewalk segments
    for (let i = 0; i < sidewalks.length; i++) {
      const s = sidewalks[i];
      for (const [ex, ez] of [
        [s.bx, s.bz],
        [s.ax, s.az],
      ]) {
        const k = `${Math.round(ex / 6)},${Math.round(ez / 6)}`;
        const near = nodeBuckets.get(k);
        if (!near) continue;
        for (const j of near) {
          if (j === i || s.next.includes(j)) continue;
          const o = sidewalks[j];
          const d = Math.min(
            Math.hypot(ex - o.ax, ez - o.az),
            Math.hypot(ex - o.bx, ez - o.bz),
          );
          if (d < 8 && s.next.length < 6) s.next.push(j);
        }
      }
    }

    return sidewalks;
  }

  private pickVehicleKind(): VehicleKind {
    const r = this.rng();
    let acc = 0;
    for (const k of VEHICLE_KINDS) {
      acc += VEHICLE_SPECS[k].weight;
      if (r <= acc) return k;
    }
    return "car";
  }

  private laneOffsetFor(eg: EdgeGeom, lane: number, kind: VehicleKind): number {
    // One-way roads use full width centered; two-way roads keep strictly LEFT of center!
    const spec = VEHICLE_SPECS[kind];
    if (this.graph.edges[eg.index].alignment) return eg.oneWay ? 0 : (eg.lanesPerDir - lane - 0.5) * 3.5;
    if (eg.oneWay) {
      if (eg.lanesPerDir >= 2) {
        const spread = Math.max(0.9, eg.halfWidth - spec.width * 0.65);
        return lane === 0 ? spread * 0.55 : -spread * 0.35;
      }
      return 0;
    }
    const maxOffset = Math.max(1.05, eg.halfWidth - spec.width * 0.62);
    if (eg.lanesPerDir >= 2) {
      // Lane 0 is outer left curb lane (slower vehicles / bikes / autos), lane 1 is inner left lane
      const outer = Math.max(1.6, maxOffset * 0.78);
      const inner = Math.max(0.85, maxOffset * 0.34);
      return lane === 0 ? outer : inner;
    }
    return Math.min(maxOffset, Math.max(0.9, eg.halfWidth * 0.48));
  }

  private chooseNextEdge(v: Vehicle, fromEdge: number): number {
    const eg = this.edgeGeoms[fromEdge];
    const outs = this.outEdges[eg.to];
    if (!outs.length) return -1;

    // Prefer keeping buses on major roads, avoiding immediate U-turns, and
    // dynamically routing approaching vehicles onto newly constructed bridges/flyovers/roads.
    const candidates: { ei: number; w: number }[] = [];
    for (const ei of outs) {
      const next = this.edgeGeoms[ei];
      if (!this.coreSet.has(next.to)) continue;
      const isUTurn = next.to === eg.from;
      if (isUTurn && outs.length > 1) continue;
      const isBuiltLink = Boolean(this.graph.edges[ei].alignment);
      const turn = angleDiff(eg.angle, next.angle);
      let w = 1.0;
      if (turn < 0.45) w *= 4.0; // prefer continuing straight
      else if (turn < 1.1) w *= 1.8;
      else if (turn < 2.2) w *= 0.9;
      else w *= 0.2;
      if (next.major) w *= v.kind === "bus" ? 8.0 : 2.2;
      else if (v.kind === "bus") w *= 0.25;
      if (next.rank === 3) w *= 1.5;
      if (next.length < 8) w *= 0.4;
      if (isBuiltLink) {
        const sameBridge = eg.wayId === next.wayId;
        w *= sameBridge ? 6.0 : 3.2;
      }
      candidates.push({ ei, w });
    }
    if (!candidates.length) {
      // Allow U-turn fallback only at verified dead ends
      return outs[0];
    }
    let total = 0;
    for (const c of candidates) total += c.w;
    let r = this.rng() * total;
    for (const c of candidates) {
      r -= c.w;
      if (r <= 0) return c.ei;
    }
    return candidates[0].ei;
  }

  private placeVehicleOnEdge(v: Vehicle, eg: EdgeGeom) {
    const edge = this.graph.edges[eg.index];
    if (edge.alignment) return updateVehicleElevation(v, edge);
    v.pitch = 0;
    const ln = leftNormal(eg.tx, eg.tz);
    v.x = eg.ax + eg.tx * v.s + ln[0] * v.laneOffset;
    v.z = eg.az + eg.tz * v.s + ln[1] * v.laneOffset;
    v.y = eg.elevation;
    v.heading = eg.angle;
  }

  private spawnEntities() {
    this.vehicles = [];
    this.pedestrians = [];
    this.edgeVehicleLists.forEach((l) => (l.length = 0));
    this.edgeDensity.fill(0);
    this.edgeTier.fill(0);

    const targets = densityTargets(this.density);
    const pedTargets = densityTargets(this.pedestrianDensity);
    const vCount = this.maxVehiclesOverride ?? targets.vehicles;
    const pCount = this.maxPedestriansOverride ?? pedTargets.pedestrians;

    if (this.activeEdgePool.length) {
      for (let i = 0; i < vCount; i++) {
        const kind = this.pickVehicleKind();
        const spec = VEHICLE_SPECS[kind];
        const pool =
          kind === "bus" || kind === "delivery" || kind === "truck"
            ? this.majorEdgePool
            : this.activeEdgePool;
        // Pick ward-weighted edges for realistic commercial/industrial/logistics distribution
        let edgeIdx = pool[Math.floor(this.rng() * pool.length)];
        if (kind === "truck" && this.majorEdgePool.length > 8) {
          for (let attempt = 0; attempt < 4; attempt++) {
            const cand = pool[Math.floor(this.rng() * pool.length)];
            const egC = this.edgeGeoms[cand];
            const wId = wardForPoint((egC.ax + egC.bx) * 0.5, (egC.az + egC.bz) * 0.5);
            if (WARD_BY_ID[wId].truckShare >= 0.14 || attempt === 3) {
              edgeIdx = cand;
              break;
            }
          }
        }
        const eg = this.edgeGeoms[edgeIdx];
        const lane =
          eg.lanesPerDir >= 2 &&
          (kind === "car" || (kind === "two_wheeler" && this.rng() > 0.55))
            ? this.rng() > 0.45
              ? 1
              : 0
            : 0;
        const laneOffset = this.laneOffsetFor(eg, lane, kind);
        const color =
          spec.colors[Math.floor(this.rng() * spec.colors.length)];
        const v: Vehicle = {
          id: i,
          kind,
          color,
          edge: edgeIdx,
          nextEdge: -1,
          s: Math.min(eg.length - 1, Math.max(1, this.rng() * eg.length)),
          lane,
          laneOffset,
          targetLaneOffset: laneOffset,
          speed:
            eg.speedMs *
            spec.maxSpeedFactor *
            (0.45 + this.rng() * 0.4),
          desiredSpeedFactor: 0.88 + this.rng() * 0.24,
          x: 0,
          y: eg.elevation,
          z: 0,
          heading: eg.angle,
          braking: false,
          waiting: false,
          turnProgress: -1,
          turnStartX: 0,
          turnStartZ: 0,
          turnStartY: 0,
          turnCtrlX: 0,
          turnCtrlZ: 0,
          turnEndX: 0,
          turnEndZ: 0,
          turnEndY: 0,
          turnLength: 1,
          prevEdge: -1,
        };
        this.placeVehicleOnEdge(v, eg);
        v.nextEdge = this.chooseNextEdge(v, edgeIdx);
        this.vehicles.push(v);
        this.edgeVehicleLists[edgeIdx].push(i);
      }
    }

    if (this.sidewalks.length) {
      for (let i = 0; i < pCount; i++) {
        const swIdx = Math.floor(this.rng() * this.sidewalks.length);
        const sw = this.sidewalks[swIdx];
        const dir: 1 | -1 = this.rng() > 0.5 ? 1 : -1;
        const s = Math.max(0.5, Math.min(sw.length - 0.5, this.rng() * sw.length));
        this.pedestrians.push({
          id: i,
          mode: "sidewalk",
          sidewalk: swIdx,
          crosswalk: -1,
          dir,
          s,
          speed: 1.08 + this.rng() * 0.58,
          phase: this.rng() * Math.PI * 2,
          color: PED_COLORS[Math.floor(this.rng() * PED_COLORS.length)],
          x: sw.ax + sw.tx * s,
          y: sw.y,
          z: sw.az + sw.tz * s,
          heading: Math.atan2(sw.tx * dir, sw.tz * dir),
        });
      }
      // Put a subset of pedestrians directly onto crosswalks when safe
      const cwSeedCount = Math.min(this.crosswalks.length * 2, Math.floor(pCount * 0.16));
      for (let i = 0; i < cwSeedCount; i++) {
        const p = this.pedestrians[i];
        const cwIdx = Math.floor(this.rng() * this.crosswalks.length);
        const cw = this.crosswalks[cwIdx];
        if (!p || !cw) continue;
        const blocked =
          this.signalsEnabled &&
          this.getSignalPhaseColor(cw.signalIndex, cw.phaseBlockedBy) !== "red";
        p.crosswalk = cwIdx;
        p.dir = this.rng() > 0.5 ? 1 : -1;
        p.mode = blocked ? "waiting" : "crossing";
        p.s = blocked ? (p.dir === 1 ? 0.25 : cw.length - 0.25) : this.rng() * cw.length;
        p.x = cw.ax + cw.tx * p.s;
        p.z = cw.az + cw.tz * p.s;
        p.y = cw.y;
        p.heading = Math.atan2(cw.tx * p.dir, cw.tz * p.dir);
      }
    }
  }

  setDensity(preset: DensityPreset) {
    if (this.density === preset) return;
    this.density = preset;
    this.spawnEntities();
    this.cachedStats = this.computeStats();
  }

  setPedestrianDensity(preset: DensityPreset) {
    if (this.pedestrianDensity === preset) return;
    this.pedestrianDensity = preset;
    this.spawnEntities();
    this.cachedStats = this.computeStats();
  }

  reset() {
    this.rng = mulberry32(this.seed);
    this.simTime = 0;
    for (const sig of this.signals) {
      sig.timer = this.rng() * sig.cycle;
      this.syncSignalState(sig);
    }
    this.spawnEntities();
    this.cachedStats = this.computeStats();
  }

  step(rawDt: number) {
    if (!this.running) return;
    const clampedDt = Math.min(0.05, Math.max(0.001, rawDt));
    const totalDt = clampedDt * this.speedMultiplier;
    // Sub-step at 5x speed so vehicles never jump past stop lines or leaders
    const steps = totalDt > 0.08 ? Math.ceil(totalDt / 0.05) : 1;
    const dt = totalDt / steps;
    for (let k = 0; k < steps; k++) {
      this.stepOnce(dt);
    }
    this.statsTimer += clampedDt;
    if (this.statsTimer >= 0.22) {
      this.statsTimer = 0;
      this.cachedStats = this.computeStats();
    }
  }

  private stepOnce(dt: number) {
    this.simTime += dt;

    // 1. Advance traffic signals
    if (this.signalsEnabled) {
      for (const sig of this.signals) {
        sig.timer = (sig.timer + dt) % sig.cycle;
        this.syncSignalState(sig);
      }
    }

    // 2. Sort vehicles on each edge by descending s (frontmost first) for fast following
    for (const list of this.edgeVehicleLists) {
      if (list.length > 1) {
        list.sort((a, b) => this.vehicles[b].s - this.vehicles[a].s);
      }
    }

    // 3. Update every vehicle
    for (let vi = 0; vi < this.vehicles.length; vi++) {
      const v = this.vehicles[vi];
      const spec = VEHICLE_SPECS[v.kind];

      // Handle smooth Bezier turning across intersection
      if (v.turnProgress >= 0) {
        const egNext = this.edgeGeoms[v.edge];
        const targetTurnSpeed = Math.min(
          egNext.speedMs * spec.maxSpeedFactor * v.desiredSpeedFactor,
          v.kind === "bus" ? 5.2 : 7.5,
        );
        v.speed += Math.sign(targetTurnSpeed - v.speed) * Math.min(Math.abs(targetTurnSpeed - v.speed), spec.accel * dt);
        v.speed = Math.max(1.2, v.speed);
        const dp = (v.speed * dt) / Math.max(1, v.turnLength);
        v.turnProgress += dp;
        v.braking = false;
        v.waiting = false;

        if (v.turnProgress >= 1) {
          v.turnProgress = -1;
          v.s = Math.min(egNext.length * 0.4, 0.5);
          v.laneOffset = v.targetLaneOffset;
          this.placeVehicleOnEdge(v, egNext);
        } else {
          const t = v.turnProgress;
          const u = 1 - t;
          const x = u * u * v.turnStartX + 2 * u * t * v.turnCtrlX + t * t * v.turnEndX;
          const z = u * u * v.turnStartZ + 2 * u * t * v.turnCtrlZ + t * t * v.turnEndZ;
          const dx = 2 * u * (v.turnCtrlX - v.turnStartX) + 2 * t * (v.turnEndX - v.turnCtrlX);
          const dz = 2 * u * (v.turnCtrlZ - v.turnStartZ) + 2 * t * (v.turnEndZ - v.turnCtrlZ);
          v.x = x;
          v.z = z;
          v.y = v.turnStartY + (v.turnEndY - v.turnStartY) * t;
          if (Math.hypot(dx, dz) > 0.01) v.heading = Math.atan2(dx, dz);
        }
        continue;
      }

      const eg = this.edgeGeoms[v.edge];
      if (v.nextEdge < 0) v.nextEdge = this.chooseNextEdge(v, v.edge);
      const nextEg = v.nextEdge >= 0 ? this.edgeGeoms[v.nextEdge] : eg;
      const turnAngle = angleDiff(eg.angle, nextEg.angle);
      const freeSpeed = eg.speedMs * spec.maxSpeedFactor * v.desiredSpeedFactor;

      // Determine leader distance along same edge (respecting lane proximity)
      let leaderGap = Infinity;
      let leaderSpeed = freeSpeed;
      const list = this.edgeVehicleLists[v.edge];
      for (let li = 0; li < list.length; li++) {
        const oi = list[li];
        if (oi === vi) break; // list sorted descending s, so earlier entries are ahead
        const o = this.vehicles[oi];
        if (o.turnProgress >= 0) continue;
        if (Math.abs(o.laneOffset - v.laneOffset) > (spec.width + VEHICLE_SPECS[o.kind].width) * 0.56)
          continue;
        const g = o.s - v.s - (spec.length + VEHICLE_SPECS[o.kind].length) * 0.5;
        if (g >= -1.5 && g < leaderGap) {
          leaderGap = Math.max(0.05, g);
          leaderSpeed = o.speed;
        }
      }

      // Check traffic signal stop line ahead
      let signalStop = false;
      let signalGap = Infinity;
      const sigInfo = this.signalArmByEdge.get(v.edge);
      if (this.signalsEnabled && sigInfo) {
        const color = this.getSignalColorForEdge(v.edge);
        const stopS = eg.length - sigInfo.arm.stopDist;
        const distToStop = stopS - v.s;
        if (
          (color === "red" || (color === "yellow" && distToStop > v.speed * 0.9 + 3)) &&
          distToStop > -1.2 &&
          distToStop < 65
        ) {
          signalGap = Math.max(0.1, distToStop);
          signalStop = true;
        }
      }

      // Check for vehicles right at the start of nextEdge to avoid piling into intersection
      if (eg.length - v.s < 14 && v.nextEdge >= 0 && v.nextEdge !== v.edge) {
        const nList = this.edgeVehicleLists[v.nextEdge];
        for (let li = nList.length - 1; li >= Math.max(0, nList.length - 3); li--) {
          const o = this.vehicles[nList[li]];
          if (o.turnProgress >= 0) continue;
          const g = eg.length - v.s + o.s - spec.length;
          if (g < leaderGap) {
            leaderGap = Math.max(0.1, g);
            leaderSpeed = o.speed;
          }
        }
      }

      // IDM-inspired acceleration formula
      let desiredAccel = spec.accel * (1 - Math.pow(v.speed / Math.max(0.5, freeSpeed), 4));

      // Gentle deceleration for sharp turns approaching intersection
      if (turnAngle > 0.65 && eg.length - v.s < 20) {
        const cornerSpeed = v.kind === "bus" ? 4.4 : 6.4;
        if (v.speed > cornerSpeed) {
          desiredAccel = Math.min(desiredAccel, -spec.decel * 0.45);
        }
      }

      // Following vehicle deceleration
      if (leaderGap < 55) {
        const dv = v.speed - leaderSpeed;
        const sStar =
          spec.gap +
          Math.max(
            0,
            v.speed * 1.15 + (v.speed * dv) / (2 * Math.sqrt(spec.accel * spec.decel)),
          );
        const followAcc = -spec.accel * Math.pow(sStar / Math.max(0.25, leaderGap), 2);
        desiredAccel = Math.min(desiredAccel, followAcc);
      }

      // Signal stop deceleration
      if (signalStop) {
        const sStar = 1.4 + Math.max(0, v.speed * 1.25 + (v.speed * v.speed) / (2 * spec.decel));
        const sigAcc = -spec.accel * Math.pow(sStar / Math.max(0.25, signalGap), 2);
        desiredAccel = Math.min(desiredAccel, sigAcc);
      }

      desiredAccel = Math.max(-spec.decel * 1.35, Math.min(spec.accel, desiredAccel));
      v.speed = Math.max(0, Math.min(freeSpeed * 1.05, v.speed + desiredAccel * dt));
      v.braking = desiredAccel < -0.9 || v.speed < 0.3;
      v.waiting = signalStop && signalGap < 18 && v.speed < 0.7;

      // Prevent crossing red stop line on a high-dt frame
      let ds = v.speed * dt;
      if (signalStop && sigInfo) {
        const stopS = eg.length - sigInfo.arm.stopDist;
        if (v.s <= stopS + 0.5 && v.s + ds > stopS) {
          ds = Math.max(0, stopS - v.s);
          v.speed = 0;
          v.waiting = true;
        }
      }

      v.s += ds;

      // Smoothly transition lane offset toward target
      v.laneOffset += (v.targetLaneOffset - v.laneOffset) * Math.min(1, dt * 3);

      // Advance onto next edge when reaching end
      const continuous = this.graph.edges[v.edge].alignment && eg.wayId === nextEg.wayId;
      if (v.s >= eg.length - (continuous ? 0 : Math.min(2.2, eg.length * 0.15))) {
        const nextIdx = v.nextEdge >= 0 ? v.nextEdge : this.chooseNextEdge(v, v.edge);
        if (nextIdx >= 0) {
          const oldList = this.edgeVehicleLists[v.edge];
          const pos = oldList.indexOf(vi);
          if (pos >= 0) oldList.splice(pos, 1);

          const startX = v.x;
          const startZ = v.z;
          const startY = v.y;
          v.prevEdge = v.edge;
          v.edge = nextIdx;
          const nextEg2 = this.edgeGeoms[nextIdx];
          if (!continuous) v.lane =
            nextEg2.lanesPerDir >= 2 &&
            (v.kind === "car" || (v.kind === "two_wheeler" && this.rng() > 0.5))
              ? v.lane
              : 0;
          v.targetLaneOffset = this.laneOffsetFor(nextEg2, v.lane, v.kind);
          const lnNext = leftNormal(nextEg2.tx, nextEg2.tz);
          const entryS = Math.min(nextEg2.length * 0.25, 2.2);
          const endX = nextEg2.ax + nextEg2.tx * entryS + lnNext[0] * v.targetLaneOffset;
          const endZ = nextEg2.az + nextEg2.tz * entryS + lnNext[1] * v.targetLaneOffset;
          const chord = Math.hypot(endX - startX, endZ - startZ);

          this.edgeVehicleLists[nextIdx].push(vi);
          v.nextEdge = this.chooseNextEdge(v, nextIdx);

          if (!continuous && turnAngle > 0.35 && chord > 1.8 && chord < 28) {
            // Smooth quadratic Bezier turn through the intersection center
            v.pitch = 0;
            v.turnProgress = 0;
            v.turnStartX = startX;
            v.turnStartZ = startZ;
            v.turnStartY = startY;
            v.turnCtrlX = eg.bx + (lnNext[0] * v.targetLaneOffset) * 0.35;
            v.turnCtrlZ = eg.bz + (lnNext[1] * v.targetLaneOffset) * 0.35;
            v.turnEndX = endX;
            v.turnEndZ = endZ;
            v.turnEndY = nextEg2.elevation;
            v.turnLength = Math.max(2.0, chord * 1.15);
            v.s = entryS;
          } else {
            v.s = Math.min(nextEg2.length * 0.4, Math.max(0, v.s - eg.length));
            v.laneOffset = v.targetLaneOffset;
            this.placeVehicleOnEdge(v, nextEg2);
          }
        } else {
          // Dead end fallback: respawn onto an active road
          const pool = this.activeEdgePool;
          const re = pool[Math.floor(this.rng() * pool.length)];
          const oldList = this.edgeVehicleLists[v.edge];
          const pos = oldList.indexOf(vi);
          if (pos >= 0) oldList.splice(pos, 1);
          v.edge = re;
          v.s = 1;
          v.nextEdge = this.chooseNextEdge(v, re);
          const reg = this.edgeGeoms[re];
          v.laneOffset = v.targetLaneOffset = this.laneOffsetFor(reg, 0, v.kind);
          this.edgeVehicleLists[re].push(vi);
          this.placeVehicleOnEdge(v, reg);
        }
      } else {
        this.placeVehicleOnEdge(v, eg);
      }
    }

    // 4. Update pedestrians (sidewalks + signal-gated crosswalks)
    if (this.pedestriansEnabled) {
      for (let pi = 0; pi < this.pedestrians.length; pi++) {
        const p = this.pedestrians[pi];
        if (p.mode === "waiting" && p.crosswalk >= 0) {
          const cw = this.crosswalks[p.crosswalk];
          const safe =
            !this.signalsEnabled ||
            this.getSignalPhaseColor(cw.signalIndex, cw.phaseBlockedBy) === "red";
          if (safe) {
            p.mode = "crossing";
          } else {
            p.x = cw.ax + cw.tx * p.s;
            p.z = cw.az + cw.tz * p.s;
            p.y = cw.y;
            p.heading = Math.atan2(cw.tx * p.dir, cw.tz * p.dir);
          }
          continue;
        }
        if (p.mode === "crossing" && p.crosswalk >= 0) {
          const cw = this.crosswalks[p.crosswalk];
          p.s += p.speed * p.dir * dt;
          p.phase += p.speed * dt * 4.5;
          if (p.s <= 0 || p.s >= cw.length) {
            const safe =
              !this.signalsEnabled ||
              this.getSignalPhaseColor(cw.signalIndex, cw.phaseBlockedBy) === "red";
            p.dir = p.s <= 0 ? 1 : -1;
            p.s = Math.max(0.2, Math.min(cw.length - 0.2, p.s));
            // Pause briefly on curb if light turned green
            p.mode = safe && this.rng() < 0.35 ? "crossing" : "waiting";
            if (this.rng() < 0.45 && this.sidewalks.length) {
              p.mode = "sidewalk";
              p.crosswalk = -1;
              const sw = this.sidewalks[p.sidewalk];
              p.s = Math.max(0.5, Math.min(sw.length - 0.5, sw.length * 0.5));
            }
          }
          if (p.mode !== "sidewalk") {
            p.x = cw.ax + cw.tx * p.s;
            p.z = cw.az + cw.tz * p.s;
            p.y = cw.y;
            p.heading = Math.atan2(cw.tx * p.dir, cw.tz * p.dir);
          }
          continue;
        }

        const sw = this.sidewalks[p.sidewalk];
        if (!sw) continue;
        // Slight basic spacing jitter along perpendicular sidewalk band
        p.s += p.speed * p.dir * dt;
        p.phase += p.speed * dt * 4.2;
        if (p.s <= 0 || p.s >= sw.length) {
          if (sw.next.length && this.rng() < 0.72) {
            p.sidewalk = sw.next[Math.floor(this.rng() * sw.next.length)];
            const nsw = this.sidewalks[p.sidewalk];
            const ex = p.s <= 0 ? sw.ax : sw.bx;
            const ez = p.s <= 0 ? sw.az : sw.bz;
            const dA = Math.hypot(ex - nsw.ax, ez - nsw.az);
            const dB = Math.hypot(ex - nsw.bx, ez - nsw.bz);
            p.dir = dA <= dB ? 1 : -1;
            p.s = p.dir === 1 ? 0.2 : Math.max(0.2, nsw.length - 0.2);
          } else {
            p.dir = (p.dir === 1 ? -1 : 1) as 1 | -1;
            p.s = Math.max(0.2, Math.min(sw.length - 0.2, p.s));
          }
        }
        const curSw = this.sidewalks[p.sidewalk];
        // Spread slightly across the 1.2 m sidewalk width to avoid exact stacking
        const laneOff = ((p.id % 5) - 2) * 0.22;
        const ln = leftNormal(curSw.tx, curSw.tz);
        p.x = curSw.ax + curSw.tx * p.s + ln[0] * laneOff;
        p.z = curSw.az + curSw.tz * p.s + ln[1] * laneOff;
        p.y = curSw.y;
        p.heading = Math.atan2(curSw.tx * p.dir, curSw.tz * p.dir);
      }
    }

    // 5. Update smoothed per-edge density & congestion tiers
    const alpha = Math.min(1, dt * 1.4);
    for (let i = 0; i < this.edgeGeoms.length; i++) {
      const eg = this.edgeGeoms[i];
      const list = this.edgeVehicleLists[i];
      const count = list.length;
      if (count === 0) {
        this.edgeDensity[i] *= 1 - alpha;
        this.edgeAvgSpeed[i] = eg.speedMs;
      } else {
        const capVeh = Math.max(2.0, (eg.length / 10) * eg.lanesPerDir);
        let speedSum = 0;
        let waitCount = 0;
        for (let j = 0; j < count; j++) {
          const v = this.vehicles[list[j]];
          speedSum += v.speed;
          if (v.waiting || v.speed < 1.2) waitCount++;
        }
        const avg = speedSum / count;
        const speedFactor = 1 - Math.min(1, avg / Math.max(1, eg.speedMs));
        const rawRatio = count / capVeh + (waitCount / count) * 0.65 + speedFactor * 0.45;
        this.edgeDensity[i] += (rawRatio - this.edgeDensity[i]) * alpha;
        this.edgeAvgSpeed[i] = avg;
      }
      const d = this.edgeDensity[i];
      this.edgeTier[i] = d >= 0.92 ? 2 : d >= 0.42 ? 1 : 0;
    }
  }

  getStats(): SimStats {
    return this.cachedStats;
  }

  computeStats(): SimStats {
    const byKind: Record<VehicleKind, number> = {
      car: 0,
      two_wheeler: 0,
      auto: 0,
      bus: 0,
      delivery: 0,
      truck: 0,
    };
    const byWardAcc = Object.fromEntries(
      WARD_IDS.map((w) => [w, { vehicles: 0, pedestrians: 0, speedSum: 0, slow: 0 }]),
    ) as Record<WardId, { vehicles: number; pedestrians: number; speedSum: number; slow: number }>;

    let speedSum = 0;
    let waiting = 0;
    let slow = 0;
    for (const v of this.vehicles) {
      byKind[v.kind]++;
      speedSum += v.speed;
      if (v.waiting) waiting++;
      if (v.speed < 2.2) slow++;
      const wId = wardForPoint(v.x, v.z);
      const wa = byWardAcc[wId];
      wa.vehicles++;
      wa.speedSum += v.speed;
      if (v.speed < 2.2 || v.waiting) wa.slow++;
    }
    if (this.pedestriansEnabled) {
      for (const p of this.pedestrians) {
        const wId = wardForPoint(p.x, p.z);
        byWardAcc[wId].pedestrians++;
      }
    }
    const byWard = Object.fromEntries(
      WARD_IDS.map((w) => {
        const wa = byWardAcc[w];
        const wn = wa.vehicles || 1;
        return [
          w,
          {
            vehicles: wa.vehicles,
            pedestrians: wa.pedestrians,
            avgSpeedKmh: wa.vehicles ? (wa.speedSum / wn) * 3.6 : 0,
            congestionPct: wa.vehicles ? Math.round((wa.slow / wn) * 100) : 0,
          },
        ];
      }),
    ) as Record<WardId, WardLiveStats>;

    const n = this.vehicles.length || 1;
    const avgSpeedKmh = (speedSum / n) * 3.6;
    const congestionPct = Math.round(
      Math.min(100, (slow / n) * 85 + (waiting / n) * 25),
    );
    const congestionLevel: SimStats["congestionLevel"] =
      congestionPct >= 62
        ? "Congested"
        : congestionPct >= 38
          ? "Heavy"
          : congestionPct >= 18
            ? "Moderate"
            : "Smooth";
    return {
      activeVehicles: this.vehicles.length,
      byKind,
      activePedestrians: this.pedestriansEnabled ? this.pedestrians.length : 0,
      avgSpeedKmh,
      congestionPct,
      congestionLevel,
      waitingAtSignals: waiting,
      trafficDensity: this.vehicles.length / this.activeRoadKm,
      activeSignals: this.signalsEnabled ? this.signals.length : 0,
      simTimeSec: this.simTime,
      simulatingOnKm: this.activeRoadKm,
      byWard,
    };
  }
}
