import type { Pt } from "../plan";
import type { Batch } from "./types";

/**
 * Shared high-craft procedural architecture & urban-fabric helpers.
 * Matches the crisp diorama aesthetic of the original Malwa-Nagar render:
 * - recessed window grids on BOTH visible facades (+Z and +X)
 * - overhanging roof cornices, pitched roofs OR rooftop terraces + water tanks / AC / solar
 * - colorful shopfront awnings, ground pads, lush varied trees, and animated traffic/trains.
 */
export interface CraftCtx {
  rand: () => number;
  pick: <A>(a: A[]) => A;
  box: Batch;
  round: Batch;
  tree: Batch;
  spire: Batch;
  detailBox: Batch;
  add: (
    x: number,
    z: number,
    y: number,
    w: number,
    d: number,
    h: number,
    c: string,
    b?: Batch,
    angle?: number,
    ward?: number,
    rotX?: number,
    rotZ?: number,
  ) => void;
  road: (
    ps: Pt[],
    width: number,
    curb?: string,
    asphalt?: string,
    dash?: string,
  ) => void;
}

export interface BldgStyle {
  walls: string[];
  roofs: string[];
  trim: string;
  window: string;
  windowSide: string;
  awnings?: string[];
  terrace: string;
  pitchedProb?: number;
  tankProb?: number;
  poolProb?: number;
  plinthColor?: string;
}

/** High-craft multi-storey home/shop/apartment with windows on both faces + cornice + roof detail */
export function drawDetailedBuilding(
  ctx: CraftCtx,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  ward: number,
  style: BldgStyle,
  baseY = 0,
  opts: { awning?: boolean; doubleWin?: boolean; solar?: boolean } = {},
) {
  const { add, rand, pick, box, round, spire, detailBox } = ctx;
  const wall = pick(style.walls);
  const pitched = rand() < (style.pitchedProb ?? 0.32);

  if (style.plinthColor) {
    add(x, z, baseY, w + 1.1, d + 1.1, 1.1, style.plinthColor, box);
  }
  add(x, z, baseY, w, d, h, wall, box, 0, ward);

  // Overhanging roof cornice / parapet
  add(x, z, baseY + h, w + 1.0, d + 1.0, 1.05, pitched ? pick(style.roofs) : style.trim, box);

  if (pitched) {
    const roofCol = pick(style.roofs);
    add(x, z, baseY + h + 1.0, w + 0.3, d + 0.3, Math.min(6.2, Math.max(3.6, Math.min(w, d) * 0.32)), roofCol, spire);
  } else {
    add(x, z, baseY + h + 1.0, w * 0.82, d * 0.82, 0.42, style.terrace, box);
    if (opts.solar && rand() < 0.55) {
      add(x, z, baseY + h + 1.5, w * 0.52, d * 0.44, 0.45, "#23548c", box, 0, -1, 0.2);
    } else if (rand() < (style.tankProb ?? 0.62)) {
      add(x - w * 0.2, z - d * 0.14, baseY + h + 1.05, 3.2, 3.2, 2.8, "#6a7372", round);
      if (rand() < 0.45) {
        add(x + w * 0.18, z + d * 0.14, baseY + h + 1.05, w * 0.28, d * 0.28, 2.2, wall, box);
      }
    }
  }

  // Crisp recessed windows on both +Z and +X faces
  const winStepY = 4.8;
  for (let y = 3.0; y < h - 1.2; y += winStepY) {
    const cols = w >= 17 || opts.doubleWin ? 3 : 2;
    for (let c = 0; c < cols; c++) {
      const fx = -0.28 + (c * 0.56) / (cols - 1);
      add(
        x + fx * w,
        z + d / 2 + 0.04,
        baseY + y,
        w * (cols === 3 ? 0.18 : 0.22),
        0.32,
        2.3,
        style.window,
        detailBox,
      );
    }
    const sCols = d >= 17 ? 2 : 1;
    for (let c = 0; c < sCols; c++) {
      const fz = sCols === 1 ? 0 : -0.22 + c * 0.44;
      add(
        x + w / 2 + 0.04,
        z + fz * d,
        baseY + y,
        0.32,
        d * (sCols === 2 ? 0.24 : 0.56),
        2.2,
        style.windowSide,
        detailBox,
      );
    }
  }

  // Colorful ground-floor storefront awning
  if (opts.awning && style.awnings?.length) {
    add(x, z + d / 2 + 1.25, baseY + 3.8, w * 0.96, 2.8, 0.78, pick(style.awnings), detailBox);
  }
}

