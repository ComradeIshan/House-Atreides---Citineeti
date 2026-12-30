import * as T from "three";
import { centers, names, paths, river, type Pt } from "../plan";
import { createBuilder } from "./helpers";
import { buildClippedRailway } from "./railTunnel";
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

const clay = [
  "#e7c59d",
  "#dbc3a0",
  "#f4dfc4",
  "#c49474",
  "#eed1a4",
  "#e8dabd",
  "#c8c4b4",
];
const leaf = ["#698341", "#758d4f", "#93a756", "#587543", "#a8ad59"];
const roof = ["#be6842", "#ab5535", "#cf7950"];

const cityStyle: BldgStyle = {
  walls: clay,
  roofs: roof,
  trim: "#f5e5c9",
  window: "#65584c",
  windowSide: "#726659",
  awnings: ["#a24a32", "#41645e", "#bd8632"],
  terrace: "#cbbba6",
  pitchedProb: 0.28,
  tankProb: 0.62,
};

export const cityMeta: ThemeMeta = {
  id: "city",
  name: "City",
  subtitle: "Malwa-Nagar · Dense River Metropolis",
  waterBody: "River",
  wardNames: names as [string, string, string, string, string, string],
  palette: {
    land: "#ddd5b8",
    water: "#519fa5",
    waterStroke: "#afd4d5",
    road: "#9c9b8b",
    flood: "#439ac5",
    bgRadial: "#fffdf5",
    bgDot: "#d7d5c9",
    accent: "#1e4d3b",
    sunColor: 0xffedd7,
    sunIntensity: 2.45,
    hemiSky: 0xfff9ed,
    hemiGround: 0xbab6c8,
    hemiIntensity: 1.85,
    rainColor: "#5a97c4",
    bridgeDeck: "#657473",
    bridgeRail: "#f8e2bd",
    bridgePier: "#c4ac8a",
  },
  minimapWaterPath: "M90 370 Q260 430 420 390 T720 390",
  minimapWaterWidth: 48,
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
  waterZ: river,
  waterHalfWidth: () => 33,
};

