import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Point, Way } from "./geo";
import { parameters, type Graph } from "./network";
import { leftNormal, roadElevation, roadHalfWidth } from "./sim";

export type RoadSegmentInfo = {
  startPoint: Point;
  endPoint: Point;
  halfWidth: number;
  elevation: number;
  tangent: [number, number];
  normal: [number, number];
  length: number;
};

export type EdgeInfo = {
  angle: number;
  halfWidth: number;
  elevation: number;
  inbound: boolean;
  edgeIndex: number;
  dir: [number, number];
};

export type RoadGeometryOutput = {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
};

export type RoadBuildStats = {
  wayCount: number;
  segmentCount: number;
  skippedShortSegments: number;
  miterCount: number;
  bevelCount: number;
  junctionCount: number;
  vertexCount: number;
  triangleCount: number;
  drawCalls: number;
  batchCount: number;
  buildMs: number;
};

export type RoadBatchEntry = {
  key: string;
  materialType: "asphalt" | "water" | "sidewalk";
  elevation: number;
  major: boolean;
  geometry: T.BufferGeometry;
  wayCount: number;
};

export type BuiltRoadGeometries = {
  roadBatches: RoadBatchEntry[];
  intersectionBatches: RoadBatchEntry[];
  stats: RoadBuildStats;
};

const MIN_SEGMENT_LEN = 0.2;
const MAX_MITER_MULT = 2.5;
const STRAIGHT_DOT_THRESHOLD = 0.9994; // ~2 degrees
const CORNER_CURVE_DOT = 0.9397; // ~20 degrees
const DEFAULT_BATCH_SIZE = 50;
const ROUNDABOUT_COLOR_ELEV_EPS = 0.004;

/**
 * Filter consecutive duplicate or degenerate (< MIN_SEGMENT_LEN) waypoints
 * while preserving the start and end coordinates of the way.
 */
export function cleanWayPath(
  path: Point[],
  minLen = MIN_SEGMENT_LEN,
): { points: Point[]; skipped: number } {
  if (path.length <= 2) {
    if (path.length === 2) {
      const len = Math.hypot(
        path[1][0] - path[0][0],
        path[1][1] - path[0][1],
      );
      if (len < minLen) return { points: [], skipped: 1 };
    }
    return { points: path.slice(), skipped: 0 };
  }

  const out: Point[] = [path[0]];
  let skipped = 0;

  for (let i = 1; i < path.length - 1; i++) {
    const prev = out[out.length - 1];
    const curr = path[i];
    if (Math.hypot(curr[0] - prev[0], curr[1] - prev[1]) < minLen) {
      skipped++;
      continue;
    }
    out.push(curr);
  }

  const last = path[path.length - 1];
  const prev = out[out.length - 1];
  if (Math.hypot(last[0] - prev[0], last[1] - prev[1]) < minLen) {
    if (out.length >= 2) {
      out[out.length - 1] = last;
      skipped++;
    } else {
      return { points: [], skipped: skipped + 1 };
    }
  } else {
    out.push(last);
  }

  return { points: out, skipped };
}

/**
 * Compute segment geometry (direction tangent, left-hand normal, length).
 */
export function calculateSegmentGeometry(
  startPoint: Point,
  endPoint: Point,
  halfWidth: number,
  elevation: number,
): RoadSegmentInfo | null {
  const dx = endPoint[0] - startPoint[0];
  const dz = endPoint[1] - startPoint[1];
  const length = Math.hypot(dx, dz);
  if (length < MIN_SEGMENT_LEN) return null;
  const tx = dx / length;
  const tz = dz / length;
  const normal = leftNormal(tx, tz);
  return {
    startPoint,
    endPoint,
    halfWidth,
    elevation,
    tangent: [tx, tz],
    normal,
    length,
  };
}

/**
 * Calculate miter join offset point for one side (+1 = left, -1 = right).
 * Returns null if the miter extension exceeds `maxMiterMult * halfWidth`,
 * signalling a bevel join fallback.
 */
