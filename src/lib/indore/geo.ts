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
  
  console.log(`✂️ Clipped to map bounds: ${areas.length} areas, ${ways.length} ways (strict boundary enforcement)`);
  
  return {
    areas,
    ways,
    bounds,
    timestamp: data.timestamp,
    generator: data.generator,
    copyright: data.copyright,
  };
}
export type City = ReturnType<typeof ingest>;
