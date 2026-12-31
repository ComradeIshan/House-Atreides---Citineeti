export type Point = [number, number];
export type Tags = Record<string, string>;
type Feature = {
  id: string;
  properties: Tags;
  geometry:
    | { type: "Polygon"; coordinates: Point[][] }
    | { type: "MultiPolygon"; coordinates: Point[][][] }
    | { type: "LineString"; coordinates: Point[] };
};
export type Way = { id: string; t: Tags; path: Point[] };
export type Area = {
  rings: Point[][];
  name?: string;
  height: number;
  source: "recorded" | "levels" | "default" | "water" | "platform";
};

// Local WGS84 tangent scale at 22.715 N, east and south in metres.
export function project([lon, lat]: Point): Point {
  return [(lon - 75.854) * 102740, (22.715 - lat) * 110740];
}
export function distance(a: Point, b: Point) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}
export function mass(t: Tags): Pick<Area, "height" | "source"> {
  if (!t.building)
    return { height: 0, source: t.natural === "water" ? "water" : "platform" };
  const h = parseFloat(t.height),
    floors = Number(t["building:levels"]);
  if (h > 0) return { height: h, source: "recorded" };
  if (floors > 0) return { height: floors * 3, source: "levels" };
  return { height: 6, source: "default" };
}
export const DEMO_DENSITY_WARD = "W5" as const;
export const DEMO_DENSITY_REDUCTION = 0.27;
export const ROAD_SETBACK_METERS = 10;

// Mirrors W5 (Saraswati-Kanh Riverside) in wards.ts to avoid a circular import.
export const DEMO_WARD_POLYGON: Point[] = [
  [-550, -220],
  [120, -120],
  [560, -130],
  [560, 1520],
  [-550, 1520],
  [-680, 980],
];

type RoadSeg = [ax: number, az: number, bx: number, bz: number, halfWidth: number, major: boolean];

function polygonCentroid(ring: Point[]): Point {
  let cx = 0,
    cz = 0;
  for (const p of ring) {
    cx += p[0];
    cz += p[1];
  }
  const n = ring.length || 1;
  return [cx / n, cz / n];
}

function pointInRing(x: number, z: number, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-6) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function roadHalfWidthApprox(t: Tags): number {
  const one = t.oneway
    ? ["yes", "1", "true", "-1"].includes(t.oneway)
    : t.junction === "roundabout";
  const main = /^(primary|secondary)/.test(t.highway ?? "");
  const lanes = Number(t.lanes) || (one ? 1 : main ? 4 : 2);
  return Math.max(2.6, lanes * 1.65);
}

function nearestRoadInfo(
  px: number,
  pz: number,
  grid: Map<string, RoadSeg[]>,
  majorOnly = false,
): { clearance: number; nx: number; nz: number } | null {
  const cell = grid.get(`${Math.floor(px / 32)},${Math.floor(pz / 32)}`);
  if (!cell) return null;
  let best = Infinity;
  let bestNx = 0;
  let bestNz = 0;
  for (let i = 0; i < cell.length; i++) {
    const s = cell[i];
    if (majorOnly && !s[5]) continue;
    const ux = s[2] - s[0];
    const uz = s[3] - s[1];
    const lenSq = ux * ux + uz * uz || 1;
    const t = Math.max(0, Math.min(1, ((px - s[0]) * ux + (pz - s[1]) * uz) / lenSq));
    const dx = px - (s[0] + t * ux);
    const dz = pz - (s[1] + t * uz);
    const dist = Math.hypot(dx, dz);
    const clearance = dist - s[4];
    if (clearance < best) {
      best = clearance;
      const inv = dist > 1e-4 ? 1 / dist : 0;
      bestNx = dist > 1e-4 ? dx * inv : -uz / Math.sqrt(lenSq);
      bestNz = dist > 1e-4 ? dz * inv : ux / Math.sqrt(lenSq);
    }
  }
  return best === Infinity ? null : { clearance: best, nx: bestNx, nz: bestNz };
}