export function calculateMiterVertex(
  pivot: Point,
  prevNormal: [number, number],
  nextNormal: [number, number],
  halfWidth: number,
  side: 1 | -1,
  maxMiterMult = MAX_MITER_MULT,
): Point | null {
  const bx = prevNormal[0] + nextNormal[0];
  const bz = prevNormal[1] + nextNormal[1];
  const bLen = Math.hypot(bx, bz);
  if (bLen < 1e-4) return null;

  const mx = bx / bLen;
  const mz = bz / bLen;
  const denom = mx * nextNormal[0] + mz * nextNormal[1];
  if (Math.abs(denom) < 1e-3) return null;

  const miterLen = halfWidth / denom;
  if (Math.abs(miterLen) > halfWidth * maxMiterMult) return null;

  return [pivot[0] + mx * miterLen * side, pivot[1] + mz * miterLen * side];
}

/**
 * Calculate bevel join endpoints for a sharp angle where miter exceeds threshold.
 */
export function calculateBevelVertex(
  pivot: Point,
  prevNormal: [number, number],
  nextNormal: [number, number],
  halfWidth: number,
  side: 1 | -1,
): [Point, Point] {
  return [
    [pivot[0] + prevNormal[0] * halfWidth * side, pivot[1] + prevNormal[1] * halfWidth * side],
    [pivot[0] + nextNormal[0] * halfWidth * side, pivot[1] + nextNormal[1] * halfWidth * side],
  ];
}

/**
 * Helper to ensure upward (+Y) CCW winding when viewed from above.
 */
function pushUpTri(
  indices: number[],
  positions: number[],
  i0: number,
  i1: number,
  i2: number,
): void {
  const ax = positions[i0 * 3];
  const az = positions[i0 * 3 + 2];
  const bx = positions[i1 * 3];
  const bz = positions[i1 * 3 + 2];
  const cx = positions[i2 * 3];
  const cz = positions[i2 * 3 + 2];
  // Cross (b-a) x (c-a) Y component: az*(cx-bx) etc -> (bz-az)*(cx-ax) - (bx-ax)*(cz-az)
  const crossY = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
  if (crossY >= 0) {
    indices.push(i0, i1, i2);
  } else {
    indices.push(i0, i2, i1);
  }
}

function pushVert(
  positions: number[],
  normals: number[],
  uvs: number[],
  colors: number[],
  x: number,
  y: number,
  z: number,
  u: number,
  v: number,
  color: T.Color,
): number {
  const idx = positions.length / 3;
  positions.push(x, y, z);
  normals.push(0, 1, 0);
  uvs.push(u, v);
  colors.push(color.r, color.g, color.b);
  return idx;
}

/**
 * Build indexed continuous geometry for a multi-segment straight road way.
 * Shares boundary vertices so an N-segment road uses exactly 2*(N+1) vertices.
 */
