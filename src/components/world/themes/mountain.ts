import * as T from "three";
import { centers, paths, river, type Pt } from "../plan";
import { createBuilder } from "./helpers";
import {
  drawDetailedBuilding,
  drawPine,
  fillDistrictLot,
  plantAvenue,
  type BldgStyle,
} from "./craft";
import {
  EXP_CENTER_X,
  EXP_CENTER_Z,
  EXP_DEPTH,
  EXP_MAX_X,
  EXP_MAX_Z,
  EXP_MIN_X,
  EXP_MIN_Z,
  EXP_WIDTH,
} from "./surround";
import type { ThemeBuildResult, ThemeConfig, ThemeMeta } from "./types";

const stoneWall = ["#e4dfd3", "#d6cec0", "#eee8dc", "#cfc6b6", "#c6bdb0"];
const timberRoof = ["#4f5d61", "#784c35", "#5c676b", "#914d33", "#3e524c"];
const pineColors = ["#2e573b", "#3c6945", "#274a34", "#49754e", "#356140"];
const orchardLeaf = ["#6c9142", "#87a34d", "#a6ad54", "#c96f53", "#799b48"];

const mountainStyle: BldgStyle = {
  walls: stoneWall,
  roofs: timberRoof,
  trim: "#d8cfc0",
  window: "#4a433a",
  windowSide: "#574f45",
  awnings: ["#8e4f34", "#3e6150", "#b87f35"],
  terrace: "#b5ad9c",
  pitchedProb: 0.78, // Iconic alpine gabled roofs!
  tankProb: 0.25,
  plinthColor: "#9c9484",
};

export function gorgeZ(x: number) {
  return river(x);
}

export function gorgeHalfWidth(x: number) {
  if (x >= 265 && x <= 465) {
    const u = (x - 365) / 100;
    return 35 + Math.max(0, 1 - u * u) * 32;
  }
  if (x < 210) return 42;
  return 26;
}

export const mountainMeta: ThemeMeta = {
  id: "mountain",
  name: "Mountain",
  subtitle: "Alpine Skyline · Lake & Dense Valley Town",
  waterBody: "Alpine Lake & Stream",
  wardNames: [
    "Hill Bazaar",
    "Mine & Hydro",
    "Orchard Mandi",
    "Polytechnic",
    "Valley Homes",
    "Inns & Springs",
  ],
  palette: {
    land: "#8da375",
    water: "#2d83ab",
    waterStroke: "#72badb",
    road: "#7d7c75",
    flood: "#3b92c4",
    bgRadial: "#edf4f1",
    bgDot: "#bac9c2",
    accent: "#284d38",
    sunColor: 0xfff6ea,
    sunIntensity: 2.6,
    hemiSky: 0xe6f1f7,
    hemiGround: 0x6f7d6e,
    hemiIntensity: 1.9,
    rainColor: "#639ec9",
    bridgeDeck: "#595e5c",
    bridgeRail: "#d9ccb4",
    bridgePier: "#7f7e78",
  },
  minimapWaterPath: "M90 385 Q180 355 280 365 Q365 315 465 365 Q580 390 710 385",
  minimapWaterWidth: 0,
  minimapExtras: [
    { d: "M90 60 L710 60 L710 112 L590 92 L460 120 L320 90 L190 118 L90 105 Z", fill: "#5f6e67", stroke: "#46544e", strokeWidth: 3 },
    { d: "M90 60 L132 60 L122 280 L145 450 L128 630 L90 630 Z", fill: "#697870", stroke: "#4b5952", strokeWidth: 2 },
    { d: "M190 62 L212 88 L168 88 Z M370 62 L396 90 L344 90 Z M555 62 L582 92 L528 92 Z", fill: "#eef4f5" },
    {
      d: "M100 368 Q170 345 248 366 Q365 322 478 366 Q585 384 710 382 L710 408 Q585 408 478 424 Q365 458 248 418 Q170 436 100 412 Z",
      fill: "#5caed4",
      stroke: "#2d7ca3",
      strokeWidth: 4,
    },
    { d: "M536 226 L536 226.2", stroke: "#54cbd4", strokeWidth: 22 },
  ],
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
  cameraTargets: {
    City: [390, 360],
    W1: [414, 325],
    W2: centers[1],
    W3: centers[2],
    W4: centers[3],
    W5: centers[4],
    W6: centers[5],
    "Site A": [250, 390],
    "Site B": [610, 410],
  },
  waterZ: gorgeZ,
  waterHalfWidth: gorgeHalfWidth,
};