function buildCity(_hero: boolean, expanded: boolean): ThemeBuildResult {
  const group = new T.Group();
  const ctx = createBuilder(25);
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

  // Carved sandstone plinth & river channel bed across FULL map
  add(centerX, centerZ, -27, width, depth, 16, "#b09876");
  add(centerX, centerZ, -12, width, depth, 5, "#4a999c");

  const bankStep = expanded ? 8 : 5;
  for (let x = minX + bankStep / 2; x < maxX; x += bankStep) {
    const z = river(x);
    const b = z - 33;
    const d = z + 33;
    add(x, (minZ + b) / 2, -11, bankStep + 0.2, Math.max(4, b - minZ), 11, "#d5ceaf");
    add(x, (maxZ + d) / 2, -11, bankStep + 0.2, Math.max(4, maxZ - d), 11, "#d5ceaf");
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        add(x, z + side * (27 + j * 2), -8, bankStep + 0.2, 3, 3 + j * 1.6, "#cbb99a");
      }
      if (rand() < 0.36 && Math.abs(x - 250) > 22 && Math.abs(x - 360) > 20 && Math.abs(x - 480) > 20 && Math.abs(x - 577) > 20) {
        drawTree(ctx, x, z + side * 40, leaf, "#846043", 0.68);
      }
    }
    if (rand() < 0.68) {
      add(x, z + rand() * 38 - 19, -5.9, rand() * 11 + 2, 0.68, 0.3, "#a3d4ce");
    }
  }

  const waterways = new T.Mesh(
    new T.PlaneGeometry(width, expanded ? 200 : 140, expanded ? 96 : 64, 12).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({
      color: "#519fa5",
      roughness: 0.36,
      transparent: true,
      opacity: 0.78,
    }),
  );
  waterways.position.set(centerX, -6, 389);
  group.add(waterways);

  // CORE 6-WARD LOTS (exact original craftsmanship & coordinates!)
  const coreLots: Array<[number, number, number, number, number, "bazaar" | "residential" | "campus" | "warehouse"]> = [
    [106, 275, 122, 151, 4, "residential"],
    [110, 216, 176, 211, 4, "residential"],
    [268, 325, 179, 219, 4, "residential"],
    [106, 215, 229, 318, 1, "warehouse"],
    [110, 208, 327, 343, 1, "warehouse"],
    [270, 311, 285, 347, 1, "warehouse"],
    [358, 472, 180, 249, 0, "bazaar"],
    [360, 469, 266, 329, 0, "bazaar"],
    [373, 461, 354, 374, 0, "bazaar"],
    [502, 556, 279, 334, 5, "residential"],
    [586, 647, 228, 319, 5, "residential"],
    [363, 474, 120, 152, 5, "residential"],
    [576, 655, 127, 205, 5, "residential"],
    [109, 218, 450, 505, 2, "warehouse"],
    [115, 221, 535, 586, 2, "warehouse"],
    [260, 339, 537, 590, 2, "warehouse"],
    [382, 460, 543, 592, 3, "campus"],
    [506, 558, 478, 578, 3, "campus"],
    [590, 657, 474, 585, 5, "residential"],
  ];

  for (const [x1, x2, z1, z2, ward, kind] of coreLots) {
    fillDistrictLot(
      ctx,
      x1,
      x2,
      z1,
      z2,
      ward,
      ward === 3 ? "#a7b573" : "#c6bda5",
      kind,
      cityStyle,
      leaf,
      {
        step: ward === 1 ? 30 : ward === 3 ? 27 : ward === 2 ? 25 : ward === 0 ? 13 : 16,
        minH: ward === 1 ? 14 : ward === 2 ? 9 : ward === 5 ? 16 : ward === 4 ? 6 : 12,
        levels: ward === 4 ? 3 : 4,
        warehouseWall: "#e5dcca",
        warehouseRoof: ward === 1 ? "#738891" : undefined,
      },
    );
  }

  // EXPANDED 4x OUTER METROPOLIS — SAME EXACT ARCHITECTURAL CRAFT, SPREAD EDGE-TO-EDGE!
  if (expanded) {
    const outerLots: Array<[number, number, number, number, number, "bazaar" | "residential" | "campus" | "warehouse" | "park"]> = [
      // WEST — Extended W5 Riverside Homes & W2 Industrial District
      [-185, -18, -112, 85, 4, "residential"],
      [-1, 88, -112, 85, 4, "residential"],
      [-185, 78, 108, 200, 4, "residential"],
      [-185, -38, 224, 326, 1, "warehouse"],
      [-22, 88, 224, 326, 1, "warehouse"],
      // SW — Extended W3 Agri Mandi, Warehouses & Logistics Parks
      [-185, -24, 466, 590, 2, "warehouse"],
      [-8, 92, 466, 590, 2, "warehouse"],
      [-185, -40, 622, 725, 2, "warehouse"],
      [-22, 88, 622, 725, 2, "residential"],
      [-185, 88, 748, 835, 2, "park"],
      // NORTH — Dense Old Town, Parks & Civic Quarter
      [112, 220, -112, 18, 4, "residential"],
      [238, 324, -112, 85, 4, "residential"],
      [112, 220, 34, 92, 4, "park"],
      [358, 466, -112, -14, 0, "bazaar"],
      [358, 466, 6, 92, 0, "bazaar"],
      [486, 560, -112, 88, 5, "residential"],
      [636, 756, -112, 88, 5, "residential"],
      [776, 962, -112, -14, 5, "residential"],
      [776, 962, 6, 92, 5, "park"],
      // SOUTH — Extended W4 University, Dorms, Cricket Stadium & Residential
      [112, 224, 624, 726, 3, "residential"],
      [112, 224, 748, 835, 3, "campus"],
      [258, 354, 624, 726, 3, "campus"],
      [258, 354, 748, 835, 3, "residential"],
      [372, 464, 624, 726, 3, "park"],
      [372, 464, 748, 835, 3, "campus"],
      [498, 598, 624, 726, 3, "residential"],
      [498, 598, 748, 835, 3, "residential"],
      [636, 770, 624, 726, 5, "residential"],
      [636, 770, 748, 835, 5, "residential"],
      [788, 962, 624, 726, 5, "residential"],
      [788, 962, 748, 835, 5, "residential"],
      // EAST — Dense W6 Peri-Urban Towers, Retail Markets & Station Township
      [682, 818, 120, 224, 5, "residential"],
      [836, 962, 120, 224, 5, "residential"],
      [682, 818, 244, 336, 0, "bazaar"],
      [836, 962, 244, 336, 5, "residential"],
      [682, 818, 460, 502, 5, "park"],
      [836, 962, 460, 502, 5, "residential"],
      [682, 818, 538, 606, 5, "residential"],
      [836, 962, 538, 606, 5, "residential"],
    ];

    for (const [x1, x2, z1, z2, ward, kind] of outerLots) {
      fillDistrictLot(
        ctx,
        x1,
        x2,
        z1,
        z2,
        -1, // keep choropleth simulation tint focused cleanly on core 6 wards
        kind === "park" || ward === 3 ? "#a7b573" : "#c6bda5",
        kind,
        cityStyle,
        leaf,
        {
          step: kind === "warehouse" ? 32 : kind === "bazaar" ? 15 : 21,
          minH: kind === "warehouse" ? 12 : ward === 5 ? 15 : ward === 4 ? 8 : 11,
          levels: ward === 5 ? 4 : 3,
          warehouseWall: "#e5dcca",
          warehouseRoof: ward === 1 ? "#738891" : undefined,
        },
      );
    }

    // Landmark Circular Cricket Stadium in South W4 expansion!
    const stX = 418;
    const stZ = 675;
    add(stX, stZ, 0.3, 76, 76, 7, "#e5d8c0", round);
    add(stX, stZ, 7.2, 66, 66, 3.2, "#be6842", round);
    add(stX, stZ, 7.4, 52, 52, 3.4, "#5f9c54", round);
    add(stX, stZ, 7.6, 16, 4, 3.4, "#d9c698", box); // pitch

    // Extra Boiler Stacks & Silos extending W2 & W3 outward
    for (let j = 0; j < 2; j++) {
      add(-72 + j * 16, 232, 0, 7, 7, 42, "#b4583e", round);
      add(-72 + j * 16, 232, 30, 7.3, 7.3, 2, "#eee3ce", round);
    }
    for (let j = 0; j < 4; j++) {
      add(-86 + j * 17, 488, 0, 14, 14, 24, "#bcbcb0", round);
      add(-86 + j * 17, 488, 24, 14, 14, 3, "#73868a", round);
    }

    // Full Outer Arterial Road Grid connecting seamlessly to the core!
    const outerRoads: Pt[][] = [
      // East-West avenues
      [[-196, 102], [976, 102]],
      [[-196, 212], [99, 212]],
      [[-196, 260], [99, 260]],
      [[-196, 520], [100, 520]],
      [[666, 520], [976, 520]],
      [[-196, 614], [976, 614]],
      [[-196, 738], [976, 738]],
      [[666, 234], [976, 234]],
      // North-South boulevards
      [[-30, -126], [-30, 340]],
      [[-30, 445], [-30, 846]],
      [[96, -126], [96, 112]],
      [[96, 610], [96, 846]],
      [[232, -126], [232, 115]],
      [[240, 595], [240, 846]],
      [[340, -126], [340, 120]],
      [[480, -126], [480, 170]],
      [[480, 595], [480, 846]],
      [[577, -126], [577, 136]],
      [[666, -126], [666, 846]],
      [[828, -126], [828, 345]],
      [[828, 445], [828, 846]],
    ];
    for (const ps of outerRoads) road(ps, 9, "#eee1cb", "#777973", "#f3e4b5");

    // River bridges on the new West & East arterial crossings
    for (const x of [-30, 828]) {
      const z = river(x);
      for (let j = -1; j <= 1; j++) add(x, z + j * 21, -8, 13, 4, 8, "#ae9777");
      for (const dx of [-6, 6]) add(x + dx, z, 1, 1, 74, 1.45, "#dfc292");
    }

    // Lush tree-lined perimeter boulevards framing the whole 4x plinth!
    plantAvenue(ctx, [-196, -126], [976, -126], 22, leaf);
    plantAvenue(ctx, [-196, 846], [976, 846], 22, leaf);
    plantAvenue(ctx, [-196, -126], [-196, 330], 24, leaf);
    plantAvenue(ctx, [-196, 450], [-196, 846], 24, leaf);
    plantAvenue(ctx, [976, -126], [976, 330], 24, leaf);
    plantAvenue(ctx, [976, 450], [976, 846], 24, leaf);
  }

  // CORE LANDMARKS (exact original positions!)
  // Boiler stacks, grain elevators & loading platforms
  for (let j = 0; j < 3; j++) {
    const x = 126 + j * 15;
    add(x, 223, 0, 7, 7, 41, "#b4583e", round);
    for (let k = 0; k < 3; k++) add(x, 223, 26 + k * 5, 7.3, 7.3, 2, "#eee3ce", round);
  }
  for (let j = 0; j < 5; j++) {
    const x = 270 + j * 16;
    add(x, 488, 0, 14, 14, 23, "#bcbcb0", round);
    add(x, 488, 23, 14, 14, 3, "#73868a", round);
  }
  for (let j = 0; j < 14; j++) add(120 + j * 7, 514, 0, 6, 6, 5, pick(roof), spire);

  // Courtyard university
  add(426, 486, 0, 82, 57, 0.5, "#9cae64");
  for (const x of [394, 458]) drawDetailedBuilding(ctx, x, 485, 14, 50, 14, 3, cityStyle);
  drawDetailedBuilding(ctx, 426, 466, 51, 16, 17, 3, cityStyle);
  for (let j = 0; j < 7; j++) add(405 + j * 7, 477, 0, 2.8, 3, 14, "#fff2db", round);
  add(426, 477, 14, 49, 9, 2, "#f5d9ac");
  for (let j = 0; j < 6; j++) drawTree(ctx, 404 + 9 * j, 507, leaf, "#846043", 0.7);

  // Bazaar gateway with chhatris
  for (const x of [396, 416, 436]) {
    const h = x === 416 ? 40 : 29;
    add(x, 256, 0, 18, 13, h, "#d68952");
    for (let k = 0; k < h; k += 7) {
      add(x, 256, k, 20, 15, 1, "#ffdc9c");
      for (let a = -1; a < 2; a++) add(x + a * 5, 262.7, k + 2, 2.8, 1, 4, "#634936", detailBox);
    }
    add(x, 256, h, 16, 15, 10, "#ab4b29", spire);
    add(x, 256, h + 9, 1, 1, 5, "#cca253");
  }

  // Core shade avenues, parks & station plaza
  for (const [x, z, w, d] of [
    [300, 233, 53, 18],
    [513, 241, 39, 49],
    [525, 421, 61, 34],
    [279, 560, 14, 45],
    [323, 302, 22, 52],
    [181, 363, 79, 12],
    [386, 571, 22, 41],
    [530, 183, 22, 16],
  ]) {
    add(x, z, 0.1, w, d, 0.25, "#a0b475");
    for (let i = 0; i < Math.floor((w * d) / 82); i++) {
      drawTree(ctx, x + (rand() - 0.5) * w, z + (rand() - 0.5) * d, leaf, "#846043", rand() * 0.6 + 0.65);
    }
  }
  for (let i = 0; i < 15; i++) {
    drawTree(ctx, 349, 177 + i * 10, leaf, "#846043", 0.76);
    drawTree(ctx, 469, 177 + i * 10, leaf, "#846043", 0.7);
    drawTree(ctx, 587, 286 + i * 8, leaf, "#846043", 0.68);
  }
  for (let i = 0; i < 9; i++) {
    drawTree(ctx, 270 + i * 10, 532, leaf, "#846043", 0.7);
    drawTree(ctx, 501 + i * 9, 355, leaf, "#846043", 0.72);
  }
  for (let j = 0; j < 8; j++) {
    add(627, 246 + j * 14, 0, 14, 13, 6, "#cd9169");
    add(627, 246 + j * 14, 6, 16, 14, 3, "#897565", spire);
  }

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
    road(ps, 6, "#eee1cb", "#777973", "#f3e4b5");
  }
  const routes = Object.entries(paths).slice(0, -1);
  for (const [, ps] of routes) road(ps, 11, "#eee1cb", "#777973", "#f3e4b5");

  for (const x of [360, 480, 577]) {
    const z = river(x);
    for (let j = -1; j <= 1; j++) add(x, z + j * 21, -8, 13, 4, 8, "#ae9777");
    for (const dx of [-6, 6]) add(x + dx, z, 1, 1, 73, 1.45, "#dfc292");
  }

  // Full railway line north-to-south across entire map with covered tunnel portals & clipped train!
  const railStart = expanded ? EXP_MIN_Z + 8 : 113;
  const railEnd = expanded ? EXP_MAX_Z - 8 : 607;
  for (let z = railStart; z < railEnd; z += 5) add(615, z, 0, 12, 2, 0.9, "#876d54");
  for (const x of [612, 618]) add(x, centerZ, 0.85, 1, railEnd - railStart, 0.5, "#5c554d");

  const carBodyGeo = new T.BoxGeometry(8.8, 6.2, 16.5);
  const carRoofGeo = new T.BoxGeometry(8.8, 1.1, 16.5);
  const carRoofMat = new T.MeshStandardMaterial({ color: "#e8dabd" });
  const locoMat = new T.MeshStandardMaterial({ color: "#c84637" });
  const coachMat = new T.MeshStandardMaterial({ color: "#2f5f73" });
  const trainCars = Array.from({ length: 7 }, (_, j) => {
    const unit = new T.Group();
    const car = new T.Mesh(carBodyGeo, j === 0 ? locoMat : coachMat);
    car.position.y = 4.4;
    car.castShadow = true;
    const roofCar = new T.Mesh(carRoofGeo, carRoofMat);
    roofCar.position.y = 7.9;
    unit.add(car, roofCar);
    return unit;
  });
  const railway = buildClippedRailway(group, 615, railStart, railEnd, trainCars, 16.5, 18.5, 52, {
    stone: "#d8cdb8",
    trim: "#f2ece0",
    roof: "#c26d3a",
    interior: "#262320",
  });

  // Subtle animated factory boiler smoke puffs in W2!
  const smokeMat = new T.MeshBasicMaterial({ color: "#f5f3ee", transparent: true, opacity: 0.45, depthWrite: false });
  const smokes = [126, 141, 156].map((sx, idx) => {
    const p = new T.Mesh(new T.DodecahedronGeometry(4.2), smokeMat);
    p.position.set(sx, 46, 223);
    group.add(p);
    return { mesh: p, x: sx, phase: idx * 0.33 };
  });

  // Ambient moving vehicles cruising along the expanded outer ring avenues!
  const ambientCars: Array<{ mesh: T.Mesh; axis: "x" | "z"; fixed: number; min: number; max: number; speed: number; offset: number }> = [];
  if (expanded) {
    const carSpecs: Array<["x" | "z", number, number, number, number, string]> = [
      ["x", 102, -190, 965, 42, "#faf2d8"],
      ["x", 102, -190, 965, -38, "#b95e2e"],
      ["x", 614, -190, 965, 48, "#e8ad42"],
      ["x", 614, -190, 965, -44, "#416171"],
      ["x", 738, -190, 965, 40, "#faf2d8"],
      ["z", -30, -120, 840, 46, "#c44b38"],
      ["z", 666, -120, 840, 52, "#e8ad42"],
      ["z", 828, -120, 840, -44, "#416171"],
    ];
    carSpecs.forEach(([axis, fixed, min, max, speed, col], idx) => {
      const m = new T.Mesh(
        new T.BoxGeometry(axis === "x" ? 9 : 4.2, 3.6, axis === "x" ? 4.2 : 9),
        new T.MeshStandardMaterial({ color: col }),
      );
      m.position.y = 3.2;
      group.add(m);
      ambientCars.push({ mesh: m, axis, fixed, min, max, speed, offset: idx * 0.14 });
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
        baseY: -6,
        amp: 0.56,
        freq: 0.0017,
        bobAmp: 0.34,
        bobFreq: 0.002,
      },
    ],
    detailObjects,
    animate(tMs) {
      const ts = tMs * 0.001;
      // Smoothly clipped train moving strictly between covered tunnel portals
      railway.update(ts);
      // Rising factory smoke puffs
      for (const s of smokes) {
        const cyc = (ts * 0.35 + s.phase) % 1;
        s.mesh.position.set(s.x + cyc * 14, 43 + cyc * 24, 223 - cyc * 6);
        const sc = 0.6 + cyc * 0.9;
        s.mesh.scale.set(sc, sc * 0.75, sc);
      }
      // Ambient ring traffic
      for (const c of ambientCars) {
        const len = c.max - c.min;
        const raw = ((ts * Math.abs(c.speed) + c.offset * len) % len) / len;
        const pos = c.speed >= 0 ? c.min + raw * len : c.max - raw * len;
        if (c.axis === "x") c.mesh.position.set(pos, 3.2, c.fixed + (c.speed >= 0 ? 2.5 : -2.5));
        else c.mesh.position.set(c.fixed + (c.speed >= 0 ? -2.5 : 2.5), 3.2, pos);
      }
    },
    rainBounds: [100, 680, 112, 604],
    floodBox: [250, 166, 257, 90, 2],
  };
}

export const cityTheme: ThemeConfig = {
  meta: cityMeta,
  bounds: [-210, 990, -140, 860],
  shadowExtent: Math.max(EXP_WIDTH, EXP_DEPTH) * 0.62,
  build: buildCity,
};
