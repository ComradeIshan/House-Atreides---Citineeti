import * as T from "three";
import { centers, paths, river, type Pt } from "../plan";
import { createBuilder } from "./helpers";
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

const stoneWall = ["#dcd5c9", "#cfc6b6", "#e6dfd2", "#c8bfb0", "#b8afa0"];
const timberRoof = ["#4f5d61", "#6c4b39", "#5c676b", "#824933", "#3f4e4d"];
const pineColors = ["#2b5238", "#386342", "#244532", "#45704a", "#335c3d"];
const orchardLeaf = ["#6c9142", "#87a34d", "#a6ad54", "#c96f53", "#799b48"];

/** Lake/stream centerline: aligns with river(x) so Site A cleanly bridges the narrow lake neck */
export function gorgeZ(x: number) {
  return river(x);
}

/** Wide scenic ALPINE LAKE in the valley center, narrowing east into a gentle mountain stream */
export function gorgeHalfWidth(x: number) {
  if (x >= 265 && x <= 465) {
    // Broad glacial lake oval between W1, W3, and W4!
    const u = (x - 365) / 100;
    return 36 + Math.max(0, 1 - u * u) * 34;
  }
  if (x < 210) {
    // Lake western cove fed by cliff waterfalls
    return 44;
  }
  return 26;
}

