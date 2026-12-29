import * as T from "three";
import { centers, paths, river, type Pt } from "../plan";
import { createBuilder } from "./helpers";
import {
  drawDetailedBuilding,
  drawPalm,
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

const beachWall = ["#fffcf5", "#f8eee0", "#e6f3f2", "#faebd9", "#f2f5eb"];
const beachRoof = ["#2ba3a8", "#ea7a57", "#3f87a8", "#f0b443", "#d4654a"];
const palmLeaf = ["#4d8a47", "#5ea352", "#75b359", "#3d7a40"];
const umbrellaColors = ["#eb6546", "#31a0ad", "#f2be38", "#e87898", "#3578a8"];

const beachStyle: BldgStyle = {
  walls: beachWall,
  roofs: beachRoof,
  trim: "#fffaf0",
  window: "#3d727e",
  windowSide: "#4d828d",
  awnings: ["#ea7a57", "#2ba3a8", "#f0b443"],
  terrace: "#dde7e8",
  pitchedProb: 0.52,
  tankProb: 0.3,
};

export function channelZ(x: number) {
  return river(x);
}

export function channelHalfWidth(x: number) {
  if (x < 210) return 40 + Math.max(0, (210 - x) / 6.5);
  if (x < 420) return 36 + 8 * Math.sin((x - 210) / 70);
  return 31;
}

/** Ocean sweeps cleanly along the West/SW corner (~22%) so most of the map is lush vibrant coastal town! */
function beachShoreEdge(z: number, expanded: boolean): number {
  if (!expanded) return 114 + 16 * Math.sin(z / 95);
  const swFlare = z > 540 ? (z - 540) * 0.48 : 0;
  const wave = 22 * Math.sin((z - 120) / 145) + 10 * Math.cos(z / 68);
  return Math.min(200, -58 + swFlare + wave);
}

export const beachMeta: ThemeMeta = {
  id: "beach",
  name: "Beach",
  subtitle: "Corner Ocean · Dense Coastal Resort Town",
  waterBody: "Lagoon & Ocean",
  wardNames: [
    "Beach Market",
    "Solar & Food",
    "Fish Market",
    "Tourism Coll.",
    "Shore Homes",
    "Resorts",
  ],
  palette: {
    land: "#e7d8b5",
    water: "#33adc2",
    waterStroke: "#7edbe6",
    road: "#a39c8c",
    flood: "#2ca3c4",
    bgRadial: "#f2fbfc",
    bgDot: "#c5dfe2",
    accent: "#166973",
    sunColor: 0xfff5e0,
    sunIntensity: 2.6,
    hemiSky: 0xfffdf2,
    hemiGround: 0xd9c7a3,
    hemiIntensity: 1.95,
    rainColor: "#4da3c9",
    bridgeDeck: "#9aa09a",
    bridgeRail: "#fff8eb",
    bridgePier: "#d6c5a3",
  },
  minimapWaterPath: "M90 60 L150 60 Q145 250 185 375 L710 385 L710 416 L185 435 Q205 550 315 630 L90 630 Z",
  minimapWaterWidth: 0,
  minimapExtras: [
    {
      d: "M90 60 L150 60 Q145 250 185 370 Q340 412 520 382 L710 384 L710 418 Q520 408 188 438 Q205 545 310 630 L90 630 Z",
      fill: "#6ed2e0",
      stroke: "#36a6b8",
      strokeWidth: 4,
    },
    { d: "M150 60 Q145 250 185 370 M188 438 Q205 545 310 630", stroke: "#f5dfb0", strokeWidth: 26, opacity: 0.92 },
    { d: "M172 60 Q168 245 208 355 M215 448 Q232 545 340 630", stroke: "#72ab68", strokeWidth: 10, opacity: 0.72 },
    { d: "M162 490 L162 490.2", stroke: "#d44435", strokeWidth: 15 },
    { d: "M312 345 L312 345.2", stroke: "#d44435", strokeWidth: 15 },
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
  waterZ: channelZ,
  waterHalfWidth: channelHalfWidth,
};

function buildBeach(_hero: boolean, expanded: boolean): ThemeBuildResult {
  const group = new T.Group();
  const ctx = createBuilder(59);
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

  function umbrella(x: number, z: number, baseY = 0.2) {
    add(x, z, baseY, 0.45, 0.45, 4.4, "#d6ccb8", round);
    add(x, z, baseY + 4.1, 6.2, 6.2, 2.0, pick(umbrellaColors), spire);
    add(x + 3.2, z + 1.2, baseY, 2.8, 4.6, 0.3, pick(umbrellaColors), box, rand() * 0.4);
  }

  function lifeguardTower(x: number, z: number) {
    for (const dx of [-2.4, 2.4]) for (const dz of [-2.4, 2.4]) add(x + dx, z + dz, 0, 0.9, 0.9, 9.0, "#f7f4eb");
    add(x, z, 8.5, 7.6, 7.6, 1.0, "#f5efe0");
    add(x, z, 9.5, 6.0, 6.0, 5.5, "#d64838");
    add(x, z, 11.7, 6.4, 6.4, 2.2, "#fffcf5");
    add(x, z, 15.0, 7.8, 7.8, 3.0, "#d64838", spire);
  }

  // Deep turquoise plinth & animated sea/lagoon
  add(centerX, centerZ, -26, width, depth, 14, "#1e6e85");
  add(centerX, centerZ, -12.5, width, depth, 5.5, "#2b9eb3");
  const waterways = new T.Mesh(
    new T.PlaneGeometry(width, depth, 72, 48).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ color: "#33adc2", roughness: 0.2, metalness: 0.06, transparent: true, opacity: 0.82 }),
  );
  waterways.position.set(centerX, -6, centerZ);
  group.add(waterways);

  // Layered beach coast: Ocean -> Narrow golden sand w/ umbrellas -> Palms & green dunes -> Rich coastal town land!
  const stepZ = expanded ? 12 : 8;
  for (let z = minZ + stepZ / 2; z < maxZ; z += stepZ) {
    const shoreX = beachShoreEdge(z, expanded);
    const cz = channelZ(Math.max(shoreX, 250));
    const hw = z > 300 && z < 480 ? channelHalfWidth(250) : 0;
    if (hw > 0 && Math.abs(z - cz) < hw + 6) continue;

    add(shoreX - 28, z, -7.2, 58, stepZ + 0.5, 1.0, "#75d9e0");
    if (rand() < 0.78) add(shoreX - 4 - rand() * 8, z, -5.75, 2.8, rand() * 12 + 5, 0.28, "#f0fcfd");

    const sandWidth = expanded ? 62 : 28;
    add(shoreX + sandWidth / 2, z, -6.5, sandWidth, stepZ + 0.5, 6.2, "#f4e2b8");
    if (rand() < 0.52 && z > minZ + 25 && z < maxZ - 25) {
      umbrella(shoreX + 16 + rand() * (sandWidth - 26), z, -0.3);
    }

    const palmStart = shoreX + sandWidth;
    const palmWidth = expanded ? 48 : 20;
    add(palmStart + palmWidth / 2, z, -11, palmWidth, stepZ + 0.5, 11.3, "#bfd496");
    if (rand() < 0.78) drawPalm(ctx, palmStart + 10 + rand() * (palmWidth - 18), z, palmLeaf, 0.9 + rand() * 0.3, 0.3);

    // Rich warm coastal-town terrace inland (lush green-cream town base instead of flat yellow sand!)
    const landStart = palmStart + palmWidth;
    if (landStart < maxX) {
      add(landStart + (maxX - landStart) / 2, z, -11, maxX - landStart, stepZ + 0.5, 11.0, "#e1dac2");
    }
  }

  // Exact lagoon sandy banks & north boardwalk promenade
  const stepX = expanded ? 12 : 6;
  for (let x = expanded ? 70 : 120; x < maxX; x += stepX) {
    const cz = channelZ(x);
    const hw = channelHalfWidth(x);
    const nEdge = cz - hw;
    const sEdge = cz + hw;
    if (nEdge > 295) {
      add(x, (295 + nEdge) / 2, -11, stepX + 0.4, Math.max(2, nEdge - 295), 11, "#e1dac2");
      add(x, nEdge - 7, -6.5, stepX + 0.4, 16, 6.2, "#f5e4bc");
      add(x, nEdge - 14, 0.1, stepX + 0.4, 7.5, 0.85, "#d4b07e");
      if (Math.floor(x) % 36 === 0) {
        add(x, nEdge - 17, 0.95, 0.9, 0.9, 6, "#f7f3e8");
        add(x, nEdge - 17, 6.95, 1.8, 1.8, 1.3, "#ffe596", round);
      }
      if (rand() < 0.32 && Math.abs(x - 250) > 22 && Math.abs(x - 360) > 20 && Math.abs(x - 480) > 20 && Math.abs(x - 577) > 20) {
        drawPalm(ctx, x, nEdge - 22, palmLeaf, 0.82);
      }
    }
    if (sEdge < 495) {
      add(x, (495 + sEdge) / 2, -11, stepX + 0.4, Math.max(2, 495 - sEdge), 11, "#e1dac2");
      add(x, sEdge + 7, -6.5, stepX + 0.4, 16, 6.2, "#f5e4bc");
      if (rand() < 0.38) umbrella(x, sEdge + 7, -0.3);
      if (rand() < 0.28) drawPalm(ctx, x, sEdge + 20, palmLeaf, 0.85);
    }
  }

  // Timber Sunset Pier + gazebo stretching straight into the SW ocean!
  const pierZ = 600;
  const pierStart = expanded ? 36 : 95;
  add(pierStart - 45, pierZ, -1.5, 118, 12, 2.2, "#bf9b6b");
  for (let px = pierStart - 95; px <= pierStart + 10; px += 18) {
    add(px, pierZ - 5, -7, 1.8, 1.8, 7, "#826442");
    add(px, pierZ + 5, -7, 1.8, 1.8, 7, "#826442");
  }
  add(pierStart - 98, pierZ, 0.7, 18, 18, 1.0, "#f5eedc");
  add(pierStart - 98, pierZ, 8.2, 20, 20, 4.5, "#ea7a57", spire);

  // Lifeguard towers
  lifeguardTower(expanded ? 12 : 128, 210);
  lifeguardTower(expanded ? 58 : 132, 560);
  lifeguardTower(312, channelZ(312) - channelHalfWidth(312) - 18);
  lifeguardTower(438, channelZ(438) + channelHalfWidth(438) + 18);

  // Animated sailboats gliding across the turquoise ocean corner & bay!
  const boats: Array<{ group: T.Group; cx: number; cz: number; rx: number; rz: number; speed: number; phase: number }> = [];
  const boatConfigs = expanded
    ? [[-128, 260, 42, 65, 0.25, 0], [-115, 510, 48, 48, 0.22, 1.7], [-35, 705, 58, 38, 0.2, 3.1], [68, 760, 48, 32, 0.28, 4.4], [165, 398, 34, 10, 0.35, 0.9]]
    : [[102, 390, 10, 26, 0.3, 0], [106, 480, 10, 22, 0.26, 2]];
  for (const [cx, cz, rx, rz, speed, phase] of boatConfigs) {
    const bg = new T.Group();
    const hull = new T.Mesh(new T.BoxGeometry(5.5, 2.5, 14), new T.MeshStandardMaterial({ color: "#fffdf8", roughness: 0.4 }));
    hull.position.y = 0.8;
    bg.add(hull);
    const mast = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 15, 6), new T.MeshStandardMaterial({ color: "#d6ccb8" }));
    mast.position.y = 8.5;
    bg.add(mast);
    const sail = new T.Mesh(new T.ConeGeometry(4.5, 12, 3).scale(0.18, 1, 1), new T.MeshStandardMaterial({ color: pick(["#fffaf0", "#ffd166", "#ff8c6b"]), side: T.DoubleSide }));
    sail.position.set(0, 9.2, -1.8);
    bg.add(sail);
    bg.position.set(cx, -5.8, cz);
    group.add(bg);
    boats.push({ group: bg, cx, cz, rx, rz, speed, phase });
  }

  // CORE 6-WARD LOTS (dense high-craft tropical architecture!)
  const coreLots: Array<[number, number, number, number, number, "bazaar" | "residential" | "campus" | "warehouse" | "resort"]> = [
    [135, 275, 122, 151, 4, "residential"],
    [138, 216, 176, 211, 4, "residential"],
    [268, 325, 179, 219, 4, "residential"],
    [136, 215, 229, 318, 1, "warehouse"],
    [270, 311, 285, 342, 1, "warehouse"],
    [358, 472, 180, 249, 0, "bazaar"],
    [360, 469, 266, 329, 0, "bazaar"],
    [373, 461, 354, 370, 0, "bazaar"],
    [502, 556, 279, 334, 5, "resort"],
    [586, 647, 228, 319, 5, "resort"],
    [363, 474, 120, 152, 5, "residential"],
    [576, 655, 127, 205, 5, "resort"],
    [155, 218, 456, 505, 2, "warehouse"],
    [168, 228, 535, 586, 2, "warehouse"],
    [260, 339, 537, 590, 2, "warehouse"],
    [382, 460, 543, 592, 3, "campus"],
    [506, 558, 478, 578, 3, "campus"],
    [590, 657, 474, 585, 5, "resort"],
  ];

  for (const [x1, x2, z1, z2, ward, kind] of coreLots) {
    fillDistrictLot(ctx, x1, x2, z1, z2, ward, ward === 3 ? "#a6c7a0" : ward === 5 ? "#e3e8de" : ward === 1 ? "#d7ddda" : "#e6dac0", kind, beachStyle, palmLeaf, {
      step: ward === 1 ? 26 : ward === 3 ? 27 : ward === 2 ? 22 : ward === 0 ? 15 : 20,
      minH: ward === 4 ? 6 : ward === 1 ? 11 : ward === 2 ? 8 : 11,
      levels: ward === 4 ? 2 : 3,
      treeMode: "palm",
      solar: ward === 1,
      warehouseWall: "#f2f5f2",
      warehouseRoof: ward === 1 ? "#3a8f99" : "#ea7a57",
    });
  }

  // EXPANDED DENSE BEACH TOWN — FILLS EVERY CORNER INLAND FROM THE PALM BELT!
  if (expanded) {
    const outerLots: Array<[number, number, number, number, "bazaar" | "residential" | "campus" | "warehouse" | "resort" | "park"]> = [
      // North eco-solar & resort township
      [115, 228, -112, 86, "warehouse"],
      [246, 332, -112, 86, "residential"],
      [352, 468, -112, -8, "bazaar"],
      [352, 468, 12, 90, "resort"],
      [486, 560, -112, 86, "residential"],
      [636, 766, -112, 86, "resort"],
      [786, 962, -112, -8, "resort"],
      [786, 962, 12, 90, "park"],
      // South inland villas, hospitality campus & lush tropical gardens
      [245, 354, 624, 728, "campus"],
      [245, 354, 748, 835, "resort"],
      [372, 464, 624, 728, "park"],
      [372, 464, 748, 835, "campus"],
      [496, 598, 624, 728, "resort"],
      [496, 598, 748, 835, "residential"],
      [636, 774, 624, 728, "resort"],
      [636, 774, 748, 835, "residential"],
      [794, 962, 624, 728, "residential"],
      [794, 962, 748, 835, "resort"],
      // East dense beachfront-city apartments, plazas & shopping cafes!
      [682, 818, 120, 224, "resort"],
      [838, 962, 120, 224, "residential"],
      [682, 818, 244, 336, "bazaar"],
      [838, 962, 244, 336, "resort"],
      [682, 818, 460, 502, "park"],
      [838, 962, 460, 502, "residential"],
      [682, 818, 538, 606, "resort"],
      [838, 962, 538, 606, "residential"],
    ];

    for (const [x1, x2, z1, z2, kind] of outerLots) {
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const mappedWard =
        cz < 110 && cx < 400
          ? 4
          : cx > 720
            ? 5
            : cz > 580 && cx > 420
              ? 3
              : cz > 450 && cx < 420
                ? 2
                : cx < 330
                  ? 1
                  : 0;
      fillDistrictLot(ctx, x1, x2, z1, z2, mappedWard, kind === "park" ? "#a6c7a0" : kind === "warehouse" ? "#d7ddda" : "#e3e8de", kind, beachStyle, palmLeaf, {
        step: kind === "warehouse" ? 30 : kind === "bazaar" ? 16 : 22,
        minH: kind === "warehouse" ? 10 : kind === "resort" ? 13 : 11,
        levels: 3,
        treeMode: "palm",
        solar: kind === "warehouse",
        warehouseWall: "#f2f5f2",
        warehouseRoof: "#3a8f99",
      });
    }

    // Complete coastal town road grid inland
    for (const ps of [
      [[95, 102], [976, 102]],
      [[666, 234], [976, 234]],
      [[666, 520], [976, 520]],
      [[190, 614], [976, 614]],
      [[240, 738], [976, 738]],
      [[240, -126], [240, 118]],
      [[240, 595], [240, 846]],
      [[340, -126], [340, 120]],
      [[480, -126], [480, 170]],
      [[480, 595], [480, 846]],
      [[577, -126], [577, 136]],
      [[666, -126], [666, 846]],
      [[828, -126], [828, 345]],
      [[828, 445], [828, 846]],
    ] as Pt[][]) {
      road(ps, 9, "#f5ecd6", "#8c897e", "#fffaf0");
    }

    const ez = channelZ(828);
    for (let j = -1; j <= 1; j++) add(828, ez + j * 21, -8, 13, 4, 8, "#d4c3a3");
    for (const dx of [-6, 6]) add(828 + dx, ez, 1, 1, 74, 1.45, "#fff8eb");

    plantAvenue(ctx, [105, -126], [976, -126], 24, palmLeaf, 0, "palm");
    plantAvenue(ctx, [245, 846], [976, 846], 24, palmLeaf, 0, "palm");
    plantAvenue(ctx, [976, -126], [976, 330], 24, palmLeaf, 0, "palm");
    plantAvenue(ctx, [976, 450], [976, 846], 24, palmLeaf, 0, "palm");
  }

  // W2 Wind Turbines (animated rotating blades!)
  const rotorGroups: T.Group[] = [];
  const towerMat = new T.MeshStandardMaterial({ color: "#f5f7f7", roughness: 0.4 });
  const bladeMat = new T.MeshStandardMaterial({ color: "#eef2f2", roughness: 0.35 });
  for (const [tx, tz] of (expanded ? [[132, 224], [178, 224], [224, 224], [140, -70], [202, -70]] : [[142, 224], [184, 224], [226, 224]])) {
    const tower = new T.Mesh(new T.CylinderGeometry(1.2, 2.4, 48, 10), towerMat);
    tower.position.set(tx, 24, tz);
    tower.castShadow = true;
    group.add(tower);
    const hub = new T.Group();
    hub.position.set(tx, 48, tz + 1.8);
    for (let k = 0; k < 3; k++) {
      const b = new T.Mesh(new T.BoxGeometry(1.5, 19, 0.5), bladeMat);
      b.geometry.translate(0, 9.5, 0);
      b.rotation.z = (k * Math.PI * 2) / 3;
      hub.add(b);
    }
    group.add(hub);
    rotorGroups.push(hub);
  }

  // W4 Tourism College courtyard
  add(426, 486, 0, 82, 57, 0.5, "#8fba95");
  for (const x of [394, 458]) drawDetailedBuilding(ctx, x, 485, 14, 50, 13, 3, beachStyle);
  drawDetailedBuilding(ctx, 426, 466, 51, 16, 16, 3, beachStyle);
  add(426, 492, 0.6, 18, 18, 0.5, "#42c0cf", round);

  // Core roads (exact graph!)
  for (const ps of [
    [[140, 260], [230, 260]],
    [[140, 520], [240, 520]],
    [[480, 520], [666, 520]],
    [[140, 165], [250, 165]],
    [[480, 170], [480, 342]],
    [[140, 220], [315, 220]],
    [[349, 256], [390, 256]],
    [[445, 256], [559, 256]],
    [[577, 136], [577, 260]],
  ] as Pt[][]) {
    road(ps, 6, "#f5ecd6", "#8c897e", "#fffaf0");
  }
  const routes = Object.entries(paths).slice(0, -1);
  for (const [, ps] of routes) road(ps, 11, "#f5ecd6", "#8c897e", "#fffaf0");

  for (const x of [360, 480, 577]) {
    const z = channelZ(x);
    for (let j = -1; j <= 1; j++) add(x, z + j * 21, -8, 13, 4, 8, "#d4c3a3");
    for (const dx of [-6, 6]) add(x + dx, z, 1, 1, 78, 1.45, "#fff8eb");
  }

  // Coastal tram/rail corridor + animated tourist tram!
  const railStart = expanded ? EXP_MIN_Z + 5 : 113;
  const railEnd = expanded ? EXP_MAX_Z - 5 : 607;
  for (let z = railStart; z < railEnd; z += 5) add(615, z, 0, 12, 2, 0.9, "#a39175");
  for (const x of [612, 618]) add(x, centerZ, 0.85, 1, railEnd - railStart, 0.5, "#6b665d");
  const tramGroup = new T.Group();
  for (let j = 0; j < 6; j++) {
    const car = new T.Mesh(new T.BoxGeometry(8.8, 5.8, 16), new T.MeshStandardMaterial({ color: j % 2 === 0 ? "#2c96a3" : "#ea7a57" }));
    car.position.set(0, 4.0, j * 17.5);
    car.castShadow = true;
    tramGroup.add(car);
  }
  tramGroup.position.set(615, 0, 260);
  group.add(tramGroup);

  const meshes = flushBatches(group, [box, tree, round, spire, detailBox], detailObjects);
  const tintTargets = meshes.filter((m) => m.batch === box);

  return {
    group,
    tintTargets,
    waterMeshes: [{ mesh: waterways, baseY: -6, amp: 0.72, freq: 0.0021, bobAmp: 0.42, bobFreq: 0.0022 }],
    detailObjects,
    animate(tMs, dt) {
      const ts = tMs * 0.001;
      for (let i = 0; i < rotorGroups.length; i++) rotorGroups[i].rotation.z -= dt * (1.5 + i * 0.2);
      const span = railEnd - railStart + 160;
      tramGroup.position.z = railStart - 130 + ((ts * 48) % span);
      for (const b of boats) {
        const ang = ts * b.speed + b.phase;
        const x = b.cx + Math.cos(ang) * b.rx;
        const z = b.cz + Math.sin(ang) * b.rz;
        const dx = -Math.sin(ang) * b.rx;
        const dz = Math.cos(ang) * b.rz;
        b.group.position.set(x, -5.8 + Math.sin(ts * 2.2 + b.phase) * 0.25, z);
        b.group.rotation.y = Math.atan2(dx, dz);
      }
    },
    rainBounds: [100, 680, 112, 604],
    floodBox: [250, 166, 257, 90, 2],
  };
}

export const beachTheme: ThemeConfig = {
  meta: beachMeta,
  bounds: [-210, 990, -140, 860],
  shadowExtent: Math.max(EXP_WIDTH, EXP_DEPTH) * 0.62,
  build: buildBeach,
};