export function buildStraightRoadGeometry(
  path: Point[],
  halfWidth: number,
  elevation: number,
  color: T.Color,
  vScale = 0.08,
): RoadGeometryOutput {
  const cleaned = cleanWayPath(path);
  const pts = cleaned.points;
  if (pts.length < 2) {
    return {
      positions: new Float32Array(0),
      normals: new Float32Array(0),
      uvs: new Float32Array(0),
      colors: new Float32Array(0),
      indices: new Uint32Array(0),
    };
  }

  const segs: RoadSegmentInfo[] = [];
  for (let i = 1; i < pts.length; i++) {
    const s = calculateSegmentGeometry(pts[i - 1], pts[i], halfWidth, elevation);
    if (s) segs.push(s);
  }
  if (segs.length === 0) {
    return {
      positions: new Float32Array(0),
      normals: new Float32Array(0),
      uvs: new Float32Array(0),
      colors: new Float32Array(0),
      indices: new Uint32Array(0),
    };
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  let v = 0;
  for (let i = 0; i <= segs.length; i++) {
    const p = i < segs.length ? segs[i].startPoint : segs[segs.length - 1].endPoint;
    const n = i < segs.length ? segs[i].normal : segs[segs.length - 1].normal;
    if (i > 0) v += segs[i - 1].length * vScale;

    pushVert(
      positions,
      normals,
      uvs,
      colors,
      p[0] + n[0] * halfWidth,
      elevation,
      p[1] + n[1] * halfWidth,
      0,
      v,
      color,
    );
    pushVert(
      positions,
      normals,
      uvs,
      colors,
      p[0] - n[0] * halfWidth,
      elevation,
      p[1] - n[1] * halfWidth,
      1,
      v,
      color,
    );
  }

  for (let i = 0; i < segs.length; i++) {
    const l0 = i * 2;
    const r0 = l0 + 1;
    const l1 = l0 + 2;
    const r1 = l0 + 3;
    pushUpTri(indices, positions, l0, r0, l1);
    pushUpTri(indices, positions, r0, r1, l1);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
  };
}

/**
 * Build continuous indexed geometry for a complete road way path,
 * sharing vertices across straight segments and applying miter or bevel joins
 * at corners and curves to eliminate all wedge gaps.
 */
export function buildContinuousRoadGeometry(
  way: Pick<Way, "path"> & { t?: Way["t"] },
  halfWidth: number,
  elevation: number,
  color: T.Color,
  vScale = 0.08,
  statsOut?: { skipped: number; miters: number; bevels: number; segments: number },
): RoadGeometryOutput {
  const cleaned = cleanWayPath(way.path);
  if (statsOut) statsOut.skipped += cleaned.skipped;
  const pts = cleaned.points;

  if (pts.length < 2) {
    return {
      positions: new Float32Array(0),
      normals: new Float32Array(0),
      uvs: new Float32Array(0),
      colors: new Float32Array(0),
      indices: new Uint32Array(0),
    };
  }

  const segs: RoadSegmentInfo[] = [];
  for (let i = 1; i < pts.length; i++) {
    const s = calculateSegmentGeometry(pts[i - 1], pts[i], halfWidth, elevation);
    if (s) segs.push(s);
    else if (statsOut) statsOut.skipped++;
  }
  if (segs.length === 0) {
    return {
      positions: new Float32Array(0),
      normals: new Float32Array(0),
      uvs: new Float32Array(0),
      colors: new Float32Array(0),
      indices: new Uint32Array(0),
    };
  }
  if (statsOut) statsOut.segments += segs.length;

  const isClosed =
    pts.length >= 4 &&
    Math.hypot(
      pts[0][0] - pts[pts.length - 1][0],
      pts[0][1] - pts[pts.length - 1][1],
    ) < MIN_SEGMENT_LEN * 2;
  const isRoundabout = Boolean(way.t?.junction === "roundabout" && isClosed);
  const maxMiter = isRoundabout ? 2.0 : MAX_MITER_MULT;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  // Build vertices and track left/right index pairs at the start and end of each segment
  const firstSeg = segs[0];
  let currV = 0;

  let prevLeftIdx = 0;
  let prevRightIdx = 0;

  // Compute start cap vertices (joined with last segment if closed roundabout)
  if (isClosed && segs.length >= 2) {
    const lastSeg = segs[segs.length - 1];
    const p = firstSeg.startPoint;
    const mL = calculateMiterVertex(p, lastSeg.normal, firstSeg.normal, halfWidth, 1, maxMiter);
    const mR = calculateMiterVertex(p, lastSeg.normal, firstSeg.normal, halfWidth, -1, maxMiter);
    const lPt: Point = mL ?? [p[0] + firstSeg.normal[0] * halfWidth, p[1] + firstSeg.normal[1] * halfWidth];
    const rPt: Point = mR ?? [p[0] - firstSeg.normal[0] * halfWidth, p[1] - firstSeg.normal[1] * halfWidth];
    prevLeftIdx = pushVert(positions, normals, uvs, colors, lPt[0], elevation, lPt[1], 0, 0, color);
    prevRightIdx = pushVert(positions, normals, uvs, colors, rPt[0], elevation, rPt[1], 1, 0, color);
  } else {
    const p = firstSeg.startPoint;
    prevLeftIdx = pushVert(
      positions,
      normals,
      uvs,
      colors,
      p[0] + firstSeg.normal[0] * halfWidth,
      elevation,
      p[1] + firstSeg.normal[1] * halfWidth,
      0,
      0,
      color,
    );
    prevRightIdx = pushVert(
      positions,
      normals,
      uvs,
      colors,
      p[0] - firstSeg.normal[0] * halfWidth,
      elevation,
      p[1] - firstSeg.normal[1] * halfWidth,
      1,
      0,
      color,
    );
  }

  const startLeftIdx = prevLeftIdx;
  const startRightIdx = prevRightIdx;

  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    const nextV = currV + seg.length * vScale;
    const p = seg.endPoint;

    if (i === segs.length - 1) {
      let endL: number;
      let endR: number;
      if (isClosed && segs.length >= 2) {
        // Stitch directly back to start vertices to form a seamless ring
        endL = startLeftIdx;
        endR = startRightIdx;
      } else {
        endL = pushVert(
          positions,
          normals,
          uvs,
          colors,
          p[0] + seg.normal[0] * halfWidth,
          elevation,
          p[1] + seg.normal[1] * halfWidth,
          0,
          nextV,
          color,
        );
        endR = pushVert(
          positions,
          normals,
          uvs,
          colors,
          p[0] - seg.normal[0] * halfWidth,
          elevation,
          p[1] - seg.normal[1] * halfWidth,
          1,
          nextV,
          color,
        );
      }
      pushUpTri(indices, positions, prevLeftIdx, prevRightIdx, endL);
      pushUpTri(indices, positions, prevRightIdx, endR, endL);
      break;
    }

    const nextSeg = segs[i + 1];
    const dot =
      seg.tangent[0] * nextSeg.tangent[0] +
      seg.tangent[1] * nextSeg.tangent[1];

    // Collinear/nearly straight — share single normal pair cleanly
    if (dot >= STRAIGHT_DOT_THRESHOLD) {
      const midL = pushVert(
        positions,
        normals,
        uvs,
        colors,
        p[0] + seg.normal[0] * halfWidth,
        elevation,
        p[1] + seg.normal[1] * halfWidth,
        0,
        nextV,
        color,
      );
      const midR = pushVert(
        positions,
        normals,
        uvs,
        colors,
        p[0] - seg.normal[0] * halfWidth,
        elevation,
        p[1] - seg.normal[1] * halfWidth,
        1,
        nextV,
        color,
      );
      pushUpTri(indices, positions, prevLeftIdx, prevRightIdx, midL);
      pushUpTri(indices, positions, prevRightIdx, midR, midL);
      prevLeftIdx = midL;
      prevRightIdx = midR;
      currV = nextV;
      continue;
    }

    // Check miter viability on both sides; bevel outer side on sharp corners/reversals
    const mL = calculateMiterVertex(p, seg.normal, nextSeg.normal, halfWidth, 1, maxMiter);
    const mR = calculateMiterVertex(p, seg.normal, nextSeg.normal, halfWidth, -1, maxMiter);

    if (mL && mR && dot > -0.85) {
      const midL = pushVert(positions, normals, uvs, colors, mL[0], elevation, mL[1], 0, nextV, color);
      const midR = pushVert(positions, normals, uvs, colors, mR[0], elevation, mR[1], 1, nextV, color);
      pushUpTri(indices, positions, prevLeftIdx, prevRightIdx, midL);
      pushUpTri(indices, positions, prevRightIdx, midR, midL);
      prevLeftIdx = midL;
      prevRightIdx = midR;
      if (statsOut) statsOut.miters++;
    } else {
      // Bevel fallback: close current segment, fill outer corner triangle fan through pivot
      const [prevL, nextL] = calculateBevelVertex(p, seg.normal, nextSeg.normal, halfWidth, 1);
      const [prevR, nextR] = calculateBevelVertex(p, seg.normal, nextSeg.normal, halfWidth, -1);

      const segEndL = pushVert(positions, normals, uvs, colors, prevL[0], elevation, prevL[1], 0, nextV, color);
      const segEndR = pushVert(positions, normals, uvs, colors, prevR[0], elevation, prevR[1], 1, nextV, color);
      pushUpTri(indices, positions, prevLeftIdx, prevRightIdx, segEndL);
      pushUpTri(indices, positions, prevRightIdx, segEndR, segEndL);

      const nextStartL = pushVert(positions, normals, uvs, colors, nextL[0], elevation, nextL[1], 0, nextV, color);
      const nextStartR = pushVert(positions, normals, uvs, colors, nextR[0], elevation, nextR[1], 1, nextV, color);
      const pivotIdx = pushVert(positions, normals, uvs, colors, p[0], elevation, p[1], 0.5, nextV, color);

      const turnCross = seg.tangent[0] * nextSeg.tangent[1] - seg.tangent[1] * nextSeg.tangent[0];
      if (turnCross > 0) {
        // Right-hand curve in (x,z) → fill left/outer wedge
        pushUpTri(indices, positions, pivotIdx, segEndL, nextStartL);
      } else if (turnCross < 0) {
        // Left-hand curve in (x,z) → fill right/outer wedge
        pushUpTri(indices, positions, pivotIdx, nextStartR, segEndR);
      } else {
        // Near-180° reversal → rounded mini bevel bridge
        pushUpTri(indices, positions, pivotIdx, segEndL, segEndR);
        pushUpTri(indices, positions, pivotIdx, nextStartR, nextStartL);
      }

      prevLeftIdx = nextStartL;
      prevRightIdx = nextStartR;
      if (statsOut) statsOut.bevels++;
    }

    currV = nextV;
  }

  // Keep reference to CORNER_CURVE_DOT for curve-density debugging if needed
  void CORNER_CURVE_DOT;

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
  };
}