function applyDensityAndSetback(
  areas: Area[],
  ways: Way[],
  clamp: (p: Point) => Point,
): Area[] {
  const grid = new Map<string, RoadSeg[]>();
  const pad = ROAD_SETBACK_METERS + 8;
  for (const w of ways) {
    const hw = w.t.highway;
    if (!hw || ["path", "footway", "steps", "construction"].includes(hw)) continue;
    const halfWidth = roadHalfWidthApprox(w.t);
    const major = /^(primary|secondary|tertiary)/.test(hw);
    const r = halfWidth + pad;
    for (let i = 1; i < w.path.length; i++) {
      const a = w.path[i - 1];
      const b = w.path[i];
      const seg: RoadSeg = [a[0], a[1], b[0], b[1], halfWidth, major];
      const x0 = Math.floor((Math.min(a[0], b[0]) - r) / 32);
      const x1 = Math.floor((Math.max(a[0], b[0]) + r) / 32);
      const z0 = Math.floor((Math.min(a[1], b[1]) - r) / 32);
      const z1 = Math.floor((Math.max(a[1], b[1]) + r) / 32);
      for (let gx = x0; gx <= x1; gx++) {
        for (let gz = z0; gz <= z1; gz++) {
          const k = `${gx},${gz}`;
          let arr = grid.get(k);
          if (!arr) grid.set(k, (arr = []));
          arr.push(seg);
        }
      }
    }
  }

  // Collect unnamed buildings in the demonstration ward for deterministic ~27% thinning,
  // prioritizing buildings closest to roads to maximize construction clearance.
  const wardCandidates: { idx: number; clearance: number; tie: number }[] = [];
  for (let i = 0; i < areas.length; i++) {
    const a = areas[i];
    if (a.source === "water" || a.source === "platform" || a.name || !a.rings[0]) continue;
    const [cx, cz] = polygonCentroid(a.rings[0]);
    if (!pointInRing(cx, cz, DEMO_WARD_POLYGON)) continue;
    const info = nearestRoadInfo(cx, cz, grid, false);
    const tie = Math.abs(Math.sin(cx * 12.9898 + cz * 78.233) * 43758.5453) % 1;
    wardCandidates.push({
      idx: i,
      clearance: info ? info.clearance : Infinity,
      tie,
    });
  }

  const dropSet = new Set<number>();
  if (wardCandidates.length > 0) {
    const removeCount = Math.round(wardCandidates.length * DEMO_DENSITY_REDUCTION);
    wardCandidates.sort((a, b) => a.clearance - b.clearance || a.tie - b.tie);
    for (let i = 0; i < removeCount; i++) {
      dropSet.add(wardCandidates[i].idx);
    }
  }

  const result: Area[] = [];
  for (let i = 0; i < areas.length; i++) {
    if (dropSet.has(i)) continue;
    const a = areas[i];
    if (a.source !== "water" && a.source !== "platform" && !a.name && a.rings[0]) {
      const [cx, cz] = polygonCentroid(a.rings[0]);
      const info = nearestRoadInfo(cx, cz, grid, true);
      if (info && info.clearance < ROAD_SETBACK_METERS) {
        const push = Math.min(ROAD_SETBACK_METERS, ROAD_SETBACK_METERS - info.clearance);
        if (push > 0.25) {
          const dx = info.nx * push;
          const dz = info.nz * push;
          result.push({
            ...a,
            rings: a.rings.map((ring) => ring.map(([x, z]) => clamp([x + dx, z + dz]))),
          });
          continue;
        }
      }
    }
    result.push(a);
  }
  return result;
}

