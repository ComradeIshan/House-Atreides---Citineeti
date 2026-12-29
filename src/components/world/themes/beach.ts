import * as T from "three";
import { centers, paths, river, type Pt } from "../plan";
import { createBuilder } from "./helpers";
import {
  EXP_CENTER_X,
  EXP_CENTER_Z,
  EXP_MAX_X,
  EXP_MAX_Z,
  EXP_MIN_X,
  EXP_MIN_Z,
  EXP_WIDTH,
  EXP_DEPTH,
} from "./surround";
import type { ThemeBuildResult, ThemeConfig, ThemeMeta } from "./types";

const beachWall = ["#fffcf5", "#f8eee0", "#e6f3f2", "#faebd9", "#f2f5eb"];
const beachRoof = ["#2ba3a8", "#ea7a57", "#3f87a8", "#f0b443", "#d4654a"];
const palmLeaf = ["#4d8a47", "#5ea352", "#75b359", "#3d7a40"];
const umbrellaColors = ["#eb6546", "#31a0ad", "#f2be38", "#e87898", "#3578a8"];

/** Lagoon tidal channel centerline separating W3 & W2 so Site A spans water cleanly */
export function channelZ(x: number) {
  return river(x);
}

export function channelHalfWidth(x: number) {
  // Opens wide into a sunny turquoise bay on the SW corner and narrows gently inland
  if (x < 210) return 42 + Math.max(0, (210 - x) / 6);
  if (x < 420) return 38 + 10 * Math.sin((x - 210) / 70);
  return 31;
}

/**
 * Diagonal sweeping ocean shoreline across the West & South-West corner!
 * Anything where x < beachWaterX(z) is open turquoise sea / shallow surf.
 */
function beachShoreEdge(z: number, expanded: boolean): number {
  if (!expanded) {
    return 118 + 20 * Math.sin(z / 95);
  }
  // Sweeping beach arc across West/SW corner:
  // Deepest sea at the SW corner (z > 600), gently receding north
  const swFlare = z > 520 ? (z - 520) * 0.62 : 0;
  const wave = 26 * Math.sin((z - 120) / 145) + 12 * Math.cos(z / 68);
  return Math.min(280, -35 + swFlare + wave);
}

export const beachMeta: ThemeMeta = {
  id: "beach",
  name: "Beach",
  subtitle: "Corner Ocean · Sand → Palms → Homes",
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
    land: "#eedcb4",
    water: "#33adc2",
    waterStroke: "#7edbe6",
    road: "#a39c8c",
    flood: "#2ca3c4",
    bgRadial: "#f2fbfc",
    bgDot: "#c5dfe2",
    accent: "#166973",
    sunColor: 0xfff5e0,
    sunIntensity: 2.65,
    hemiSky: 0xfffdf2,
    hemiGround: 0xd9c7a3,
    hemiIntensity: 1.98,
    rainColor: "#4da3c9",
    bridgeDeck: "#9aa09a",
    bridgeRail: "#fff8eb",
    bridgePier: "#d6c5a3",
  },
  // Shows ocean sweeping SW corner + sandy beach arc + turquoise lagoon bay between W3 & W2
  minimapWaterPath: "M90 60 L150 60 Q145 250 185 375 L710 385 L710 416 L185 435 Q205 550 315 630 L90 630 Z",
  minimapWaterWidth: 0,
  minimapExtras: [
    // Deep & shallow ocean corner + bay
    {
      d: "M90 60 L150 60 Q145 250 185 370 Q340 412 520 382 L710 384 L710 418 Q520 408 188 438 Q205 545 310 630 L90 630 Z",
      fill: "#6ed2e0",
      stroke: "#36a6b8",
      strokeWidth: 4,
    },
    // Golden sand beach curve bordering water
    {
      d: "M150 60 Q145 250 185 370 M188 438 Q205 545 310 630",
      stroke: "#f5dfb0",
      strokeWidth: 26,
      opacity: 0.92,
    },
    // Palm green belt curve right behind sand
    {
      d: "M172 60 Q168 245 208 355 M215 448 Q232 545 340 630",
      stroke: "#72ab68",
      strokeWidth: 10,
      opacity: 0.72,
    },
    // Lifeguard markers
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
  waterZ: channelZ,
  waterHalfWidth: channelHalfWidth,
};