/**
 * Convert raw RoadGeometryOutput into a THREE.BufferGeometry.
 */
export function toBufferGeometry(out: RoadGeometryOutput): T.BufferGeometry | null {
  if (out.positions.length === 0 || out.indices.length === 0) return null;
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(out.positions, 3));
  geo.setAttribute("normal", new T.BufferAttribute(out.normals, 3));
  geo.setAttribute("uv", new T.BufferAttribute(out.uvs, 2));
  geo.setAttribute("color", new T.BufferAttribute(out.colors, 3));
  geo.setIndex(new T.BufferAttribute(out.indices, 1));
  return geo;
}

/**
 * Offset a polyline path laterally using miter/bevel clamping so continuous
 * sidewalks follow curved road edges seamlessly without wedge gaps.
 */
export function offsetPolyline(path: Point[], offset: number): Point[] {
  const cleaned = cleanWayPath(path);
  const pts = cleaned.points;
  if (pts.length < 2) return [];

  const normals: [number, number][] = [];
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dz = pts[i][1] - pts[i - 1][1];
    const len = Math.hypot(dx, dz);
    if (len < MIN_SEGMENT_LEN) continue;
    normals.push(leftNormal(dx / len, dz / len));
  }
  if (normals.length === 0) return [];

  const side: 1 | -1 = offset >= 0 ? 1 : -1;
  const absOff = Math.abs(offset);
  const result: Point[] = [
    [pts[0][0] + normals[0][0] * offset, pts[0][1] + normals[0][1] * offset],
  ];

  for (let i = 1; i < pts.length - 1; i++) {
    const prevN = normals[Math.min(i - 1, normals.length - 1)];
    const nextN = normals[Math.min(i, normals.length - 1)];
    const m = calculateMiterVertex(pts[i], prevN, nextN, absOff, side, MAX_MITER_MULT);
    if (m) {
      result.push(m);
    } else {
      result.push([pts[i][0] + prevN[0] * offset, pts[i][1] + prevN[1] * offset]);
      result.push([pts[i][0] + nextN[0] * offset, pts[i][1] + nextN[1] * offset]);
    }
  }

  const lastN = normals[normals.length - 1];
  const last = pts[pts.length - 1];
  result.push([last[0] + lastN[0] * offset, last[1] + lastN[1] * offset]);
  return result;
}

