import * as T from "three";
import { centers, paths, river, type Pt } from "../plan";
import { createBuilder } from "./helpers";
import { buildOuterRing, EXP_CENTER_X, EXP_DEPTH, EXP_WIDTH } from "./surround";
import type { ThemeBuildResult, ThemeConfig, ThemeMeta } from "./types";

const stoneWall = ["#dcd5c9", "#cfc6b6", "#e6dfd2", "#c8bfb0", "#b8afa0"];
const timberRoof = ["#4f5d61", "#6c4b39", "#5c676b", "#824933", "#3f4e4d"];
const pineColors = ["#2e523a", "#3a6342", "#264733", "#46704b", "#355c3e"];
const orchardLeaf = ["#6c9142", "#87a34d", "#a6ad54", "#c96f53", "#799b48"];

export function gorgeZ(x: number) {
  return river(x);
}

export function gorgeHalfWidth() {
  return 29;
}

export const mountainMeta: ThemeMeta = {
  id: "mountain",
  name: "Mountain",
  subtitle: "Gorge River · Hydro & Pine Peaks",
  waterBody: "Gorge River",
  wardNames: [
    "Hill Bazaar",
    "Mine & Hydro",
    "Orchard Mandi",
    "Polytechnic",
    "Valley Homes",
    "Inns & Springs",
  ],
  palette: {
    land: "#899e74",
    water: "#2d7ca3",
    waterStroke: "#79b9d6",
    road: "#7d7c75",
    flood: "#3b92c4",
    bgRadial: "#f0f5f2",
    bgDot: "#c2cfc8",
    accent: "#2e4f3b",
    sunColor: 0xfff5e8,
    sunIntensity: 2.55,
    hemiSky: 0xebf2f7,
    hemiGround: 0x6f7a70,
    hemiIntensity: 1.85,
    rainColor: "#639ec9",
    bridgeDeck: "#595e5c",
    bridgeRail: "#d9ccb4",
    bridgePier: "#7f7e78",
  },
  minimapWaterPath: "M90 370 Q260 430 420 390 T720 390",
  minimapWaterWidth: 42,
  minimapExtras: [
    // Decorative ridge contours
    { d: "M105 130 L180 112 L250 128", stroke: "#5d6963", strokeWidth: 9, opacity: 0.7 },
    { d: "M520 122 L605 104 L685 130", stroke: "#5d6963", strokeWidth: 10, opacity: 0.7 },
    { d: "M480 585 L590 568 L680 595", stroke: "#5d6963", strokeWidth: 9, opacity: 0.7 },
    // Hot springs pool near W6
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

  function pine(x: number, z: number, k = 1, baseY = 0) {
    const h = (11 + rand() * 11) * k;
    add(x, z, baseY, 1.4 * k, 1.4 * k, h * 0.35, "#5c4534", round);
    add(x, z, baseY + h * 0.22, h * 0.52, h * 0.52, h * 0.48, pick(pineColors), spire);
    add(x, z, baseY + h * 0.48, h * 0.38, h * 0.38, h * 0.44, pick(pineColors), spire);
  }

  function orchardTree(x: number, z: number, k = 1) {
    const h = (7 + rand() * 5) * k;
    add(x, z, 0, 1.2, 1.2, h * 0.55, "#6b4c35");
    add(x, z, h * 0.35, h * 0.68, h * 0.68, h * 0.62, pick(orchardLeaf), tree, rand() * 3);
  }

  function peak(x: number, z: number, radius: number, height: number) {
    add(x, z, -2, radius * 1.15, radius * 1.15, height * 0.48, "#6a756f", spire, rand() * 0.8);
    add(x, z, height * 0.4, radius * 0.72, radius * 0.72, height * 0.42, "#7d8882", spire, rand() * 0.8);
    // Snow cap
    add(x, z, height * 0.72, radius * 0.44, radius * 0.44, height * 0.3, "#eef3f5", spire, rand() * 0.8);
  }

  function chalet(x: number, z: number, w: number, d: number, h: number, ward: number, baseY = 0) {
    add(x, z, baseY, w, d, h * 0.45, pick(["#b5ac9d", "#a69e8e"]), box, 0, ward);
    add(x, z, baseY + h * 0.45, w - 0.3, d - 0.3, h * 0.55, pick(stoneWall), box, 0, ward);
    add(x, z, baseY + h, w + 1.4, d + 1.4, 1.0, pick(timberRoof));
    add(x, z, baseY + h + 0.9, w + 1.0, d + 1.0, 5.2, pick(timberRoof), spire);
    for (let y = 3; y < h - 1; y += 4.5) {
      add(x, z + d / 2, baseY + y, w * 0.45, 0.3, 2.0, "#4f4338", detailBox);
    }
  }

  // Deep alpine granite plinth & gorge river bed
  add(390, 360, -32, 600, 500, 20, "#5e635f");
  add(390, 360, -14, 600, 500, 6.5, "#1f5a78");

  // Carved rocky gorge walls and highland banks
  for (let x = 92.5; x < 690; x += 5) {
    const z = gorgeZ(x);
    const hw = gorgeHalfWidth();
    const b = z - hw;
    const d = z + hw;
    add(x, (110 + b) / 2, -13, 5, Math.max(4, b - 110), 13, "#8f9e73");
    add(x, (610 + d) / 2, -13, 5, Math.max(4, 610 - d), 13, "#8f9e73");
    // Stepped rock gorge cliffs
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        add(x, z + side * (hw - 3 + j * 3), -12, 5, 4, 9 + j * 1.4, j === 0 ? "#6a6e6a" : "#80827a");
      }
      if (rand() < 0.32) pine(x, z + side * (hw + 8), 0.72);
    }
    // White-water rapids foam streaks
    if (rand() < 0.75) {
      add(x, z + (rand() - 0.5) * 30, -6.9, rand() * 9 + 2, 0.9, 0.35, "#d8f2fa");
    }
  }

  // Gorge river animated surface
  const waterways = new T.Mesh(
    new T.PlaneGeometry(expanded ? EXP_WIDTH : 600, expanded ? 220 : 128, expanded ? 120 : 100, 10).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({
      color: "#2d7ca3",
      roughness: 0.25,
      metalness: 0.06,
      transparent: true,
      opacity: 0.84,
    }),
  );
  waterways.position.set(EXP_CENTER_X, -7, 389);
  group.add(waterways);

  // Ward lots at exact fixed locations
  const lots: [number, number, number, number, number][] = [
    [106, 275, 122, 151, 4],
    [110, 216, 176, 211, 4],
    [268, 325, 179, 219, 4],
    [106, 215, 229, 318, 1],
    [110, 208, 327, 343, 1],
    [270, 311, 285, 347, 1],
    [358, 472, 180, 249, 0],
    [360, 469, 266, 329, 0],
    [373, 461, 354, 374, 0],
    [502, 556, 279, 334, 5],
    [586, 647, 228, 319, 5],
    [363, 474, 120, 152, 5],
    [576, 655, 127, 205, 5],
    [109, 218, 450, 505, 2],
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
          // Machinery workshops & quarry buildings
          add(x, z, 0, u - 4, v - 5, 13, "#cfc9bd", box, 0, 1);
          add(x, z, 13, u - 2, v - 3, 4, "#59686e", spire);
        } else if (i === 2) {
          // Orchard mandi storage sheds
          add(x, z, 0, u - 3.5, v - 5, 8.5, "#e3d6bc", box, 0, 2);
          add(x, z, 8.5, u - 1.5, v - 3, 4.2, pick(["#8e5237", "#5c7048"]), spire);
        } else {
          const elev = i === 5 ? 2.2 : i === 0 ? 1.0 : 0;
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

  // W2 Open-cut mine terraces + conveyor & Hydroelectric powerhouse
  for (let j = 0; j < 4; j++) {
    add(142, 260, j * 5.2, 46 - j * 7, 36 - j * 6, 5.2, j % 2 === 0 ? "#8a7866" : "#6f6257");
  }
  add(175, 290, 2, 6, 48, 3.2, "#595e61", box, 0.25); // ore conveyor
  // Hydro powerhouse beside gorge bank
  add(186, 344, -2, 28, 18, 16, "#d4d0c5");
  add(186, 344, 14, 30, 20, 4, "#3b5f73", spire);
  for (const dx of [-6, 0, 6]) {
    add(186 + dx, 330, 2, 3.2, 22, 3.2, "#465a66", round, 0, -1, 0.45);
  }
  add(186, 355, -6.5, 24, 9, 2.2, "#bfe8f5"); // turbine tailrace foam

  // W1 Hill bazaar gate
  for (const x of [396, 416, 436]) {
    const h = x === 416 ? 32 : 24;
    add(x, 256, 0, 18, 13, h, "#cfb292");
    add(x, 256, h, 19, 15, 7, "#634131", spire);
  }

  // W4 Polytechnic & University stone courtyard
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

  // Perimeter alpine peaks & dense pine forest belt
  for (const [px, pz, r, h] of [
    [125, 118, 42, 58],
    [320, 115, 36, 48],
    [520, 115, 48, 66],
    [662, 118, 46, 72],
    [672, 290, 38, 52],
    [672, 540, 44, 62],
    [102, 595, 38, 50],
    [455, 602, 34, 44],
  ]) {
    peak(px, pz, r, h);
  }
  for (let x = 105; x < 675; x += 14) {
    pine(x, 602, 0.95);
    if (x > 365) pine(x, 116, 0.92);
  }
  for (let z = 130; z < 590; z += 15) {
    if (Math.abs(z - gorgeZ(675)) > 40) pine(674, z, 0.9);
    if (Math.abs(z - gorgeZ(98)) > 40) pine(100, z, 0.88);
  }

  // Winding decorative mountain switchback roads
  const switchbacks: Pt[][] = [
    [[545, 200], [568, 178], [538, 158], [572, 140], [608, 130]],
    [[118, 470], [148, 452], [118, 434], [156, 426]],
    [[370, 560], [340, 580], [385, 595], [430, 580]],
  ];
  for (const sw of switchbacks) road(sw, 4.2, "#9c988c", "#6c6c67", "#d9d0b4");

  // Core road graph matching fixed coordinates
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

  // Gorge river stone arch bridges on existing routes
  for (const x of [360, 480, 577]) {
    const z = gorgeZ(x);
    for (let j = -1; j <= 1; j++) add(x, z + j * 18, -9, 13, 4, 9, "#7d7a72");
    for (const dx of [-6, 6]) add(x + dx, z, 1, 1.2, 65, 1.8, "#c2b8a3");
  }

  // Mountain railway corridor (aligns with fixed Site B agency polygon)
  for (let z = 113; z < 607; z += 5) add(615, z, 0, 12, 2, 0.9, "#6e5d4d");
  for (const x of [612, 618]) add(x, 360, 0.85, 1, 498, 0.5, "#4e4d4b");
  for (let j = 0; j < 6; j++) {
    add(615, 330 + j * 19, 1.4, 9, 17, 6, "#435c4a");
    add(615, 330 + j * 19, 7.4, 9, 17, 1, "#d9d4c5");
  }

  if (expanded) {
    buildOuterRing({
      style: "mountain",
      waterZ: gorgeZ,
      waterHalfWidth: gorgeHalfWidth,
      rand,
      pick,
      box,
      round,
      tree,
      spire,
      add,
      road,
    });
  }

  const meshes = flushBatches(
    group,
    [box, tree, round, spire, detailBox],
    detailObjects,
  );
  const tintTargets = meshes.filter((m) => m.batch === box);

  return {
    group,
    tintTargets,
    waterMeshes: [
      {
        mesh: waterways,
        baseY: -7,
        amp: 0.78,
        freq: 0.0028,
        bobAmp: 0.25,
        bobFreq: 0.0026,
      },
    ],
    detailObjects,
    animate(tMs) {
      puffs.forEach((p, i) => {
        const cyc = ((tMs * 0.0005 + i * 0.17) % 1);
        p.position.y = 4 + cyc * 18;
        const s = 0.7 + cyc * 0.8;
        p.scale.set(s, s * 0.7, s);
      });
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
