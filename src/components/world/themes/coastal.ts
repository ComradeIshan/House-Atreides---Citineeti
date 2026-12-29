import * as T from "three";
import { centers, paths, river, type Pt } from "../plan";
import { createBuilder } from "./helpers";
import {
  drawDetailedBuilding,
  drawTree,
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

const coastalWall = [
  "#ecf0f2",
  "#dfe7e9",
  "#f4f1ea",
  "#cfe0e6",
  "#e7e0d4",
  "#d5e0db",
];
const coastalRoof = ["#2c6378", "#bd5c3e", "#467d91", "#cc7e54", "#315361"];
const containerColors = ["#c44b38", "#2d6485", "#2c826d", "#d49438", "#4d647a", "#e6c453"];
const leaf = ["#4f7848", "#5f8a52", "#789a5c", "#3f6a45", "#89a363"];

const coastalStyle: BldgStyle = {
  walls: coastalWall,
  roofs: coastalRoof,
  trim: "#e5ecec",
  window: "#3c5866",
  windowSide: "#496573",
  awnings: ["#2e6e85", "#c6633d", "#e3a73b"],
  terrace: "#c6cfd1",
  pitchedProb: 0.45,
  tankProb: 0.55,
};

export function estuaryZ(x: number) {
  return river(x);
}

export function estuaryHalfWidth(x: number) {
  if (x < 210) return 40 + Math.max(0, (210 - x) / 110) * 52;
  if (x > 655) return 44;
  return 35;
}

export function coastlineX(z: number, expanded: boolean): number {
  const base = expanded ? 114 : 168;
  const wave = 14 * Math.sin((z - 180) / 105) + 7 * Math.cos(z / 58);
  if (z > 130 && z < 340) return Math.min(base + wave, 110);
  if (z > 450 && z < 590) return Math.min(base + wave, 114);
  return base + wave;
}

export const coastalMeta: ThemeMeta = {
  id: "coastal",
  name: "Coastal",
  subtitle: "Open Sea (~30%) · Dense Shipping Port",
  waterBody: "Open Sea & Estuary",
  wardNames: [
    "Harbour Market",
    "Port & Shipyard",
    "Fishing Harbour",
    "Maritime Univ",
    "Creek Homes",
    "Coastal Town",
  ],
  palette: {
    land: "#d6d3be",
    water: "#25708f",
    waterStroke: "#5ea7c7",
    road: "#878f91",
    flood: "#2f86b8",
    bgRadial: "#e8f4f9",
    bgDot: "#b6ced9",
    accent: "#164e66",
    sunColor: 0xfff3e4,
    sunIntensity: 2.55,
    hemiSky: 0xe6f5fc,
    hemiGround: 0x869da8,
    hemiIntensity: 1.9,
    rainColor: "#488ab8",
    bridgeDeck: "#586870",
    bridgeRail: "#f2e8d4",
    bridgePier: "#939c9c",
  },
  minimapWaterPath:
    "M90 60 L195 60 Q220 220 198 355 Q330 415 510 385 L710 385 L710 422 Q510 418 198 442 Q220 535 190 630 L90 630 Z",
  minimapWaterWidth: 0,
  minimapExtras: [
    {
      d: "M90 60 L175 60 Q192 220 180 348 Q330 402 520 374 L710 374 L710 412 Q520 404 182 436 Q195 520 172 630 L90 630 Z",
      fill: "#5ea7c7",
      stroke: "#367f9e",
      strokeWidth: 4,
    },
    { d: "M150 318 L205 338", stroke: "#757c7d", strokeWidth: 8 },
    { d: "M152 468 L205 446", stroke: "#757c7d", strokeWidth: 8 },
    { d: "M668 354 L668 424", stroke: "#596263", strokeWidth: 11 },
    { d: "M152 318 L152 318.1", stroke: "#c84637", strokeWidth: 16 },
    { d: "M118 230 L132 230", stroke: "#9e382e", strokeWidth: 10 },
    { d: "M125 415 L145 415", stroke: "#284d63", strokeWidth: 10 },
    { d: "M116 530 L134 530", stroke: "#d49438", strokeWidth: 9 },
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
    City: [365, 360],
    W1: [414, 325],
    W2: centers[1],
    W3: centers[2],
    W4: centers[3],
    W5: centers[4],
    W6: centers[5],
    "Site A": [250, 390],
    "Site B": [610, 410],
  },
  waterZ: estuaryZ,
  waterHalfWidth: estuaryHalfWidth,
};

interface MovingVessel {
  group: T.Group;
  curve: T.CatmullRomCurve3;
  speed: number;
  offset: number;
}

function buildCoastal(_hero: boolean, expanded: boolean): ThemeBuildResult {
  const group = new T.Group();
  const ctx = createBuilder(41);
  const { rand, pick, box, round, tree, spire, detailBox, add, road, flushBatches } = ctx;
  const detailObjects: T.Object3D[] = [];

  const minX = expanded ? EXP_MIN_X : 90;
  const maxX = expanded ? EXP_MAX_X : 690;
  const minZ = expanded ? EXP_MIN_Z : 110;
  const maxZ = expanded ? EXP_MAX_Z : 610;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const centerX = expanded ? EXP_CENTER_X : 390;
  const centerZ = expanded ? EXP_CENTER_Z : 360;

  function gantryCrane(x: number, z: number, dir = 1) {
    for (const dx of [-4.5, 4.5]) {
      add(x + dx, z - 6.5, 0, 2.1, 2.1, 31, "#d9642e");
      add(x + dx, z + 6.5, 0, 2.1, 2.1, 31, "#d9642e");
    }
    add(x, z, 19, 13, 17, 2.2, "#e88838");
    add(x, z + dir * 18, 28, 2.8, 44, 2.8, "#f0993e");
    add(x, z - dir * 5, 31, 8.5, 8.5, 5, "#eef3f4");
  }

  // Full ocean plinth & animated water plane (~31% open sea on west!)
  add(centerX, centerZ, -29, width, depth, 16, "#5a686e");
  add(centerX, centerZ, -13.5, width, depth, 6.5, "#19536b");

  const waterways = new T.Mesh(
    new T.PlaneGeometry(width, depth, 72, 48).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({
      color: "#25708f",
      roughness: 0.24,
      metalness: 0.1,
      transparent: true,
      opacity: 0.85,
    }),
  );
  waterways.position.set(centerX, -6, centerZ);
  group.add(waterways);

  // Carve landmass east of undulating coastline
  const stepZ = expanded ? 12 : 8;
  for (let z = minZ + stepZ / 2; z < maxZ; z += stepZ) {
    const cx = coastlineX(z, expanded);
    const chCenter = estuaryZ(Math.max(cx, 250));
    const hw = z > 320 && z < 470 ? estuaryHalfWidth(250) : 0;
    if (hw > 0 && Math.abs(z - chCenter) < hw + 10) continue;
    const landW = maxX - cx;
    add(cx + landW / 2, z, -11, landW, stepZ + 0.4, 11, "#d5d3ba");
    add(cx + 3, z, -7, 8, stepZ + 0.4, 7.6, "#889191");
    if (rand() < 0.35) add(cx - 2, z, -5.8, 5, 5, 2.4, "#727875", tree);
    if (rand() < 0.68) add(cx - 8 - rand() * 8, z, -5.75, 2.6, rand() * 11 + 4, 0.25, "#cdecf7");
  }

  // Exact estuary north/south banks
  const bankStep = expanded ? 10 : 6;
  for (let x = Math.max(minX, expanded ? 110 : 165); x < maxX; x += bankStep) {
    const cz = estuaryZ(x);
    const hw = estuaryHalfWidth(x);
    const nEdge = cz - hw;
    const sEdge = cz + hw;
    if (nEdge > 315) {
      add(x, (310 + nEdge) / 2, -11, bankStep + 0.3, Math.max(2, nEdge - 310), 11, "#d5d3ba");
      add(x, nEdge - 2, -7, bankStep + 0.3, 6, 7.7, "#858f91");
    }
    if (sEdge < 475) {
      add(x, (480 + sEdge) / 2, -11, bankStep + 0.3, Math.max(2, 480 - sEdge), 11, "#d5d3ba");
      add(x, sEdge + 2, -7, bankStep + 0.3, 6, 7.7, "#858f91");
    }
  }

  // Sweeping rocky breakwaters sheltering the harbour mouth
  const bwNorth: Pt[] = expanded
    ? [[120, 322], [40, 310], [-30, 332]]
    : [[172, 328], [130, 322], [112, 334]];
  const bwSouth: Pt[] = expanded
    ? [[120, 456], [42, 466], [-28, 444]]
    : [[172, 456], [132, 464], [114, 452]];
  for (const bw of [bwNorth, bwSouth]) {
    for (let i = 1; i < bw.length; i++) {
      const a = bw[i - 1];
      const b = bw[i];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ang = Math.atan2(b[0] - a[0], b[1] - a[1]);
      add((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -6, 14, len + 8, 9.5, "#788080", box, ang);
      for (let t = 0; t <= 1; t += 0.16) {
        add(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, -5.5, 11, 10, 6.2, "#909996", tree, rand());
      }
    }
  }

  // Ocean shipping buoys + offshore islands
  for (const [bx, bz, col] of [
    [expanded ? -90 : 108, 378, "#d94b3b"],
    [expanded ? -110 : 108, 420, "#2da866"],
    [expanded ? -45 : 138, 175, "#e8a838"],
    [expanded ? -70 : 135, 595, "#e8a838"],
    [expanded ? 15 : 155, 255, "#d94b3b"],
  ] as [number, number, string][]) {
    add(bx, bz, -5.8, 5, 5, 3.8, col, round);
    add(bx, bz, -2, 1.4, 1.4, 6.5, "#f5f4ee", round);
    add(bx, bz, 4.5, 2.6, 2.6, 2, "#fff0a6", round);
  }
  if (expanded) {
    // North & south offshore headland islands with tiny watch towers & trees
    for (const [ix, iz, r] of [[-128, 120, 42], [-115, 695, 48]]) {
      add(ix, iz, -7, r * 1.9, r * 1.35, 11, "#79837a", tree);
      add(ix, iz, 3, r * 1.3, r * 0.92, 5, "#678c56", tree);
      drawTree(ctx, ix - 14, iz - 6, leaf, "#755a44", 1.0, 5);
      drawTree(ctx, ix + 12, iz + 6, leaf, "#755a44", 0.9, 5);
      add(ix + 2, iz - 2, 5, 10, 10, 11, "#f2efe8", round);
      add(ix + 2, iz - 2, 16, 12, 12, 5, "#c84637", spire);
    }
  }

  // 6 Animated Cargo Ships, Container Barges & Trawlers!
  const movingVessels: MovingVessel[] = [];
  function createVessel(len: number, w: number, hullCol: string, cargo: boolean, pts: Pt[], speed: number, offset: number) {
    const vg = new T.Group();
    const hull = new T.Mesh(new T.BoxGeometry(w, 4.8, len), new T.MeshStandardMaterial({ color: hullCol, roughness: 0.55 }));
    hull.position.set(0, 2.2, 0);
    hull.castShadow = true;
    vg.add(hull);
    const bow = new T.Mesh(
      new T.ConeGeometry(w * 0.52, len * 0.24, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2),
      new T.MeshStandardMaterial({ color: hullCol, roughness: 0.55 }),
    );
    bow.position.set(0, 2.4, len * 0.58);
    vg.add(bow);
    const cabin = new T.Mesh(new T.BoxGeometry(w * 0.78, 8.2, len * 0.22), new T.MeshStandardMaterial({ color: "#f2f6f7", roughness: 0.4 }));
    cabin.position.set(0, 8.2, -len * 0.28);
    vg.add(cabin);
    const win = new T.Mesh(new T.BoxGeometry(w * 0.72, 2.1, len * 0.08), new T.MeshStandardMaterial({ color: "#2b4757" }));
    win.position.set(0, 10.6, -len * 0.2);
    vg.add(win);
    if (cargo) {
      for (let c = 0; c < 3; c++) {
        const cont = new T.Mesh(
          new T.BoxGeometry(w * 0.78, 4.2, len * 0.17),
          new T.MeshStandardMaterial({ color: containerColors[(c + Math.floor(offset * 10)) % containerColors.length] }),
        );
        cont.position.set(0, 6.7, len * (-0.02 + c * 0.19));
        vg.add(cont);
      }
    }
    const wake = new T.Mesh(
      new T.PlaneGeometry(w * 0.95, len * 0.68).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: "#d6f2fa", transparent: true, opacity: 0.44 }),
    );
    wake.position.set(0, 0.35, -len * 0.8);
    vg.add(wake);
    vg.position.y = -5.9;
    group.add(vg);
    const curve = new T.CatmullRomCurve3(pts.map(([px, pz]) => new T.Vector3(px, -5.9, pz)), false, "catmullrom", 0.35);
    movingVessels.push({ group: vg, curve, speed, offset });
  }

  createVessel(58, 14, "#8e3026", true, expanded ? [[-165, 820], [-115, 580], [-85, 360], [-75, 110], [-100, -110]] : [[102, 595], [108, 420], [104, 240], [108, 125]], 0.044, 0.1);
  createVessel(48, 12, "#26526b", true, expanded ? [[-45, -100], [-30, 140], [-42, 390], [-52, 620], [-65, 830]] : [[126, 120], [128, 290], [122, 460], [125, 598]], 0.05, 0.45);
  createVessel(44, 11, "#336e5d", true, expanded ? [[-185, 420], [-95, 405], [15, 398], [135, 385], [220, 380], [135, 395], [-10, 412], [-185, 430]] : [[108, 404], [155, 392], [220, 382], [155, 398], [108, 412]], 0.036, 0.22);
  createVessel(24, 7.5, "#d49438", false, expanded ? [[-155, 620], [-65, 560], [45, 520], [92, 495], [20, 560], [-85, 645], [-155, 620]] : [[108, 550], [132, 515], [155, 478], [135, 528], [108, 560]], 0.068, 0.7);
  createVessel(22, 7, "#e6edf0", false, expanded ? [[-165, 210], [-75, 240], [35, 265], [75, 285], [0, 225], [-105, 190], [-165, 210]] : [[108, 220], [135, 255], [155, 290], [132, 240], [108, 220]], 0.062, 0.35);
  if (expanded) {
    createVessel(34, 9.5, "#4d647a", true, [[10, -100], [35, 50], [55, 210], [18, 275], [-15, 140], [10, -100]], 0.048, 0.58);
  }

  // Port piers & gantry cranes transferring containers straight to land!
  for (const pz of [245, 295, 500, 565]) {
    if (!expanded && pz > 400) continue;
    add(expanded ? 92 : 148, pz, -2, expanded ? 50 : 34, 16, 2.5, "#9ea4a4");
    gantryCrane(expanded ? 86 : 146, pz, 0);
  }
  gantryCrane(175, 344, 1);
  gantryCrane(215, 340, 1);

  // Dense shipping container yards at W2 quay
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const stackH = 1 + Math.floor(rand() * 3);
      for (let s = 0; s < stackH; s++) {
        add(132 + col * 18, 236 + row * 19, s * 4.2, 14, 7, 4, pick(containerColors), box, 0, 1);
      }
    }
  }
  for (const jx of [142, 178, 214]) {
    add(jx, estuaryZ(jx) + estuaryHalfWidth(jx) - 10, -2, 6, 30, 2.2, "#8f7153");
  }

  // CORE 6-WARD HIGH-CRAFT LOTS
  const coreLots: Array<[number, number, number, number, number, "bazaar" | "residential" | "campus" | "warehouse"]> = [
    [130, 275, 122, 150, 4, "residential"],
    [130, 216, 176, 210, 4, "residential"],
    [268, 325, 179, 219, 4, "residential"],
    [186, 224, 229, 315, 1, "warehouse"],
    [270, 311, 285, 344, 1, "warehouse"],
    [358, 472, 180, 249, 0, "bazaar"],
    [360, 469, 266, 329, 0, "bazaar"],
    [373, 461, 354, 370, 0, "bazaar"],
    [502, 556, 279, 334, 5, "residential"],
    [586, 647, 228, 319, 5, "residential"],
    [363, 474, 120, 152, 5, "residential"],
    [576, 655, 127, 205, 5, "residential"],
    [130, 218, 456, 505, 2, "warehouse"],
    [132, 221, 535, 586, 2, "warehouse"],
    [260, 339, 537, 590, 2, "warehouse"],
    [382, 460, 543, 592, 3, "campus"],
    [506, 558, 478, 578, 3, "campus"],
    [590, 657, 474, 585, 5, "residential"],
  ];

  for (const [x1, x2, z1, z2, ward, kind] of coreLots) {
    fillDistrictLot(ctx, x1, x2, z1, z2, ward, ward === 1 ? "#aeb5b4" : ward === 3 ? "#93b08b" : "#c7cbd0", kind, coastalStyle, leaf, {
      step: ward === 1 ? 26 : ward === 3 ? 27 : ward === 2 ? 22 : ward === 0 ? 14 : 17,
      minH: ward === 1 ? 13 : ward === 2 ? 9 : ward === 5 ? 15 : ward === 4 ? 7 : 11,
      levels: ward === 4 ? 2 : 4,
      warehouseWall: "#dce3e6",
      warehouseRoof: ward === 1 ? "#3b667a" : "#c46c47",
    });
  }

  // EXPANDED DENSE COASTAL TOWN — EVERY INCH OF LAND (east/north/south of sea!) FILLED WITH CRAFT!
  if (expanded) {
    const outerLots: Array<[number, number, number, number, "bazaar" | "residential" | "campus" | "warehouse" | "park"]> = [
      // North waterfront & inland town
      [130, 232, -112, 88, "warehouse"],
      [248, 332, -112, 88, "residential"],
      [352, 468, -112, -8, "bazaar"],
      [352, 468, 12, 92, "bazaar"],
      [486, 560, -112, 88, "residential"],
      [636, 766, -112, 88, "residential"],
      [786, 962, -112, -8, "residential"],
      [786, 962, 12, 92, "park"],
      // South port logistics, campus & coastal town
      [130, 232, 624, 728, "warehouse"],
      [130, 232, 748, 835, "park"],
      [252, 354, 624, 728, "campus"],
      [252, 354, 748, 835, "residential"],
      [372, 464, 624, 728, "park"],
      [372, 464, 748, 835, "campus"],
      [496, 598, 624, 728, "residential"],
      [496, 598, 748, 835, "residential"],
      [636, 774, 624, 728, "residential"],
      [636, 774, 748, 835, "residential"],
      [794, 962, 624, 728, "residential"],
      [794, 962, 748, 835, "residential"],
      // East dense coastal township & bazaar avenues
      [682, 818, 120, 224, "residential"],
      [838, 962, 120, 224, "residential"],
      [682, 818, 244, 336, "bazaar"],
      [838, 962, 244, 336, "residential"],
      [682, 818, 460, 502, "park"],
      [838, 962, 460, 502, "residential"],
      [682, 818, 538, 606, "residential"],
      [838, 962, 538, 606, "residential"],
    ];

    for (const [x1, x2, z1, z2, kind] of outerLots) {
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const mappedWard =
        cz < 110 && cx < 420
          ? 4
          : cx > 720
            ? 5
            : cz > 580 && cx > 420
              ? 3
              : cz > 450 && cx < 420
                ? 2
                : cx < 340
                  ? 1
                  : 0;
      fillDistrictLot(ctx, x1, x2, z1, z2, mappedWard, kind === "park" ? "#93b08b" : kind === "warehouse" ? "#b3babb" : "#c7cbd0", kind, coastalStyle, leaf, {
        step: kind === "warehouse" ? 32 : kind === "bazaar" ? 16 : 21,
        minH: kind === "warehouse" ? 12 : kind === "residential" ? 14 : 11,
        levels: kind === "residential" ? 4 : 3,
        warehouseWall: "#dce3e6",
        warehouseRoof: "#3b667a",
      });
    }

    // Coastal arterial roads
    const outerRoads: Pt[][] = [
      [[118, 102], [976, 102]],
      [[666, 234], [976, 234]],
      [[666, 520], [976, 520]],
      [[118, 614], [976, 614]],
      [[118, 738], [976, 738]],
      [[240, -126], [240, 118]],
      [[240, 595], [240, 846]],
      [[340, -126], [340, 120]],
      [[480, -126], [480, 170]],
      [[480, 595], [480, 846]],
      [[577, -126], [577, 136]],
      [[666, -126], [666, 846]],
      [[828, -126], [828, 345]],
      [[828, 445], [828, 846]],
    ];
    for (const ps of outerRoads) road(ps, 9, "#e3e4df", "#6c7578", "#f1ead0");

    // East reservoir crossing bridge
    const ez = estuaryZ(828);
    for (let j = -1; j <= 1; j++) add(828, ez + j * 24, -8, 13, 4, 8, "#8e9694");
    for (const dx of [-6, 6]) add(828 + dx, ez, 1, 1, 96, 1.45, "#e2dfd5");

    // Perimeter tree avenues along land borders
    plantAvenue(ctx, [120, -126], [976, -126], 24, leaf);
    plantAvenue(ctx, [120, 846], [976, 846], 24, leaf);
    plantAvenue(ctx, [976, -126], [976, 330], 24, leaf);
    plantAvenue(ctx, [976, 450], [976, 846], 24, leaf);
  }

  // W4 Maritime University dome
  add(426, 486, 0, 82, 57, 0.5, "#87ab8d");
  for (const x of [394, 458]) drawDetailedBuilding(ctx, x, 485, 14, 50, 14, 3, coastalStyle);
  drawDetailedBuilding(ctx, 426, 466, 51, 16, 17, 3, coastalStyle);
  add(426, 466, 18, 16, 16, 9, "#eef4f5", round);
  add(426, 466, 27, 15, 15, 6, "#2c5f78", spire);

  // W1 Harbour Market arch
  for (const x of [396, 416, 436]) {
    const h = x === 416 ? 34 : 25;
    add(x, 256, 0, 18, 13, h, "#e5ecec");
    add(x, 256, h, 16, 15, 8, "#2d6075", spire);
    add(x, 256, h + 7, 1, 1, 5, "#d8a84a");
  }

  // W5 breakwaters
  add(156, 198, -2, 70, 8, 6.5, "#7f8786");
  add(258, 196, -2, 86, 8, 6.5, "#7f8786");

  // Upstream Concrete Gravity Dam + Spillway
  const damZ = estuaryZ(668);
  add(668, damZ, -10, 16, 92, 34, "#b8bebd");
  add(668, damZ, 23, 20, 92, 3.5, "#d9dede");
  for (const dz of [-24, -8, 8, 24]) {
    add(660, damZ + dz, -5, 4, 10, 26, "#468eae");
    add(655, damZ + dz, -5.8, 11, 10, 1.5, "#cdebf7");
  }

  // Rotating Coastal Lighthouse on breakwater headland
  const lhX = expanded ? -26 : 114;
  const lhZ = expanded ? 330 : 332;
  add(lhX, lhZ, -5, 28, 28, 10, "#7b8382", round);
  add(lhX, lhZ, 5, 13, 13, 13, "#f5f4ee", round);
  add(lhX, lhZ, 18, 11, 11, 13, "#c84637", round);
  add(lhX, lhZ, 31, 9.5, 9.5, 12, "#f5f4ee", round);
  add(lhX, lhZ, 43, 11, 11, 2.5, "#263640", round);
  add(lhX, lhZ, 45.5, 8, 8, 6, "#f7e083", round);
  add(lhX, lhZ, 51.5, 10, 10, 5, "#c84637", spire);

  const beamGroup = new T.Group();
  beamGroup.position.set(lhX, 48.5, lhZ);
  const beamGeo = new T.ConeGeometry(18, 135, 12, 1, true);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, 67);
  beamGroup.add(new T.Mesh(beamGeo, new T.MeshBasicMaterial({ color: "#fff0a6", transparent: true, opacity: 0.24, side: T.DoubleSide, depthWrite: false })));
  group.add(beamGroup);

  // Core roads (exact graph!)
  for (const ps of [
    [[118, 260], [230, 260]],
    [[118, 520], [240, 520]],
    [[480, 520], [666, 520]],
    [[120, 165], [250, 165]],
    [[480, 170], [480, 342]],
    [[120, 220], [315, 220]],
    [[349, 256], [390, 256]],
    [[445, 256], [559, 256]],
    [[577, 136], [577, 260]],
  ] as Pt[][]) {
    road(ps, 6, "#e3e4df", "#6c7578", "#f1ead0");
  }
  const routes = Object.entries(paths).slice(0, -1);
  for (const [, ps] of routes) road(ps, 11, "#e3e4df", "#6c7578", "#f1ead0");

  for (const x of [360, 480, 577]) {
    const z = estuaryZ(x);
    for (let j = -1; j <= 1; j++) add(x, z + j * 21, -8, 13, 4, 8, "#8e9694");
    for (const dx of [-6, 6]) add(x + dx, z, 1, 1, 76, 1.45, "#e2dfd5");
  }

  // Full railway line + animated freight train!
  const railStart = expanded ? EXP_MIN_Z + 5 : 113;
  const railEnd = expanded ? EXP_MAX_Z - 5 : 607;
  for (let z = railStart; z < railEnd; z += 5) add(615, z, 0, 12, 2, 0.9, "#736b64");
  for (const x of [612, 618]) add(x, centerZ, 0.85, 1, railEnd - railStart, 0.5, "#4d5254");
  const trainGroup = new T.Group();
  for (let j = 0; j < 7; j++) {
    const car = new T.Mesh(
      new T.BoxGeometry(8.8, 6.0, 16.5),
      new T.MeshStandardMaterial({ color: j === 0 ? "#c44b38" : containerColors[j % containerColors.length] }),
    );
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
    waterMeshes: [{ mesh: waterways, baseY: -6, amp: 0.9, freq: 0.0022, bobAmp: 0.45, bobFreq: 0.0024 }],
    detailObjects,
    animate(tMs) {
      const ts = tMs * 0.001;
      beamGroup.rotation.y = (tMs * 0.00085) % (Math.PI * 2);
      const span = railEnd - railStart + 160;
      trainGroup.position.z = railStart - 130 + ((ts * 54) % span);
      for (const v of movingVessels) {
        const u = ((ts * v.speed + v.offset) % 1 + 1) % 1;
        const pos = v.curve.getPointAt(u);
        const dir = v.curve.getTangentAt(u);
        v.group.position.set(pos.x, pos.y + Math.sin(ts * 3 + v.offset * 10) * 0.35, pos.z);
        v.group.rotation.y = Math.atan2(dir.x, dir.z);
      }
    },
    rainBounds: [100, 680, 112, 604],
    floodBox: [250, 166, 257, 90, 2],
  };
}

export const coastalTheme: ThemeConfig = {
  meta: coastalMeta,
  bounds: [-210, 990, -140, 860],
  shadowExtent: Math.max(EXP_WIDTH, EXP_DEPTH) * 0.62,
  build: buildCoastal,
};