export const mountainMeta: ThemeMeta = {
  id: "mountain",
  name: "Mountain",
  subtitle: "4-Side Peaks · Central Alpine Lake",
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
    land: "#81996c",
    water: "#2c82ab",
    waterStroke: "#72badb",
    road: "#7d7c75",
    flood: "#3b92c4",
    bgRadial: "#edf4f1",
    bgDot: "#bac9c2",
    accent: "#284d38",
    sunColor: 0xfff6ea,
    sunIntensity: 2.6,
    hemiSky: 0xe6f1f7,
    hemiGround: 0x677368,
    hemiIntensity: 1.88,
    rainColor: "#639ec9",
    bridgeDeck: "#595e5c",
    bridgeRail: "#d9ccb4",
    bridgePier: "#7f7e78",
  },
  // Shows perimeter mountain ridge triangles framing a WIDE central alpine lake!
  minimapWaterPath: "M90 385 Q180 355 280 365 Q365 315 465 365 Q580 390 710 385",
  minimapWaterWidth: 0,
  minimapExtras: [
    // Perimeter mountain range bands on all 4 sides
    { d: "M90 60 L710 60 L710 112 L590 92 L460 120 L320 90 L190 118 L90 105 Z", fill: "#5f6e67", stroke: "#46544e", strokeWidth: 3 },
    { d: "M90 60 L132 60 L122 280 L145 450 L128 630 L90 630 Z", fill: "#697870", stroke: "#4b5952", strokeWidth: 2 },
    { d: "M668 60 L710 60 L710 630 L674 630 L682 390 L666 190 Z", fill: "#63726b", stroke: "#46544e", strokeWidth: 2 },
    { d: "M90 630 L710 630 L710 595 L560 608 L400 588 L220 605 L90 592 Z", fill: "#6e7d74", opacity: 0.78 },
    // Snow caps along northern ridge
    { d: "M190 62 L212 88 L168 88 Z M370 62 L396 90 L344 90 Z M555 62 L582 92 L528 92 Z", fill: "#eef4f5" },
    // Central Alpine Lake oval + outlet stream
    {
      d: "M100 368 Q170 345 248 366 Q365 322 478 366 Q585 384 710 382 L710 408 Q585 408 478 424 Q365 458 248 418 Q170 436 100 412 Z",
      fill: "#5caed4",
      stroke: "#2d7ca3",
      strokeWidth: 4,
    },
    // Hot spring pool near W6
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
  const {
    rand,
    pick,
    box,
    round,
    tree,
    spire,
    detailBox,
    add,
    road,
    flushBatches,
  } = createBuilder(73);
  const detailObjects: T.Object3D[] = [];

  const minX = expanded ? EXP_MIN_X : 90;
  const maxX = expanded ? EXP_MAX_X : 690;
  const minZ = expanded ? EXP_MIN_Z : 110;
  const maxZ = expanded ? EXP_MAX_Z : 610;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const centerX = expanded ? EXP_CENTER_X : 390;
  const centerZ = expanded ? EXP_CENTER_Z : 360;

  function pine(x: number, z: number, k = 1, baseY = 0) {
    const h = (12 + rand() * 12) * k;
    add(x, z, baseY, 1.5 * k, 1.5 * k, h * 0.34, "#5c4534", round);
    add(x, z, baseY + h * 0.22, h * 0.54, h * 0.54, h * 0.48, pick(pineColors), spire);
    add(x, z, baseY + h * 0.48, h * 0.38, h * 0.38, h * 0.46, pick(pineColors), spire);
  }

  function orchardTree(x: number, z: number, k = 1) {
    const h = (7 + rand() * 5) * k;
    add(x, z, 0, 1.2, 1.2, h * 0.55, "#6b4c35");
    add(x, z, h * 0.35, h * 0.68, h * 0.68, h * 0.62, pick(orchardLeaf), tree, rand() * 3);
  }

  function mountainPeak(x: number, z: number, radius: number, height: number, baseY = -2) {
    const rot = rand() * 1.1;
    // Lower forested foothill skirt
    add(x, z, baseY, radius * 1.65, radius * 1.65, height * 0.38, "#4c6649", spire, rot);
    // Mid rocky granite mass
    add(x, z, baseY + height * 0.24, radius * 1.22, radius * 1.22, height * 0.46, "#697570", spire, rot + 0.35);
    add(x, z, baseY + height * 0.5, radius * 0.88, radius * 0.88, height * 0.36, "#7e8a84", spire, rot + 0.15);
    // Snow-dusted jagged summit
    add(x, z, baseY + height * 0.72, radius * 0.54, radius * 0.54, height * 0.3, "#eef4f6", spire, rot + 0.15);
  }

  function chalet(x: number, z: number, w: number, d: number, h: number, ward: number, baseY = 0) {
    add(x, z, baseY, w, d, h * 0.42, pick(["#b5ac9d", "#a69e8e"]), box, 0, ward);
    add(x, z, baseY + h * 0.42, w - 0.3, d - 0.3, h * 0.58, pick(stoneWall), box, 0, ward);
    add(x, z, baseY + h, w + 1.6, d + 1.6, 1.0, pick(timberRoof));
    add(x, z, baseY + h + 0.9, w + 1.2, d + 1.2, 5.5, pick(timberRoof), spire);
    for (let y = 3; y < h - 1; y += 4.5) {
      add(x, z + d / 2, baseY + y, w * 0.45, 0.3, 2.0, "#4f4338", detailBox);
    }
  }

  // Deep alpine granite base & lake bed
  add(centerX, centerZ, -34, width, depth, 20, "#505754");
  add(centerX, centerZ, -14.5, width, depth, 7.0, "#195270");

  // Full alpine water layer (wide lake in valley center + outlet stream east!)
  const waterways = new T.Mesh(
    new T.PlaneGeometry(width, depth * 0.48, 72, 24).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({
      color: "#2c82ab",
      roughness: 0.22,
      metalness: 0.08,
      transparent: true,
      opacity: 0.85,
    }),
  );
  waterways.position.set(centerX, -6.8, 390);
  group.add(waterways);

  // Carve valley meadow basin around the WIDE CENTRAL ALPINE LAKE
  const stepX = expanded ? 12 : 6;
  for (let x = minX + stepX / 2; x < maxX; x += stepX) {
    const cz = gorgeZ(x);
    const hw = gorgeHalfWidth(x);
    const nEdge = cz - hw;
    const sEdge = cz + hw;

    if (nEdge > minZ + 4) {
      add(x, (minZ + nEdge) / 2, -13, stepX + 0.4, nEdge - minZ, 13, "#879e6e");
    }
    if (maxZ > sEdge + 4) {
      add(x, (maxZ + sEdge) / 2, -13, stepX + 0.4, maxZ - sEdge, 13, "#879e6e");
    }
    // Natural rocky boulder shoreline edging the central alpine lake
    for (const side of [-1, 1]) {
      add(x, cz + side * (hw - 2), -10, stepX + 0.4, 7, 10.6, "#7b8078");
      if (rand() < 0.42) {
        add(x, cz + side * (hw + 2), -1.5, 6, 6, 4.2, "#8c9189", tree, rand());
      }
      if (rand() < 0.35 && Math.abs(x - 250) > 25 && Math.abs(x - 360) > 22 && Math.abs(x - 480) > 22) {
        pine(x, cz + side * (hw + 12), 0.82);
      }
    }
    // Gentle lake shimmer streaks
    if (rand() < 0.6) {
      add(x, cz + (rand() - 0.5) * hw * 1.1, -6.6, rand() * 14 + 3, 1.0, 0.3, "#cceef7");
    }
  }

  // Stepped TERRACED MOUNTAIN RANGES wrapping ALL 4 SIDES!
  // Tallest dramatic peaks on North, West & East-back; lower scenic foothills on South/SE so camera sightline stays WIDE OPEN!
  if (expanded) {
    // 1. NORTH WALL (colossal snow-capped range across the horizon!)
    const northPeaks: [number, number, number, number][] = [
      [-150, -85, 115, 195],
      [15, -90, 105, 180],
      [175, -95, 110, 205],
      [345, -92, 98, 175],
      [515, -95, 118, 215],
      [685, -88, 122, 225],
      [865, -82, 130, 240],
    ];
    for (const [px, pz, r, h] of northPeaks) mountainPeak(px, pz, r, h);

    // 2. WEST WALL (high ridges rising directly behind W2/W3/W5!)
    const westPeaks: [number, number, number, number][] = [
      [-140, 80, 102, 170],
      [-145, 240, 96, 158],
      [-150, 560, 100, 165],
      [-130, 740, 105, 152],
    ];
    for (const [px, pz, r, h] of westPeaks) mountainPeak(px, pz, r, h);

    // 3. EAST WALL (dramatic ridge framing the outlet stream!)
    const eastPeaks: [number, number, number, number][] = [
      [910, 90, 110, 185],
      [920, 250, 98, 158],
      [925, 575, 102, 148],
      [895, 755, 95, 130],
    ];
    for (const [px, pz, r, h] of eastPeaks) mountainPeak(px, pz, r, h);

    // 4. SOUTH / SW RIM (scenic lower foothills so default SE camera peeks cleanly over into the valley!)
    const southPeaks: [number, number, number, number][] = [
      [35, 795, 84, 92],
      [215, 815, 70, 68],
      [420, 822, 65, 58],
      [695, 812, 74, 72],
    ];
    for (const [px, pz, r, h] of southPeaks) mountainPeak(px, pz, r, h);

    // Animated CASCADING WATERFALL tumbling off the western mountain wall into the central lake!
    const wfX = -62;
    const wfZ = 390;
    add(wfX - 28, wfZ, -4, 48, 74, 88, "#6a7570");
    add(wfX - 4, wfZ, -6, 10, 32, 86, "#5bc3e3");
    const splashGroup = new T.Group();
    const foamMat = new T.MeshBasicMaterial({ color: "#eaf9ff", transparent: true, opacity: 0.72 });
    const droplets = Array.from({ length: 12 }, (_, i) => {
      const m = new T.Mesh(new T.BoxGeometry(4, 10, 5), foamMat);
      m.position.set(wfX + 2 + (i % 3) * 2, (i * 7) % 78, wfZ - 11 + (i % 4) * 7.5);
      splashGroup.add(m);
      return m;
    });
    group.add(splashGroup);

    // Store animated refs on closure
    (group.userData as { droplets?: T.Mesh[] }).droplets = droplets;

    // Dense alpine pine forest blanketing ALL surrounding foothills!
    for (let i = 0; i < 240; i++) {
      const px = minX + 25 + rand() * (width - 50);
      const pz = minZ + 25 + rand() * (depth - 50);
      const insideCore = px > 80 && px < 700 && pz > 100 && pz < 620;
      if (insideCore) continue;
      if (Math.abs(pz - gorgeZ(px)) < gorgeHalfWidth(px) + 26) continue;
      pine(px, pz, 0.95 + rand() * 0.7);
    }

    // Mountain hillside hamlet chalets perched along terraced slopes outside core!
    for (const [x1, x2, z1, z2, elev] of [
      [120, 310, -25, 65, 10],
      [420, 620, -20, 70, 12],
      [715, 845, 145, 315, 8],
      [715, 845, 455, 600, 7],
      [120, 290, 655, 745, 6],
      [490, 640, 655, 740, 6],
    ]) {
      add((x1 + x2) / 2, (z1 + z2) / 2, 0, x2 - x1, z2 - z1, elev, "#7b8f62");
      for (let x = x1 + 24; x < x2 - 18; x += 38) {
        for (let z = z1 + 24; z < z2 - 18; z += 36) {
          if (rand() < 0.38) {
            pine(x, z, 0.85, elev);
          } else {
            chalet(x, z, 18, 16, 10 + Math.floor(rand() * 2) * 4, -1, elev);
          }
        }
      }
    }

    // Winding mountain pass approach roads curving down from the passes!
    road([[-40, 260], [20, 240], [55, 275], [99, 260]], 6.5, "#9c988c", "#666762", "#e3d9b5");
    road([[666, 520], [740, 500], [790, 540], [860, 515]], 6.5, "#9c988c", "#666762", "#e3d9b5");
    road([[577, 136], [565, 70], [595, 15], [570, -40]], 6.5, "#9c988c", "#666762", "#e3d9b5");
    road([[480, 595], [495, 675], [465, 740], [485, 810]], 6.5, "#9c988c", "#666762", "#e3d9b5");
  } else {
    // Compact mode perimeter peaks on all 4 sides
    for (const [px, pz, r, h] of [
      [120, 118, 44, 68],
      [310, 112, 40, 60],
      [510, 114, 48, 76],
      [662, 118, 48, 82],
      [674, 285, 42, 62],
      [674, 545, 44, 58],
      [100, 595, 40, 52],
      [102, 240, 38, 56],
      [455, 604, 34, 38],
    ]) {
      mountainPeak(px, pz, r, h);
    }
  }

  // Ward lots at exact fixed locations (trimmed slightly north of wide lake oval so lake shines!)
  const lots: [number, number, number, number, number][] = [
    [106, 275, 122, 151, 4],
    [110, 216, 176, 211, 4],
    [268, 325, 179, 219, 4],
    [106, 215, 229, 318, 1],
    [270, 311, 285, 326, 1],
    [358, 472, 180, 249, 0],
    [360, 469, 266, 316, 0],
    [502, 556, 279, 334, 5],
    [586, 647, 228, 319, 5],
    [363, 474, 120, 152, 5],
    [576, 655, 127, 205, 5],
    [109, 218, 452, 505, 2],
    [115, 221, 535, 586, 2],
    [260, 339, 537, 590, 2],
    [382, 460, 543, 592, 3],
    [506, 558, 478, 578, 3],
    [590, 657, 474, 585, 5],
  ];

  for (const [x1, x2, z1, z2, i] of lots) {
    add(
      (x1 + x2) / 2,
      (z1 + z2) / 2,
      0,
      x2 - x1 + 4,
      z2 - z1 + 4,
      0.3,
      i === 2 ? "#7a9458" : i === 1 ? "#9c9990" : i === 3 ? "#8aa171" : "#b3aa96",
    );
    const step = i === 1 ? 30 : i === 3 ? 27 : i === 2 ? 23 : i === 0 ? 14 : 17;
    const nx = Math.max(1, Math.floor((x2 - x1) / step));
    const nz = Math.max(1, Math.floor((z2 - z1) / step));
    const u = (x2 - x1) / nx;
    const v = (z2 - z1) / nz;
    for (let a = 0; a < nx; a++) {
      for (let b = 0; b < nz; b++) {
        const x = x1 + (a + 0.5) * u;
        const z = z1 + (b + 0.5) * v;
        if (i === 2 && rand() < 0.42) {
          orchardTree(x, z, 0.9 + rand() * 0.35);
          continue;
        }
        if (rand() < (i === 0 ? 0.06 : 0.18)) {
          pine(x, z, 0.78 + rand() * 0.35);
          continue;
        }
        if (i === 1) {
          add(x, z, 0, u - 4, v - 5, 13, "#cfc9bd", box, 0, 1);
          add(x, z, 13, u - 2, v - 3, 4, "#59686e", spire);
        } else if (i === 2) {
          add(x, z, 0, u - 3.5, v - 5, 8.5, "#e3d6bc", box, 0, 2);
          add(x, z, 8.5, u - 1.5, v - 3, 4.2, pick(["#8e5237", "#5c7048"]), spire);
        } else {
          const elev = i === 5 ? 2.4 : i === 0 ? 1.2 : 0;
          if (elev > 0) add(x, z, 0, u - 1.5, v - 1.5, elev, "#8a857a");
          chalet(
            x,
            z,
            u - 2.4 - rand() * 1.4,
            v - 3 - rand() * 1.5,
            (i === 4 ? 7 : i === 5 ? 13 : 11) + Math.floor(rand() * 3) * 3.5,
            i,
            elev,
          );
        }
      }
    }
  }

  // W2 Open-cut mine terraces + Hydro powerhouse overlooking the lake
  for (let j = 0; j < 4; j++) {
    add(142, 260, j * 5.2, 46 - j * 7, 36 - j * 6, 5.2, j % 2 === 0 ? "#8a7866" : "#6f6257");
  }
  add(186, 338, -2, 28, 18, 16, "#d4d0c5");
  add(186, 338, 14, 30, 20, 4, "#3b5f73", spire);
  for (const dx of [-6, 0, 6]) {
    add(186 + dx, 324, 2, 3.2, 22, 3.2, "#465a66", round, 0, -1, 0.45);
  }
  add(186, 350, -6.4, 26, 9, 2.2, "#bfe8f5");

  // W1 Hill Bazaar gate
  for (const x of [396, 416, 436]) {
    const h = x === 416 ? 32 : 24;
    add(x, 256, 0, 18, 13, h, "#cfb292");
    add(x, 256, h, 19, 15, 7, "#634131", spire);
  }

  // W4 Polytechnic courtyard
  add(426, 486, 0, 82, 57, 0.6, "#7b9464");
  for (const x of [394, 458]) chalet(x, 485, 14, 50, 14, 3);
  chalet(426, 466, 51, 16, 17, 3);
  add(426, 466, 17, 12, 12, 16, "#dcd5c9");
  add(426, 466, 33, 14, 14, 9, "#3e5359", spire);

  // W6 Hot springs pools + animated steam puffs
  add(532, 226, 0.3, 46, 34, 1.8, "#8f8b82");
  add(525, 226, 1.4, 18, 18, 1.1, "#4ecad4", round);
  add(542, 228, 1.4, 14, 14, 1.1, "#5dd6dc", round);
  const steamGroup = new T.Group();
  const steamMat = new T.MeshBasicMaterial({
    color: "#ffffff",
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const puffs = Array.from({ length: 6 }, (_, i) => {
    const s = new T.Mesh(new T.DodecahedronGeometry(3.2 + (i % 2)), steamMat);
    s.position.set(525 + (i % 3) * 8, 5 + i * 3, 224 + (i % 2) * 6);
    steamGroup.add(s);
    return s;
  });
  group.add(steamGroup);

  // Exact core road graph matching fixed coordinates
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

  // Stone arch bridges across the lake narrows & outlet stream
  for (const x of [360, 480, 577]) {
    const z = gorgeZ(x);
    const span = gorgeHalfWidth(x) * 2 + 8;
    for (let j = -1; j <= 1; j++) add(x, z + j * (span * 0.3), -9, 13, 4.5, 9, "#7d7a72");
    for (const dx of [-6, 6]) add(x + dx, z, 1, 1.2, span, 1.8, "#c2b8a3");
  }

  // Mountain railway corridor (aligns with fixed Site B agency polygon)
  for (let z = 113; z < 607; z += 5) add(615, z, 0, 12, 2, 0.9, "#6e5d4d");
  for (const x of [612, 618]) add(x, 360, 0.85, 1, 498, 0.5, "#4e4d4b");
  for (let j = 0; j < 6; j++) {
    add(615, 330 + j * 19, 1.4, 9, 17, 6, "#435c4a");
    add(615, 330 + j * 19, 7.4, 9, 17, 1, "#d9d4c5");
  }

  const meshes = flushBatches(
    group,
    [box, tree, round, spire, detailBox],
    detailObjects,
  );
  const tintTargets = meshes.filter((m) => m.batch === box);
  const droplets = (group.userData as { droplets?: T.Mesh[] }).droplets ?? [];

  return {
    group,
    tintTargets,
    waterMeshes: [
      {
        mesh: waterways,
        baseY: -6.8,
        amp: 0.58,
        freq: 0.0022,
        bobAmp: 0.25,
        bobFreq: 0.0024,
      },
    ],
    detailObjects,
    animate(tMs, dt) {
      puffs.forEach((p, i) => {
        const cyc = (tMs * 0.0005 + i * 0.17) % 1;
        p.position.y = 4 + cyc * 18;
        const s = 0.7 + cyc * 0.8;
        p.scale.set(s, s * 0.7, s);
      });
      for (const d of droplets) {
        d.position.y -= dt * 52;
        if (d.position.y < -4) d.position.y = 78;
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