/** High-craft industrial / logistics / mandi warehouse shed with pitched metal/tile roof & bay door */
export function drawWarehouse(
  ctx: CraftCtx,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  ward: number,
  wallCol: string,
  roofCol: string,
  doorCol = "#4f5654",
  baseY = 0,
) {
  const { add, box, spire, detailBox } = ctx;
  add(x, z, baseY, w, d, h, wallCol, box, 0, ward);
  add(x, z, baseY + h, w + 1.8, d + 1.8, 4.4, roofCol, spire);
  // Wide loading bay door facing +Z
  add(x, z + d / 2 + 0.15, baseY + 0.6, w * 0.58, 0.6, h * 0.64, doorCol, detailBox);
  // Skylight vents on roof
  add(x, z, baseY + h + 2.8, w * 0.3, d * 0.24, 1.3, "#dce5e6", detailBox);
}

/** Lush rounded city/coastal tree */
export function drawTree(
  ctx: CraftCtx,
  x: number,
  z: number,
  leafColors: string[],
  trunkCol = "#7d5c40",
  k = 1,
  baseY = 0,
) {
  const { add, rand, pick, box, tree } = ctx;
  const h = (8.5 + rand() * 8.5) * k;
  add(x, z, baseY, 1.5 * k, 1.5 * k, h * 0.66, trunkCol, box);
  add(
    x,
    z,
    baseY + h * 0.26,
    h * 0.7,
    h * 0.7,
    h * 0.82,
    pick(leafColors),
    tree,
    rand() * 3,
  );
}

/** Layered conifer pine tree for mountains */
export function drawPine(
  ctx: CraftCtx,
  x: number,
  z: number,
  pineColors: string[],
  k = 1,
  baseY = 0,
) {
  const { add, rand, pick, round, spire } = ctx;
  const h = (11 + rand() * 10) * k;
  add(x, z, baseY, 1.4 * k, 1.4 * k, h * 0.34, "#5c4534", round);
  add(x, z, baseY + h * 0.2, h * 0.54, h * 0.54, h * 0.48, pick(pineColors), spire);
  add(x, z, baseY + h * 0.48, h * 0.38, h * 0.38, h * 0.44, pick(pineColors), spire);
}

/** Tropical palm tree with splayed fronds */
export function drawPalm(
  ctx: CraftCtx,
  x: number,
  z: number,
  leafColors: string[],
  k = 1,
  baseY = 0,
) {
  const { add, rand, pick, round, box, tree } = ctx;
  const h = (11 + rand() * 7) * k;
  const lean = 0.08 * (rand() - 0.5);
  add(x, z, baseY, 1.25 * k, 1.25 * k, h * 0.72, "#9e7b54", round, 0, -1, lean);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + rand() * 0.45;
    add(
      x + Math.cos(a) * 2.6 * k,
      z + Math.sin(a) * 2.6 * k,
      baseY + h * 0.68,
      5.8 * k,
      2.0 * k,
      1.05 * k,
      pick(leafColors),
      box,
      a,
    );
  }
  add(x, z, baseY + h * 0.66, 3.0 * k, 3.0 * k, 2.0 * k, pick(leafColors), tree);
}