/**
 * Find multi-road junction nodes (3+ unique incident road segments) grouped
 * per elevation bucket so bridges over ground roads never merge together.
 */
export function findJunctionNodes(
  graph: Graph,
): Array<{ node: number; center: Point; elevation: number; edges: EdgeInfo[] }> {
  const incident = new Map<number, EdgeInfo[]>();
  const seenSeg = new Set<string>();

  for (let ei = 0; ei < graph.edges.length; ei++) {
    const e = graph.edges[ei];
    const pFrom = graph.points[e.from];
    const pTo = graph.points[e.to];
    if (!pFrom || !pTo) continue;
    const dx = pTo[0] - pFrom[0];
    const dz = pTo[1] - pFrom[1];
    const len = Math.hypot(dx, dz);
    if (len < MIN_SEGMENT_LEN) continue;

    const elev = roadElevation(e.way.t);
    const { lanes } = parameters(e.way.t);
    const hw = roadHalfWidth(e.way.t, lanes);

    // Deduplicate reciprocal two-way edges referencing the same way segment
    const segKey = `${e.way.id}:${e.segment}`;
    if (seenSeg.has(segKey)) continue;
    seenSeg.add(segKey);

    const pushEdge = (node: number, dirX: number, dirZ: number, inbound: boolean) => {
      let arr = incident.get(node);
      if (!arr) incident.set(node, (arr = []));
      arr.push({
        angle: Math.atan2(dirZ, dirX),
        halfWidth: hw,
        elevation: elev,
        inbound,
        edgeIndex: ei,
        dir: [dirX, dirZ],
      });
    };

    pushEdge(e.from, dx / len, dz / len, false);
    pushEdge(e.to, -dx / len, -dz / len, true);
  }

  const junctions: Array<{
    node: number;
    center: Point;
    elevation: number;
    edges: EdgeInfo[];
  }> = [];

  for (const [node, edges] of incident.entries()) {
    if (edges.length < 3) continue;
    const byElev = new Map<number, EdgeInfo[]>();
    for (const edge of edges) {
      const eKey = Math.round(edge.elevation * 2) / 2;
      let group = byElev.get(eKey);
      if (!group) byElev.set(eKey, (group = []));
      group.push(edge);
    }

    for (const [, group] of byElev.entries()) {
      if (group.length < 3) continue;
      group.sort((a, b) => a.angle - b.angle);
      const maxElev = group.reduce((acc, g) => Math.max(acc, g.elevation), -Infinity);
      junctions.push({
        node,
        center: graph.points[node],
        elevation: maxElev,
        edges: group,
      });
    }
  }

  return junctions;
}