function buildMountain(_hero: boolean, expanded: boolean): ThemeBuildResult {
  const group = new T.Group();
  const ctx = createBuilder(73);
  const { rand, box, round, tree, spire, detailBox, add, road, flushBatches } = ctx;
  const detailObjects: T.Object3D[] = [];

  const minX = expanded ? EXP_MIN_X : 90;
  const maxX = expanded ? EXP_MAX_X : 690;
  const minZ = expanded ? EXP_MIN_Z : 110;
  const maxZ = expanded ? EXP_MAX_Z : 610;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const centerX = expanded ? EXP_CENTER_X : 390;
  const centerZ = expanded ? EXP_CENTER_Z : 360;

  function peak(x: number, z: number, radius: number, height: number) {
    const rot = rand() * 0.9;
    add(x, z, -2, radius * 1.4, radius * 1.4, height * 0.42, "#516b4d", spire, rot);
    add(x, z, height * 0.28, radius * 1.02, radius * 1.02, height * 0.44, "#6f7b75", spire, rot + 0.3);
    add(x, z, height * 0.62, radius * 0.62, radius * 0.62, height * 0.34, "#eef4f6", spire, rot + 0.3);
  }

  // Deep alpine granite base & lake bed
  add(centerX, centerZ, -32, width, depth, 19, "#59615c");
  add(centerX, centerZ, -13.5, width, depth, 6.5, "#195270");

  const waterways = new T.Mesh(
    new T.PlaneGeometry(width, depth * 0.48, 72, 24).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ color: "#2c82ab", roughness: 0.22, metalness: 0.08, transparent: true, opacity: 0.85 }),
  );
  waterways.position.set(centerX, -6.8, 390);
  group.add(waterways);

  // Carve valley meadow basin around the central alpine lake
  const stepX = expanded ? 12 : 6;
  for (let x = minX + stepX / 2; x < maxX; x += stepX) {
    const cz = gorgeZ(x);
    const hw = gorgeHalfWidth(x);
    const nEdge = cz - hw;
    const sEdge = cz + hw;
    if (nEdge > minZ + 4) add(x, (minZ + nEdge) / 2, -13, stepX + 0.4, nEdge - minZ, 13, "#90a477");
    if (maxZ > sEdge + 4) add(x, (maxZ + sEdge) / 2, -13, stepX + 0.4, maxZ - sEdge, 13, "#90a477");
    for (const side of [-1, 1]) {
      add(x, cz + side * (hw - 2), -10, stepX + 0.4, 7, 10.6, "#7b8078");
      if (rand() < 0.36 && Math.abs(x - 250) > 24 && Math.abs(x - 360) > 22 && Math.abs(x - 480) > 22 && Math.abs(x - 577) > 20) {
        drawPine(ctx, x, cz + side * (hw + 12), pineColors, 0.78);
      }
    }
    if (rand() < 0.62) add(x, cz + (rand() - 0.5) * hw * 1.1, -6.6, rand() * 14 + 3, 1.0, 0.3, "#cceef7");
  }

  // Sculpted, tasteful alpine skyline framing the BACK (North & NW corner) — NOT swallowing the whole map!
  const droplets: T.Mesh[] = [];
  if (expanded) {
    const skyline: [number, number, number, number][] = [
      [-155, -88, 66, 118],
      [-45, -96, 58, 102],
      [85, -94, 62, 110],
      [255, -98, 56, 98],
      [445, -96, 60, 106],
      [645, -96, 64, 115],
      [845, -92, 68, 122],
      [-165, 90, 56, 95],
      [-168, 260, 52, 86],
      [-165, 560, 54, 88],
      [935, 110, 52, 84],
    ];
    for (const [px, pz, r, h] of skyline) peak(px, pz, r, h);

    // Scenic cascading waterfall into western lake cove!
    const wfX = -98;
    const wfZ = 390;
    add(wfX - 24, wfZ, -4, 42, 68, 72, "#6a7570");
    add(wfX - 3, wfZ, -6, 9, 28, 70, "#5bc3e3");
    const foamMat = new T.MeshBasicMaterial({ color: "#eaf9ff", transparent: true, opacity: 0.72 });
    for (let i = 0; i < 10; i++) {
      const m = new T.Mesh(new T.BoxGeometry(4, 9, 5), foamMat);
      m.position.set(wfX + 2 + (i % 2) * 2, (i * 6.5) % 62, wfZ - 9 + (i % 4) * 6);
      group.add(m);
      droplets.push(m);
    }
  } else {
    for (const [px, pz, r, h] of [[120, 118, 36, 54], [310, 114, 34, 48], [520, 114, 40, 58], [662, 118, 40, 62]]) {
      peak(px, pz, r, h);
    }
  }

  // Animated wooden rowboats gliding smoothly across the central alpine lake!
  const boats: Array<{ group: T.Group; cx: number; cz: number; rx: number; rz: number; speed: number; phase: number }> = [];
  for (const [cx, cz, rx, rz, speed, phase] of [[355, 390, 42, 18, 0.28, 0], [395, 398, 30, 14, 0.22, 2.5], [160, 392, 26, 12, 0.24, 4.1]]) {
    const bg = new T.Group();
    const hull = new T.Mesh(new T.BoxGeometry(4.4, 2.0, 11), new T.MeshStandardMaterial({ color: "#7d4f32" }));
    hull.position.y = 0.6;
    bg.add(hull);
    const cabin = new T.Mesh(new T.BoxGeometry(3.2, 1.4, 3.6), new T.MeshStandardMaterial({ color: "#e8dabd" }));
    cabin.position.y = 1.9;
    bg.add(cabin);
    bg.position.set(cx, -6.5, cz);
    group.add(bg);
    boats.push({ group: bg, cx, cz, rx, rz, speed, phase });
  }

  // CORE 6-WARD HIGH-CRAFT LOTS
  const coreLots: Array<[number, number, number, number, number, "bazaar" | "chalet" | "campus" | "warehouse" | "orchard"]> = [
    [106, 275, 122, 151, 4, "chalet"],
    [110, 216, 176, 211, 4, "chalet"],
    [268, 325, 179, 219, 4, "chalet"],
    [106, 215, 229, 318, 1, "warehouse"],
    [270, 311, 285, 326, 1, "warehouse"],
    [358, 472, 180, 249, 0, "bazaar"],
    [360, 469, 266, 316, 0, "bazaar"],
    [502, 556, 279, 334, 5, "chalet"],
    [586, 647, 228, 319, 5, "chalet"],
    [363, 474, 120, 152, 5, "chalet"],
    [576, 655, 127, 205, 5, "chalet"],
    [109, 218, 452, 505, 2, "warehouse"],
    [115, 221, 535, 586, 2, "orchard"],
    [260, 339, 537, 590, 2, "warehouse"],
    [382, 460, 543, 592, 3, "campus"],
    [506, 558, 478, 578, 3, "campus"],
    [590, 657, 474, 585, 5, "chalet"],
  ];

  for (const [x1, x2, z1, z2, ward, kind] of coreLots) {
    fillDistrictLot(ctx, x1, x2, z1, z2, ward, ward === 2 ? "#7a9458" : ward === 3 ? "#8aa171" : "#b8b09c", kind, mountainStyle, kind === "orchard" ? orchardLeaf : pineColors, {
      step: ward === 1 ? 28 : ward === 3 ? 27 : ward === 2 ? 23 : ward === 0 ? 15 : 19,
      minH: ward === 4 ? 7 : ward === 1 ? 12 : 10,
      levels: ward === 4 ? 2 : 3,
      baseY: ward === 5 ? 1.8 : 0,
      treeMode: kind === "orchard" ? "round" : "pine",
      warehouseWall: "#d4cec2",
      warehouseRoof: ward === 1 ? "#4b5f66" : "#874e36",
    });
  }

  // EXPANDED DENSE ALPINE VALLEY TOWN — RICH CHALET DISTRICTS, ORCHARDS, CAMPUSES & PARKS!
  if (expanded) {
    const outerLots: Array<[number, number, number, number, "bazaar" | "chalet" | "campus" | "warehouse" | "orchard" | "park", number]> = [
      // West highlands (extended W2 machinery/workshops & W5 valley homes & W3 orchards)
      [-115, 78, 108, 200, "chalet", 0.5],
      [-115, 78, 222, 326, "warehouse", 0.5],
      [-115, 78, 466, 592, "orchard", 0.5],
      [-185, -36, 624, 728, "orchard", 1.2],
      [-18, 92, 624, 728, "chalet", 1.0],
      [-185, 92, 748, 835, "park", 1.5],
      // North terraced village foothills (right below the snow-capped peaks!)
      [115, 225, -24, 90, "chalet", 2.0],
      [246, 332, -24, 90, "orchard", 2.0],
      [354, 466, -24, 90, "bazaar", 2.2],
      [486, 562, -24, 90, "chalet", 2.4],
      [636, 770, -24, 90, "chalet", 2.5],
      [788, 955, -18, 92, "park", 2.2],
      // South alpine residential, polytechnic expansion & orchards
      [115, 224, 624, 728, "orchard", 0.8],
      [115, 224, 748, 835, "chalet", 1.2],
      [246, 354, 624, 728, "campus", 0.8],
      [246, 354, 748, 835, "chalet", 1.2],
      [372, 464, 624, 728, "park", 0.8],
      [372, 464, 748, 835, "campus", 1.0],
      [496, 598, 624, 728, "chalet", 0.8],
      [496, 598, 748, 835, "chalet", 1.2],
      [636, 774, 624, 728, "chalet", 0.8],
      [636, 774, 748, 835, "chalet", 1.2],
      [794, 955, 624, 728, "chalet", 1.0],
      [794, 955, 748, 835, "park", 1.5],
      // East dense hill township, inns & timber markets
      [682, 818, 120, 224, "chalet", 1.6],
      [838, 955, 196, 336, "chalet", 2.0],
      [682, 818, 244, 336, "bazaar", 1.4],
      [682, 818, 460, 502, "park", 1.0],
      [838, 955, 460, 502, "chalet", 1.4],
      [682, 818, 538, 606, "chalet", 1.0],
      [838, 955, 538, 606, "chalet", 1.4],
    ];

    for (const [x1, x2, z1, z2, kind, baseY] of outerLots) {
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const mappedWard =
        cz < 110 && cx < 460
          ? 4
          : cx > 720
            ? 5
            : cz > 580 && cx > 400
              ? 3
              : cz > 450 && cx < 400
                ? 2
                : cx < 330
                  ? 1
                  : 0;
      fillDistrictLot(ctx, x1, x2, z1, z2, mappedWard, kind === "orchard" || kind === "park" ? "#7a9458" : "#b8b09c", kind, mountainStyle, kind === "orchard" ? orchardLeaf : pineColors, {
        step: kind === "warehouse" ? 30 : kind === "bazaar" ? 16 : 22,
        minH: kind === "warehouse" ? 11 : 10,
        levels: 3,
        baseY,
        treeMode: kind === "orchard" ? "round" : "pine",
        warehouseWall: "#d4cec2",
        warehouseRoof: "#4b5f66",
      });
    }

    // Complete valley road grid + scenic winding switchback roads
    for (const ps of [
      [[-120, 102], [968, 102]],
      [[-120, 212], [99, 212]],
      [[-120, 260], [99, 260]],
      [[-120, 520], [100, 520]],
      [[666, 520], [968, 520]],
      [[-185, 614], [968, 614]],
      [[-185, 738], [968, 738]],
      [[666, 234], [968, 234]],
      [[240, -34], [240, 118]],
      [[240, 595], [240, 842]],
      [[340, -34], [340, 120]],
      [[480, -34], [480, 170]],
      [[480, 595], [480, 842]],
      [[577, -34], [577, 136]],
      [[666, -34], [666, 842]],
      [[828, 102], [828, 345]],
      [[828, 445], [828, 842]],
    ] as Pt[][]) {
      road(ps, 8.5, "#b8b0a0", "#656662", "#e8dfb9");
    }

    const ez = gorgeZ(828);
    for (let j = -1; j <= 1; j++) add(828, ez + j * 18, -9, 13, 4.5, 9, "#7d7a72");
    for (const dx of [-6, 6]) add(828 + dx, ez, 1, 1.2, 62, 1.8, "#c2b8a3");

    plantAvenue(ctx, [-185, 842], [968, 842], 22, pineColors, 0, "pine");
    plantAvenue(ctx, [968, 180], [968, 842], 22, pineColors, 0, "pine");
  }

  // W2 Open-cut mine terraces + Hydro powerhouse beside lake
  for (let j = 0; j < 4; j++) {
    add(142, 260, j * 5.2, 46 - j * 7, 36 - j * 6, 5.2, j % 2 === 0 ? "#8a7866" : "#6f6257");
  }
  add(186, 338, -2, 28, 18, 16, "#d4d0c5");
  add(186, 338, 14, 30, 20, 4, "#3b5f73", spire);
  for (const dx of [-6, 0, 6]) add(186 + dx, 324, 2, 3.2, 22, 3.2, "#465a66", round, 0, -1, 0.45);
  add(186, 350, -6.4, 26, 9, 2.2, "#bfe8f5");

  // W1 Hill Bazaar gate
  for (const x of [396, 416, 436]) {
    const h = x === 416 ? 32 : 24;
    add(x, 256, 0, 18, 13, h, "#cfb292");
    add(x, 256, h, 19, 15, 7, "#634131", spire);
  }

  // W4 Polytechnic courtyard
  add(426, 486, 0, 82, 57, 0.6, "#7b9464");
  for (const x of [394, 458]) drawDetailedBuilding(ctx, x, 485, 14, 50, 14, 3, mountainStyle);
  drawDetailedBuilding(ctx, 426, 466, 51, 16, 17, 3, mountainStyle);
  add(426, 466, 17, 12, 12, 16, "#dcd5c9");
  add(426, 466, 33, 14, 14, 9, "#3e5359", spire);

  // W6 Hot springs pools + animated steam puffs!
  add(532, 226, 0.3, 46, 34, 1.8, "#8f8b82");
  add(525, 226, 1.4, 18, 18, 1.1, "#4ecad4", round);
  add(542, 228, 1.4, 14, 14, 1.1, "#5dd6dc", round);
  const steamGroup = new T.Group();
  const steamMat = new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.44, depthWrite: false });
  const puffs = Array.from({ length: 6 }, (_, i) => {
    const s = new T.Mesh(new T.DodecahedronGeometry(3.2 + (i % 2)), steamMat);
    s.position.set(525 + (i % 3) * 8, 5 + i * 3, 224 + (i % 2) * 6);
    steamGroup.add(s);
    return s;
  });
  group.add(steamGroup);

  // Core roads (exact graph!)
  for (const ps of [
    [[99, 260], [230, 260]],
    [[100, 520], [240, 520]],
    [[480, 520], [666, 520]],
    [[110, 165], [250, 165]],
    [[480, 170], [480, 342]],
    [[110, 220], [315, 220]],
    [[349, 256], [390, 256]],
    [[445, 256], [559, 256]],
    [[577, 136], [577, 260]],
  ] as Pt[][]) {
    road(ps, 6, "#b8b0a0", "#656662", "#e8dfb9");
  }
  const routes = Object.entries(paths).slice(0, -1);
  for (const [, ps] of routes) road(ps, 11, "#b8b0a0", "#656662", "#e8dfb9");

  for (const x of [360, 480, 577]) {
    const z = gorgeZ(x);
    const span = gorgeHalfWidth(x) * 2 + 8;
    for (let j = -1; j <= 1; j++) add(x, z + j * (span * 0.3), -9, 13, 4.5, 9, "#7d7a72");
    for (const dx of [-6, 6]) add(x + dx, z, 1, 1.2, span, 1.8, "#c2b8a3");
  }

  // Full alpine railway line + animated mountain train!
  const railStart = expanded ? EXP_MIN_Z + 5 : 113;
  const railEnd = expanded ? EXP_MAX_Z - 5 : 607;
  for (let z = railStart; z < railEnd; z += 5) add(615, z, 0, 12, 2, 0.9, "#6e5d4d");
  for (const x of [612, 618]) add(x, centerZ, 0.85, 1, railEnd - railStart, 0.5, "#4e4d4b");
  const trainGroup = new T.Group();
  for (let j = 0; j < 6; j++) {
    const car = new T.Mesh(new T.BoxGeometry(8.8, 6.0, 16.5), new T.MeshStandardMaterial({ color: j === 0 ? "#8e3026" : "#435c4a" }));
    car.position.set(0, 4.2, j * 18.5);
    car.castShadow = true;
    trainGroup.add(car);
  }
  trainGroup.position.set(615, 0, 260);
  group.add(trainGroup);

  const meshes = flushBatches(group, [box, tree, round, spire, detailBox], detailObjects);
  const tintTargets = meshes.filter((m) => m.batch === box);

  return {
    group,
    tintTargets,
    waterMeshes: [{ mesh: waterways, baseY: -6.8, amp: 0.58, freq: 0.0022, bobAmp: 0.25, bobFreq: 0.0024 }],
    detailObjects,
    animate(tMs, dt) {
      const ts = tMs * 0.001;
      const span = railEnd - railStart + 160;
      trainGroup.position.z = railStart - 130 + ((ts * 46) % span);
      puffs.forEach((p, i) => {
        const cyc = (ts * 0.5 + i * 0.17) % 1;
        p.position.y = 4 + cyc * 18;
        const s = 0.7 + cyc * 0.8;
        p.scale.set(s, s * 0.7, s);
      });
      for (const d of droplets) {
        d.position.y -= dt * 50;
        if (d.position.y < -4) d.position.y = 62;
      }
      for (const b of boats) {
        const ang = ts * b.speed + b.phase;
        const x = b.cx + Math.cos(ang) * b.rx;
        const z = b.cz + Math.sin(ang) * b.rz;
        b.group.position.set(x, -6.5 + Math.sin(ts * 2.5 + b.phase) * 0.2, z);
        b.group.rotation.y = Math.atan2(-Math.sin(ang) * b.rx, Math.cos(ang) * b.rz);
      }
    },
    rainBounds: [100, 680, 112, 604],
    floodBox: [250, 166, 257, 90, 2],
  };
}

export const mountainTheme: ThemeConfig = {
  meta: mountainMeta,
  bounds: [-210, 990, -140, 860],
  shadowExtent: Math.max(EXP_WIDTH, EXP_DEPTH) * 0.62,
  build: buildMountain,
};