/** Fill a rectangular district lot tightly with detailed buildings, courtyards, and lush trees */
export function fillDistrictLot(
  ctx: CraftCtx,
  x1: number,
  x2: number,
  z1: number,
  z2: number,
  ward: number,
  padCol: string,
  kind: "bazaar" | "residential" | "campus" | "warehouse" | "resort" | "chalet" | "park" | "orchard",
  style: BldgStyle,
  leafColors: string[],
  opts: {
    step?: number;
    treeProb?: number;
    baseY?: number;
    treeMode?: "round" | "pine" | "palm";
    minH?: number;
    levels?: number;
    warehouseWall?: string;
    warehouseRoof?: string;
    solar?: boolean;
  } = {},
) {
  const { add, rand, pick, box } = ctx;
  const baseY = opts.baseY ?? 0;
  const wLot = x2 - x1;
  const dLot = z2 - z1;
  if (wLot < 10 || dLot < 10) return;

  add((x1 + x2) / 2, (z1 + z2) / 2, baseY, wLot + 4, dLot + 4, 0.3, padCol, box);

  const putTree = (tx: number, tz: number, k = 0.85) => {
    if (opts.treeMode === "pine") drawPine(ctx, tx, tz, leafColors, k, baseY + 0.3);
    else if (opts.treeMode === "palm") drawPalm(ctx, tx, tz, leafColors, k, baseY + 0.3);
    else drawTree(ctx, tx, tz, leafColors, "#7d5c40", k, baseY + 0.3);
  };

  if (kind === "park") {
    const n = Math.max(4, Math.floor((wLot * dLot) / 170));
    for (let i = 0; i < n; i++) {
      putTree(x1 + 5 + rand() * (wLot - 10), z1 + 5 + rand() * (dLot - 10), 0.72 + rand() * 0.55);
    }
    // Small fountain/pond or pavilion in larger parks
    if (wLot > 44 && dLot > 40) {
      add((x1 + x2) / 2, (z1 + z2) / 2, baseY + 0.3, 16, 16, 0.5, "#6cb9c4", ctx.round);
      add((x1 + x2) / 2, (z1 + z2) / 2, baseY + 0.75, 4, 4, 1.8, "#f2eee2", ctx.round);
    }
    return;
  }

  if (kind === "orchard") {
    for (let x = x1 + 10; x < x2 - 6; x += 17) {
      for (let z = z1 + 10; z < z2 - 6; z += 17) {
        drawTree(ctx, x + (rand() - 0.5) * 3, z + (rand() - 0.5) * 3, leafColors, "#6b4c35", 0.72 + rand() * 0.2, baseY + 0.3);
      }
    }
    return;
  }

  const defaultStep =
    kind === "bazaar" ? 14 : kind === "warehouse" ? 30 : kind === "campus" ? 28 : kind === "resort" ? 24 : 18;
  const step = opts.step ?? defaultStep;
  const nx = Math.max(1, Math.floor(wLot / step));
  const nz = Math.max(1, Math.floor(dLot / step));
  const u = wLot / nx;
  const v = dLot / nz;
  const treeProb = opts.treeProb ?? (kind === "bazaar" ? 0.05 : kind === "warehouse" ? 0.08 : 0.16);

  for (let a = 0; a < nx; a++) {
    for (let b = 0; b < nz; b++) {
      const x = x1 + (a + 0.5) * u;
      const z = z1 + (b + 0.5) * v;
      if (rand() < treeProb) {
        putTree(x, z, 0.8 + rand() * 0.3);
        continue;
      }
      if (kind === "warehouse") {
        drawWarehouse(
          ctx,
          x,
          z,
          u - 3.6,
          v - 5.2,
          opts.minH ?? 12,
          ward,
          opts.warehouseWall ?? "#e5dcca",
          opts.warehouseRoof ?? pick(style.roofs),
          "#545b58",
          baseY + 0.3,
        );
      } else if (kind === "resort" && rand() < 0.24 && u > 18 && v > 16) {
        // Resort courtyard pool surrounded by palm trees
        add(x, z, baseY + 0.3, u - 4, v - 4, 0.5, "#efe6d3", box);
        add(x, z, baseY + 0.72, u - 9, v - 9, 0.35, "#3dc2d4", box);
        putTree(x - u * 0.32, z - v * 0.3, 0.65);
      } else {
        const minH = opts.minH ?? (kind === "bazaar" ? 11 : kind === "residential" ? 14 : kind === "chalet" ? 10 : 12);
        const lvls = opts.levels ?? (kind === "residential" ? 4 : 3);
        const h = minH + Math.floor(rand() * lvls) * 4;
        drawDetailedBuilding(
          ctx,
          x,
          z,
          u - 2.2 - rand() * 1.6,
          v - 2.8 - rand() * 1.6,
          h,
          ward,
          style,
          baseY + 0.3,
          {
            awning: kind === "bazaar" || (kind === "resort" && rand() < 0.35),
            solar: opts.solar,
          },
        );
      }
    }
  }
}

/** Add a continuous animated ambient train along x=615 railway corridor */
export interface MovingRail {
  mesh: import("three").Object3D;
  minZ: number;
  maxZ: number;
  speed: number;
  dir: number;
  offset: number;
}

/** Add a lush tree-lined avenue along a segment */
export function plantAvenue(
  ctx: CraftCtx,
  a: Pt,
  b: Pt,
  spacing: number,
  leafColors: string[],
  offsetSide = 0,
  mode: "round" | "pine" | "palm" = "round",
  baseY = 0,
) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  if (len < spacing) return;
  const nx = (-dz / len) * offsetSide;
  const nz = (dx / len) * offsetSide;
  const n = Math.floor(len / spacing);
  for (let i = 0; i <= n; i++) {
    const t = i / Math.max(1, n);
    const x = a[0] + dx * t + nx;
    const z = a[1] + dz * t + nz;
    if (mode === "pine") drawPine(ctx, x, z, leafColors, 0.72 + ctx.rand() * 0.2, baseY);
    else if (mode === "palm") drawPalm(ctx, x, z, leafColors, 0.74 + ctx.rand() * 0.2, baseY);
    else drawTree(ctx, x, z, leafColors, "#7d5c40", 0.72 + ctx.rand() * 0.2, baseY);
  }
}