/**
 * Build a smooth N-way intersection fill geometry connecting adjacent road edges
 * around a junction center with a triangle fan (no gaps or Z-fighting).
 */
export function buildIntersectionGeometry(
  centerPoint: Point,
  connectedEdges: EdgeInfo[],
  elevation: number,
  color: T.Color,
): T.BufferGeometry | null {
  if (connectedEdges.length < 3) return null;

  const sorted = [...connectedEdges].sort((a, b) => a.angle - b.angle);
  const y = elevation + ROUNDABOUT_COLOR_ELEV_EPS;
  const maxHw = sorted.reduce((m, e) => Math.max(m, e.halfWidth), 2.6);
  const clampRadius = maxHw * 2.0;

  const perimeter: Point[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const e = sorted[i];
    const next = sorted[(i + 1) % sorted.length];
    const ln = leftNormal(e.dir[0], e.dir[1]);
    const nextLn = leftNormal(next.dir[0], next.dir[1]);

    // Road edge endpoints at center offset perpendicular to direction
    const pLeft: Point = [
      centerPoint[0] + ln[0] * e.halfWidth,
      centerPoint[1] + ln[1] * e.halfWidth,
    ];
    const pRight: Point = [
      centerPoint[0] - ln[0] * e.halfWidth,
      centerPoint[1] - ln[1] * e.halfWidth,
    ];

    // Push current edge's left & right corners along its opening
    perimeter.push(pRight, pLeft);

    // Attempt smooth outer intersection between adjacent edges
    const nextRight: Point = [
      centerPoint[0] - nextLn[0] * next.halfWidth,
      centerPoint[1] - nextLn[1] * next.halfWidth,
    ];
    const denom = e.dir[0] * next.dir[1] - e.dir[1] * next.dir[0];
    if (Math.abs(denom) > 0.15) {
      const dx = nextRight[0] - pLeft[0];
      const dz = nextRight[1] - pLeft[1];
      const t = (dx * next.dir[1] - dz * next.dir[0]) / denom;
      const ix = pLeft[0] + e.dir[0] * t;
      const iz = pLeft[1] + e.dir[1] * t;
      const dist = Math.hypot(ix - centerPoint[0], iz - centerPoint[1]);
      if (t > 0 && dist <= clampRadius) {
        perimeter.push([ix, iz]);
      }
    }
  }

  // Deduplicate close perimeter vertices and sort radially for clean convex/star fan
  const unique: Point[] = [];
  for (const p of perimeter) {
    const prev = unique[unique.length - 1];
    if (prev && Math.hypot(p[0] - prev[0], p[1] - prev[1]) < 0.08) continue;
    unique.push(p);
  }
  if (unique.length < 3) return null;

  unique.sort(
    (a, b) =>
      Math.atan2(a[1] - centerPoint[1], a[0] - centerPoint[0]) -
      Math.atan2(b[1] - centerPoint[1], b[0] - centerPoint[0]),
  );

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cIdx = pushVert(
    positions,
    normals,
    uvs,
    colors,
    centerPoint[0],
    y,
    centerPoint[1],
    0.5,
    0.5,
    color,
  );

  for (const p of unique) {
    pushVert(
      positions,
      normals,
      uvs,
      colors,
      p[0],
      y,
      p[1],
      (p[0] - centerPoint[0]) * 0.08 + 0.5,
      (p[1] - centerPoint[1]) * 0.08 + 0.5,
      color,
    );
  }

  for (let i = 0; i < unique.length; i++) {
    const i1 = 1 + i;
    const i2 = 1 + ((i + 1) % unique.length);
    pushUpTri(indices, positions, cIdx, i1, i2);
  }

  return toBufferGeometry({
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
  });
}