export function ingest(data: {
  features: Feature[];
  timestamp: string;
  generator: string;
  copyright: string;
}) {
  const ways: Way[] = [],
    areas: Area[] = [];
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  
  // Compact square map boundary (truly square platform like themed maps)
  const MAP_BOUNDS = {
    minX: -1600,  
    maxX: +1600,  
    minZ: -1400,  
    maxZ: +1400,  
  };
  
  function convert(p: Point): Point {
    for (let i = 0; i < 2; i++) {
      bounds[i] = Math.min(bounds[i], p[i]);
      bounds[i + 2] = Math.max(bounds[i + 2], p[i]);
    }
    return project(p).map((n) => Math.round(n * 1000) / 1000) as Point;
  }
  
  // Check if a point is inside the map boundary
  function isInBounds(p: Point): boolean {
    return p[0] >= MAP_BOUNDS.minX && p[0] <= MAP_BOUNDS.maxX &&
           p[1] >= MAP_BOUNDS.minZ && p[1] <= MAP_BOUNDS.maxZ;
  }
  
  // Clamp a point to boundary (force it inside if outside)
  function clampToBounds(p: Point): Point {
    return [
      Math.max(MAP_BOUNDS.minX, Math.min(MAP_BOUNDS.maxX, p[0])),
      Math.max(MAP_BOUNDS.minZ, Math.min(MAP_BOUNDS.maxZ, p[1]))
    ];
  }
  
  // Clip a line segment to boundary box, return segments inside
  function clipLineSegment(a: Point, b: Point): Point[][] {
    // Cohen-Sutherland line clipping algorithm
    const INSIDE = 0, LEFT = 1, RIGHT = 2, BOTTOM = 4, TOP = 8;
    
    function computeCode(p: Point): number {
      let code = INSIDE;
      if (p[0] < MAP_BOUNDS.minX) code |= LEFT;
      else if (p[0] > MAP_BOUNDS.maxX) code |= RIGHT;
      if (p[1] < MAP_BOUNDS.minZ) code |= BOTTOM;
      else if (p[1] > MAP_BOUNDS.maxZ) code |= TOP;
      return code;
    }
    
    let [x0, y0] = a;
    let [x1, y1] = b;
    let code0 = computeCode(a);
    let code1 = computeCode(b);
    
    while (true) {
      // Both points inside
      if ((code0 | code1) === 0) {
        return [[[x0, y0], [x1, y1]]];
      }
      // Both points outside same edge
      if ((code0 & code1) !== 0) {
        return [];
      }
      
      // At least one point outside, clip
      const codeOut = code0 !== 0 ? code0 : code1;
      let x: number, y: number;
      
      if (codeOut & TOP) {
        x = x0 + (x1 - x0) * (MAP_BOUNDS.maxZ - y0) / (y1 - y0);
        y = MAP_BOUNDS.maxZ;
      } else if (codeOut & BOTTOM) {
        x = x0 + (x1 - x0) * (MAP_BOUNDS.minZ - y0) / (y1 - y0);
        y = MAP_BOUNDS.minZ;
      } else if (codeOut & RIGHT) {
        y = y0 + (y1 - y0) * (MAP_BOUNDS.maxX - x0) / (x1 - x0);
        x = MAP_BOUNDS.maxX;
      } else {
        y = y0 + (y1 - y0) * (MAP_BOUNDS.minX - x0) / (x1 - x0);
        x = MAP_BOUNDS.minX;
      }
      
      if (codeOut === code0) {
        x0 = x;
        y0 = y;
        code0 = computeCode([x0, y0]);
      } else {
        x1 = x;
        y1 = y;
        code1 = computeCode([x1, y1]);
      }
    }
  }
  
  // Clip a path (polyline) to boundary
  function clipPath(path: Point[]): Point[] {
    const clipped: Point[] = [];
    
    for (let i = 0; i < path.length - 1; i++) {
      const segments = clipLineSegment(path[i], path[i + 1]);
      for (const seg of segments) {
        if (clipped.length === 0 || 
            clipped[clipped.length - 1][0] !== seg[0][0] || 
            clipped[clipped.length - 1][1] !== seg[0][1]) {
          clipped.push(seg[0]);
        }
        clipped.push(seg[1]);
      }
    }
    
    return clipped;
  }
  
  // Check if polygon centroid is inside bounds (more strict filtering)
  function isPolygonInside(ring: Point[]): boolean {
    if (ring.length === 0) return false;
    
    // Calculate centroid
    let cx = 0, cy = 0;
    for (const p of ring) {
      cx += p[0];
      cy += p[1];
    }
    cx /= ring.length;
    cy /= ring.length;
    
    // Check if centroid is inside bounds with margin
    const margin = 50; // 50m margin to avoid edge cases
    return cx >= MAP_BOUNDS.minX + margin && cx <= MAP_BOUNDS.maxX - margin &&
           cy >= MAP_BOUNDS.minZ + margin && cy <= MAP_BOUNDS.maxZ - margin;
  }
  
  for (const { geometry: g, properties: t, id } of data.features) {
    if (g.type === "LineString") {
      const path = g.coordinates.map(convert);
      // Clip the path to boundary
      const clipped = clipPath(path);
      if (clipped.length >= 2) {
        ways.push({ id, t, path: clipped });
      }
    } else {
      for (const poly of g.type === "Polygon"
        ? [g.coordinates]
        : g.coordinates) {
        const rings = poly.map((r) => r.map(convert));
        // Only include areas with centroid clearly inside bounds
        if (rings[0] && isPolygonInside(rings[0])) {
          // Clamp all points to boundary
          const clampedRings = rings.map(ring => ring.map(clampToBounds));
          areas.push({
            name: t.name,
            rings: clampedRings,
            ...mass(t),
          });
        }
      }
    }
  }
  
  const optimizedAreas = applyDensityAndSetback(areas, ways, clampToBounds);

  console.log(
    `✂️ Clipped to map bounds: ${optimizedAreas.length} areas (${areas.length - optimizedAreas.length} cleared in ${DEMO_DENSITY_WARD}), ${ways.length} ways (strict boundary enforcement)`,
  );

  return {
    areas: optimizedAreas,
    ways,
    bounds,
    timestamp: data.timestamp,
    generator: data.generator,
    copyright: data.copyright,
  };
}
export type City = ReturnType<typeof ingest>;