function buildBeach(_hero: boolean, expanded: boolean): ThemeBuildResult {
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
  } = createBuilder(59);
  const detailObjects: T.Object3D[] = [];

  const minX = expanded ? EXP_MIN_X : 90;
  const maxX = expanded ? EXP_MAX_X : 690;
  const minZ = expanded ? EXP_MIN_Z : 110;
  const maxZ = expanded ? EXP_MAX_Z : 610;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const centerX = expanded ? EXP_CENTER_X : 390;
  const centerZ = expanded ? EXP_CENTER_Z : 360;

  function palm(x: number, z: number, k = 1, baseY = 0) {
    const h = (12 + rand() * 8) * k;
    add(x, z, baseY, 1.3 * k, 1.3 * k, h * 0.72, "#a3815a", round, 0, -1, 0.1 * (rand() - 0.5));
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + rand() * 0.45;
      add(
        x + Math.cos(a) * 2.8 * k,
        z + Math.sin(a) * 2.8 * k,
        baseY + h * 0.68,
        6.0 * k,
        2.1 * k,
        1.1 * k,
        pick(palmLeaf),
        box,
        a,
      );
    }
    add(x, z, baseY + h * 0.65, 3.2 * k, 3.2 * k, 2.2 * k, pick(palmLeaf), tree);
  }

  function umbrella(x: number, z: number, baseY = 0.2) {
    add(x, z, baseY, 0.45, 0.45, 4.4, "#d6ccb8", round);
    add(x, z, baseY + 4.1, 6.2, 6.2, 2.0, pick(umbrellaColors), spire);
    // Tiny beach towel / lounger next to umbrella
    add(x + 3.2, z + 1.2, baseY, 2.8, 4.6, 0.3, pick(umbrellaColors), box, rand() * 0.4);
  }

  function lifeguardTower(x: number, z: number) {
    for (const dx of [-2.4, 2.4]) {
      for (const dz of [-2.4, 2.4]) {
        add(x + dx, z + dz, 0, 0.9, 0.9, 9.0, "#f7f4eb");
      }
    }
    add(x, z, 8.5, 7.6, 7.6, 1.0, "#f5efe0");
    add(x, z, 9.5, 6.0, 6.0, 5.5, "#d64838");
    add(x, z, 11.7, 6.4, 6.4, 2.2, "#fffcf5");
    add(x, z, 15.0, 7.8, 7.8, 3.0, "#d64838", spire);
  }

  function beachHouse(x: number, z: number, w: number, d: number, h: number, ward: number, baseY = 0) {
    add(x, z, baseY, w, d, h, pick(beachWall), box, 0, ward);
    const pitched = rand() < 0.55;
    add(x, z, baseY + h, w + 0.9, d + 0.9, 0.9, pitched ? pick(beachRoof) : "#fffcf5");
    if (pitched) add(x, z, baseY + h + 0.9, w, d, 3.8, pick(beachRoof), spire);
    else add(x, z, baseY + h + 0.9, w * 0.72, d * 0.72, 0.4, "#dce7e8");
    for (let y = 3; y < h - 1; y += 5) {
      add(x, z + d / 2, baseY + y, w * 0.54, 0.3, 2.1, "#4e818c", detailBox);
    }
  }

  // Deep ocean floor spanning ENTIRE map underneath (visible around the sweeping ocean corner!)
  add(centerX, centerZ, -26, width, depth, 14, "#1e6e85");
  add(centerX, centerZ, -12.5, width, depth, 5.5, "#2b9eb3");

  // Full animated turquoise sea + shallow lagoon water plane
  const waterways = new T.Mesh(
    new T.PlaneGeometry(width, depth, 72, 48).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({
      color: "#33adc2",
      roughness: 0.2,
      metalness: 0.06,
      transparent: true,
      opacity: 0.82,
    }),
  );
  waterways.position.set(centerX, -6, centerZ);
  group.add(waterways);

  // LAYERED BEACH LANDFORM:
  // Band 1: Shallow turquoise sandbar shelf (under water)
  // Band 2: Wide curving GOLDEN SAND beach (with umbrellas & lifeguard towers!)
  // Band 3: Grassy dunes & dense PALM TREE belt
  // Band 4: Elevated warm sunlit land where homes, cafes & resorts sit!
  const stepZ = expanded ? 12 : 8;
  for (let z = minZ + stepZ / 2; z < maxZ; z += stepZ) {
    const shoreX = beachShoreEdge(z, expanded);
    const cz = channelZ(Math.max(shoreX, 250));
    const hw = z > 300 && z < 480 ? channelHalfWidth(250) : 0;
    const isLagoon = hw > 0 && Math.abs(z - cz) < hw + 6;
    if (isLagoon) continue;

    // Shallow glowing sandbar shelf just offshore
    add(shoreX - 30, z, -7.2, 62, stepZ + 0.5, 1.0, "#75d9e0");
    // White curling surf foam along shore
    if (rand() < 0.78) {
      add(shoreX - 4 - rand() * 8, z, -5.75, 2.8, rand() * 12 + 5, 0.28, "#f0fcfd");
    }

    // Golden SAND BEACH band (~85m wide in expanded view, ~40m in compact!)
    const sandWidth = expanded ? 92 : 34;
    add(shoreX + sandWidth / 2, z, -6.5, sandWidth, stepZ + 0.5, 6.2, "#f4e2b8");
    // Scatter colorful beach umbrellas across the golden sand!
    if (rand() < 0.42 && z > minZ + 30 && z < maxZ - 30) {
      umbrella(shoreX + 20 + rand() * (sandWidth - 36), z, -0.3);
    }

    // Grassy dune + PALM TREE transition band (~70m wide!)
    const palmStart = shoreX + sandWidth;
    const palmWidth = expanded ? 72 : 24;
    add(palmStart + palmWidth / 2, z, -11, palmWidth, stepZ + 0.5, 11.4, "#c8d99c");
    if (rand() < 0.72) {
      palm(palmStart + 8 + rand() * (palmWidth - 16), z + (rand() - 0.5) * 8, 0.95 + rand() * 0.35, 0.4);
    }
    if (expanded && rand() < 0.55) {
      palm(palmStart + 14 + rand() * (palmWidth - 24), z + (rand() - 0.5) * 8, 0.8 + rand() * 0.3, 0.4);
    }

    // Inland residential land terrace where homes & resorts live!
    const landStart = palmStart + palmWidth;
    if (landStart < maxX) {
      const landW = maxX - landStart;
      add(landStart + landW / 2, z, -11, landW, stepZ + 0.5, 11.0, "#eeddb6");
    }
  }

  // Exact lagoon bay north & south sandy shores (between W2 & W3!)
  const stepX = expanded ? 12 : 6;
  for (let x = expanded ? 80 : 120; x < maxX; x += stepX) {
    const cz = channelZ(x);
    const hw = channelHalfWidth(x);
    const nEdge = cz - hw;
    const sEdge = cz + hw;
    if (nEdge > 295) {
      add(x, (295 + nEdge) / 2, -11, stepX + 0.4, Math.max(2, nEdge - 295), 11, "#eeddb6");
      add(x, nEdge - 7, -6.5, stepX + 0.4, 16, 6.2, "#f5e4bc");
      // Promenade timber boardwalk along the north lagoon edge
      add(x, nEdge - 14, 0.1, stepX + 0.4, 7.5, 0.85, "#d4b07e");
      if (Math.floor(x) % 36 === 0) {
        add(x, nEdge - 17, 0.95, 0.9, 0.9, 6, "#f7f3e8");
        add(x, nEdge - 17, 6.95, 1.8, 1.8, 1.3, "#ffe596", round);
      }
      if (rand() < 0.32) palm(x, nEdge - 22, 0.82);
    }
    if (sEdge < 495) {
      add(x, (495 + sEdge) / 2, -11, stepX + 0.4, Math.max(2, 495 - sEdge), 11, "#eeddb6");
      add(x, sEdge + 7, -6.5, stepX + 0.4, 16, 6.2, "#f5e4bc");
      if (rand() < 0.35) umbrella(x, sEdge + 7, -0.3);
      if (rand() < 0.28) palm(x, sEdge + 20, 0.85);
    }
  }

  // Timber Sunset Pier stretching straight into the open ocean from the golden beach!
  const pierZ = 600;
  const pierStart = expanded ? 55 : 100;
  add(pierStart - 45, pierZ, -1.5, 120, 12, 2.2, "#bf9b6b");
  for (let px = pierStart - 95; px <= pierStart + 10; px += 18) {
    add(px, pierZ - 5, -7, 1.8, 1.8, 7, "#826442");
    add(px, pierZ + 5, -7, 1.8, 1.8, 7, "#826442");
  }
  // Cute pavilion gazebo at the pier tip
  add(pierStart - 98, pierZ, 0.7, 18, 18, 1.0, "#f5eedc");
  add(pierStart - 98, pierZ, 8.2, 20, 20, 4.5, "#ea7a57", spire);
  for (const dx of [-7, 7]) {
    for (const dz of [-7, 7]) add(pierStart - 98 + dx, pierZ + dz, 1.7, 1.2, 1.2, 6.5, "#fffaf0");
  }

  // Lifeguard towers guarding the golden beach corner & lagoon bay
  lifeguardTower(expanded ? 45 : 132, 210);
  lifeguardTower(expanded ? 98 : 138, 560);
  lifeguardTower(312, channelZ(312) - channelHalfWidth(312) - 18);
  lifeguardTower(438, channelZ(438) + channelHalfWidth(438) + 18);

  // Animated sailboats gently gliding in the turquoise ocean corner & bay!
  const boats: Array<{ group: T.Group; cx: number; cz: number; rx: number; rz: number; speed: number; phase: number }> = [];
  const boatConfigs = expanded
    ? [
        [-115, 290, 45, 70, 0.25, 0],
        [-95, 520, 55, 50, 0.22, 1.7],
        [-10, 695, 70, 42, 0.2, 3.1],
        [115, 745, 55, 38, 0.28, 4.4],
        [165, 398, 35, 10, 0.35, 0.9],
      ]
    : [
        [104, 390, 12, 28, 0.3, 0],
        [108, 480, 10, 22, 0.26, 2],
      ];
  for (const [cx, cz, rx, rz, speed, phase] of boatConfigs) {
    const bg = new T.Group();
    const hull = new T.Mesh(
      new T.BoxGeometry(5.5, 2.5, 14),
      new T.MeshStandardMaterial({ color: "#fffdf8", roughness: 0.4 }),
    );
    hull.position.y = 0.8;
    bg.add(hull);
    const mast = new T.Mesh(
      new T.CylinderGeometry(0.35, 0.35, 15, 6),
      new T.MeshStandardMaterial({ color: "#d6ccb8" }),
    );
    mast.position.y = 8.5;
    bg.add(mast);
    const sail = new T.Mesh(
      new T.ConeGeometry(4.5, 12, 3).scale(0.18, 1, 1),
      new T.MeshStandardMaterial({ color: pick(["#fffaf0", "#ffd166", "#ff8c6b"]), side: T.DoubleSide }),
    );
    sail.position.set(0, 9.2, -1.8);
    bg.add(sail);
    bg.position.set(cx, -5.8, cz);
    group.add(bg);
    boats.push({ group: bg, cx, cz, rx, rz, speed, phase });
  }

  // Ward lots nestled inland behind the palm belt
  const lots: [number, number, number, number, number][] = [
    [135, 275, 122, 151, 4],
    [138, 216, 176, 211, 4],
    [268, 325, 179, 219, 4],
    [136, 215, 229, 318, 1],
    [270, 311, 285, 342, 1],
    [358, 472, 180, 249, 0],
    [360, 469, 266, 329, 0],
    [373, 461, 354, 370, 0],
    [502, 556, 279, 334, 5],
    [586, 647, 228, 319, 5],
    [363, 474, 120, 152, 5],
    [576, 655, 127, 205, 5],
    [155, 218, 456, 505, 2],
    [168, 228, 535, 586, 2],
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
      0.26,
      i === 3 ? "#b5cfb0" : i === 5 ? "#e6ebe1" : i === 1 ? "#dde2de" : "#e9d7ad",
    );
    const step = i === 1 ? 28 : i === 3 ? 27 : i === 2 ? 23 : i === 0 ? 15 : 18;
    const nx = Math.max(1, Math.floor((x2 - x1) / step));
    const nz = Math.max(1, Math.floor((z2 - z1) / step));
    const u = (x2 - x1) / nx;
    const v = (z2 - z1) / nz;
    for (let a = 0; a < nx; a++) {
      for (let b = 0; b < nz; b++) {
        const x = x1 + (a + 0.5) * u;
        const z = z1 + (b + 0.5) * v;
        if (rand() < (i === 0 ? 0.14 : 0.22)) {
          if (i === 0 && rand() < 0.5) umbrella(x, z);
          else palm(x, z, 0.8 + rand() * 0.35);
          continue;
        }
        if (i === 1) {
          if (rand() < 0.48) {
            add(x, z, 0.4, u - 5, v - 6, 1.5, "#6b7375");
            add(x, z, 2.2, u - 4, v - 5, 0.6, "#1f4e8c", box, 0, 1, 0.25);
          } else {
            add(x, z, 0, u - 4, v - 5, 11, "#f2f5f2", box, 0, 1);
            add(x, z, 11, u - 2.5, v - 3.5, 1.6, "#3a8f99");
          }
        } else if (i === 2) {
          add(x, z, 0, u - 3, v - 4, 7.5, "#f5eee0", box, 0, 2);
          add(x, z, 7.5, u - 1, v - 2, 3.2, pick(["#3a9ca6", "#ea7a57", "#f0b443"]), spire);
        } else if (i === 4) {
          add(x - 3, z - 2, 0, 1.3, 1.3, 2.4, "#9c7e5a");
          add(x + 3, z + 2, 0, 1.3, 1.3, 2.4, "#9c7e5a");
          add(x, z, 2.2, u - 3.5, v - 4.5, 5.5, pick(beachWall), box, 0, 4);
          add(x, z, 7.7, u - 2, v - 3, 3.2, pick(beachRoof), spire);
        } else {
          beachHouse(
            x,
            z,
            u - 2.5 - rand() * 1.5,
            v - 3 - rand() * 1.5,
            (i === 5 ? 14 : i === 0 ? 9 : 11) + Math.floor(rand() * 3) * 3.5,
            i,
          );
          if (i === 0) umbrella(x, z + v / 2 - 1);
        }
      }
    }
  }

  // W2 Wind Turbines (animated rotating blades!)
  const rotorGroups: T.Group[] = [];
  const towerMat = new T.MeshStandardMaterial({ color: "#f5f7f7", roughness: 0.4 });
  const bladeMat = new T.MeshStandardMaterial({ color: "#eef2f2", roughness: 0.35 });
  const turbineCoords = expanded
    ? [[132, 224], [178, 224], [224, 224], [380, -70], [450, -70]]
    : [[142, 224], [184, 224], [226, 224]];
  for (const [tx, tz] of turbineCoords) {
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

  // W6 Resort swimming pools & decks
  for (const [px, pz] of [[535, 250], [618, 290], [624, 515]]) {
    add(px, pz, 0.3, 28, 16, 0.6, "#efe5d1");
    add(px, pz, 0.7, 20, 10, 0.4, "#40c4d4");
  }

  // W4 Tourism & Hospitality College courtyard
  add(426, 486, 0, 82, 57, 0.5, "#8fba95");
  for (const x of [394, 458]) beachHouse(x, 485, 14, 50, 13, 3);
  beachHouse(426, 466, 51, 16, 16, 3);
  add(426, 492, 0.6, 18, 18, 0.5, "#42c0cf", round);
  for (let j = 0; j < 6; j++) palm(404 + 9 * j, 508, 0.72);

  // Inland beach town villas & resorts stretching across the eastern expanded zone!
  if (expanded) {
    for (const [x1, x2, z1, z2] of [
      [250, 560, -100, 75],
      [660, 950, -100, 80],
      [720, 955, 120, 325],
      [720, 955, 455, 605],
      [660, 950, 645, 815],
      [410, 590, 645, 815],
    ]) {
      const step = 38;
      const nx = Math.max(1, Math.floor((x2 - x1) / step));
      const nz = Math.max(1, Math.floor((z2 - z1) / step));
      const u = (x2 - x1) / nx;
      const v = (z2 - z1) / nz;
      for (let a = 0; a < nx; a++) {
        for (let b = 0; b < nz; b++) {
          const x = x1 + (a + 0.5) * u;
          const z = z1 + (b + 0.5) * v;
          if (rand() < 0.34) {
            palm(x, z, 0.9 + rand() * 0.3);
            continue;
          }
          beachHouse(x, z, u - 9, v - 9, 9 + Math.floor(rand() * 3) * 3.5, -1);
          if (rand() < 0.14) add(x + 9, z + 8, 0.35, 12, 8, 0.4, "#40c4d4");
        }
      }
    }
    // Connector inland roads
    road([[666, 520], [975, 520]], 8, "#f5ecd6", "#8c897e", "#fffaf0");
    road([[577, -125], [577, 136]], 7, "#f5ecd6", "#8c897e", "#fffaf0");
    road([[480, 520], [480, 845]], 7, "#f5ecd6", "#8c897e", "#fffaf0");
    // Continue coastal tram/rail north & south along x=615
    for (let z = EXP_MIN_Z + 8; z < 113; z += 7) add(615, z, 0, 12, 2, 0.9, "#a39175");
    for (let z = 607; z < EXP_MAX_Z - 8; z += 7) add(615, z, 0, 12, 2, 0.9, "#a39175");
    add(612, -14, 0.85, 1, 254, 0.5, "#6b665d");
    add(618, -14, 0.85, 1, 254, 0.5, "#6b665d");
    add(612, 734, 0.85, 1, 254, 0.5, "#6b665d");
    add(618, 734, 0.85, 1, 254, 0.5, "#6b665d");
  }

  // Exact core road graph matching fixed coordinates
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

  // Lagoon bridges on existing corridors
  for (const x of [360, 480, 577]) {
    const z = channelZ(x);
    for (let j = -1; j <= 1; j++) add(x, z + j * 21, -8, 13, 4, 8, "#d4c3a3");
    for (const dx of [-6, 6]) add(x + dx, z, 1, 1, 78, 1.45, "#fff8eb");
  }

  // Coastal tram/rail corridor (aligns with fixed Site B agency polygon)
  for (let z = 113; z < 607; z += 5) add(615, z, 0, 12, 2, 0.9, "#a39175");
  for (const x of [612, 618]) add(x, 360, 0.85, 1, 498, 0.5, "#6b665d");
  for (let j = 0; j < 6; j++) {
    add(615, 330 + j * 19, 1.4, 9, 17, 6, "#2c96a3");
    add(615, 330 + j * 19, 7.4, 9, 17, 1, "#fffaf0");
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
        amp: 0.72,
        freq: 0.0021,
        bobAmp: 0.42,
        bobFreq: 0.0022,
      },
    ],
    detailObjects,
    animate(tMs, dt) {
      for (let i = 0; i < rotorGroups.length; i++) {
        rotorGroups[i].rotation.z -= dt * (1.5 + i * 0.2);
      }
      const ts = tMs * 0.001;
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