/**
 * Batches road BufferGeometries by `${materialType}_${elevation}_${major}`,
 * keeping chunks bounded to `maxWaysPerBatch` (default 50) for low draw calls
 * and controlled peak memory during merging.
 */
export class RoadBatchManager {
  private readonly maxWaysPerBatch: number;
  private readonly pending = new Map<
    string,
    {
      materialType: "asphalt" | "water" | "sidewalk";
      elevation: number;
      major: boolean;
      geos: T.BufferGeometry[];
    }
  >();
  private readonly finalized: RoadBatchEntry[] = [];

  constructor(maxWaysPerBatch = DEFAULT_BATCH_SIZE) {
    this.maxWaysPerBatch = Math.max(1, maxWaysPerBatch);
  }

  static makeKey(
    materialType: "asphalt" | "water" | "sidewalk",
    elevation: number,
    major: boolean,
  ): string {
    return `${materialType}_${elevation.toFixed(2)}_${major}`;
  }

  addRoad(
    materialType: "asphalt" | "water" | "sidewalk",
    elevation: number,
    major: boolean,
    geometry: T.BufferGeometry,
  ): void {
    const key = RoadBatchManager.makeKey(materialType, elevation, major);
    let bucket = this.pending.get(key);
    if (!bucket) {
      bucket = { materialType, elevation, major, geos: [] };
      this.pending.set(key, bucket);
    }
    bucket.geos.push(geometry);
    if (bucket.geos.length >= this.maxWaysPerBatch) {
      this.flushBucket(key, bucket);
      this.pending.delete(key);
    }
  }

  private flushBucket(
    key: string,
    bucket: {
      materialType: "asphalt" | "water" | "sidewalk";
      elevation: number;
      major: boolean;
      geos: T.BufferGeometry[];
    },
  ): void {
    if (bucket.geos.length === 0) return;
    const merged =
      bucket.geos.length === 1
        ? bucket.geos[0]
        : mergeGeometries(bucket.geos, false);

    if (!merged) {
      // Fallback: emit individually if merge ever fails
      for (const g of bucket.geos) {
        this.finalized.push({
          key,
          materialType: bucket.materialType,
          elevation: bucket.elevation,
          major: bucket.major,
          geometry: g,
          wayCount: 1,
        });
      }
      return;
    }

    if (bucket.geos.length > 1) {
      for (const g of bucket.geos) g.dispose();
    }

    this.finalized.push({
      key,
      materialType: bucket.materialType,
      elevation: bucket.elevation,
      major: bucket.major,
      geometry: merged,
      wayCount: bucket.geos.length,
    });
  }

  getBatches(): RoadBatchEntry[] {
    for (const [key, bucket] of this.pending.entries()) {
      this.flushBucket(key, bucket);
    }
    this.pending.clear();
    return this.finalized;
  }
}

export type RoadColorPalette = {
  roadMain: T.Color;
  roadLocal: T.Color;
  bridgeDeck: T.Color;
  tunnel: T.Color;
  rail: T.Color;
  railPlan: T.Color;
  footway: T.Color;
  sidewalk: T.Color;
  water: T.Color;
};

/**
 * Orchestrate continuous geometry generation for all OSM ways, sidewalks,
 * rivers, railways, footways, and N-way intersections in batched BufferGeometries.
 */
export function buildRoadGeometries(
  ways: Way[],
  graph: Graph,
  palette: RoadColorPalette,
  batchSize = DEFAULT_BATCH_SIZE,
): BuiltRoadGeometries {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const roadManager = new RoadBatchManager(batchSize);
  const intersectionManager = new RoadBatchManager(batchSize);
  const counters = { skipped: 0, miters: 0, bevels: 0, segments: 0 };
  let wayCount = 0;

  for (const way of ways) {
    const { path, t } = way;
    if (path.length < 2) continue;

    const isWater = Boolean(t.waterway);
    const isRail = Boolean(t.railway);
    const isFoot =
      t.highway === "footway" ||
      t.highway === "path" ||
      t.highway === "steps";
    const isMain = /^(primary|secondary)/.test(t.highway ?? "");
    const isTertiary = /^tertiary/.test(t.highway ?? "");
    const isBridge = Boolean(t.bridge && t.bridge !== "no");
    const { lanes } = parameters(t);
    const hw = roadHalfWidth(t, lanes);
    const h = isWater ? 0.19 : roadElevation(t);
    const vScale = isWater ? 0.025 : 0.08;

    const color = isWater
      ? palette.water
      : isRail
        ? ["construction", "proposed"].includes(t.railway)
          ? palette.railPlan
          : palette.rail
        : isFoot
          ? palette.footway
          : t.tunnel === "yes"
            ? palette.tunnel
            : isBridge
              ? palette.bridgeDeck
              : isMain
                ? palette.roadMain
                : palette.roadLocal;

    const materialType: "asphalt" | "water" | "sidewalk" = isWater
      ? "water"
      : isFoot
        ? "sidewalk"
        : "asphalt";

    const out = buildContinuousRoadGeometry(way, hw, h, color, vScale, counters);
    const geo = toBufferGeometry(out);
    if (geo) {
      roadManager.addRoad(materialType, h, isMain, geo);
      wayCount++;
    }

    // Continuous sidewalks aligned along main & tertiary ground roads
    if (
      !isWater &&
      !isRail &&
      !isFoot &&
      (isMain || isTertiary) &&
      !isBridge &&
      Math.abs(h - 0.35) < 1
    ) {
      for (const side of [-1, 1] as const) {
        const offPath = offsetPolyline(path, (hw + 1.0) * side);
        if (offPath.length < 2) continue;
        const swOut = buildContinuousRoadGeometry(
          { path: offPath },
          1.05,
          h + 0.12,
          palette.sidewalk,
          0.08,
        );
        const swGeo = toBufferGeometry(swOut);
        if (swGeo) {
          roadManager.addRoad("sidewalk", h + 0.12, isMain, swGeo);
        }
      }
    }
  }

  // N-way intersections separated strictly by elevation
  const junctions = findJunctionNodes(graph);
  for (const j of junctions) {
    const isMajor = j.edges.some((e) => e.halfWidth >= 5.0);
    const jColor = j.elevation > 1.5 ? palette.bridgeDeck : isMajor ? palette.roadMain : palette.roadLocal;
    const jGeo = buildIntersectionGeometry(j.center, j.edges, j.elevation, jColor);
    if (jGeo) {
      intersectionManager.addRoad("asphalt", j.elevation, isMajor, jGeo);
    }
  }

  const roadBatches = roadManager.getBatches();
  const intersectionBatches = intersectionManager.getBatches();

  let vertexCount = 0;
  let triangleCount = 0;
  for (const b of [...roadBatches, ...intersectionBatches]) {
    vertexCount += b.geometry.getAttribute("position").count;
    const idx = b.geometry.getIndex();
    triangleCount += idx
      ? idx.count / 3
      : b.geometry.getAttribute("position").count / 3;
  }

  const buildMs =
    (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;

  return {
    roadBatches,
    intersectionBatches,
    stats: {
      wayCount,
      segmentCount: counters.segments,
      skippedShortSegments: counters.skipped,
      miterCount: counters.miters,
      bevelCount: counters.bevels,
      junctionCount: junctions.length,
      vertexCount,
      triangleCount,
      drawCalls: roadBatches.length + intersectionBatches.length,
      batchCount: roadBatches.length + intersectionBatches.length,
      buildMs,
    },
  };
}

/**
 * Legacy helper retained for backward compatibility with direct TexturedBatch callers.
 */
interface LegacyTexturedBatch {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  addVertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
    c: T.Color,
  ): void;
}

export function addContinuousWayQuads(
  batch: LegacyTexturedBatch,
  path: [number, number][],
  halfWidth: number,
  elevation: number,
  color: T.Color,
  vScale = 0.08,
): void {
  const out = buildContinuousRoadGeometry({ path }, halfWidth, elevation, color, vScale);
  const { positions, normals, uvs, colors, indices } = out;
  for (let i = 0; i < indices.length; i++) {
    const vi = indices[i];
    const tmp = new T.Color(colors[vi * 3], colors[vi * 3 + 1], colors[vi * 3 + 2]);
    batch.addVertex(
      positions[vi * 3],
      positions[vi * 3 + 1],
      positions[vi * 3 + 2],
      normals[vi * 3],
      normals[vi * 3 + 1],
      normals[vi * 3 + 2],
      uvs[vi * 2],
      uvs[vi * 2 + 1],
      tmp,
    );
  }
}
