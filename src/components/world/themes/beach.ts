import * as T from "three";
import { centers, paths, river, type Pt } from "../plan";
import { createBuilder } from "./helpers";
import { buildOuterRing, EXP_CENTER_X, EXP_DEPTH, EXP_WIDTH } from "./surround";
import type { ThemeBuildResult, ThemeConfig, ThemeMeta } from "./types";

const beachWall = ["#fffbf2", "#f7ede0", "#e6f2f0", "#faebd9", "#f2f4eb"];
const beachRoof = ["#2ba3a8", "#ea7a57", "#3f87a8", "#f0b443", "#d4654a"];
const palmLeaf = ["#4d8a47", "#5ea352", "#75b359", "#3d7a40"];
const umbrellaColors = ["#eb6546", "#31a0ad", "#f2be38", "#e87898", "#3578a8"];

export function channelZ(x: number) {
  return river(x);
}

export function channelHalfWidth() {
  return 34;
}

export const beachMeta: ThemeMeta = {
  id: "beach",
  name: "Beach",
  subtitle: "Tidal Channel · Promenade & Renewables",
  waterBody: "Tidal Channel",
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
    water: "#3cb1c2",
    waterStroke: "#8bdbe6",
    road: "#a39c8c",
    flood: "#2ca3c4",
    bgRadial: "#f5fbfc",
    bgDot: "#cde0e2",
    accent: "#1b6b73",
    sunColor: 0xfff4de,
    sunIntensity: 2.6,
    hemiSky: 0xfffdf2,
    hemiGround: 0xd9c7a3,
    hemiIntensity: 1.95,
    rainColor: "#4da3c9",
    bridgeDeck: "#9aa09a",
    bridgeRail: "#fff8eb",
    bridgePier: "#d6c5a3",
  },
  minimapWaterPath: "M90 370 Q260 430 420 390 T720 390",
  minimapWaterWidth: 50,
  minimapExtras: [
    // Beach promenade boardwalk
    { d: "M105 344 Q260 398 420 356 T680 356", stroke: "#d9b984", strokeWidth: 8 },
    // Lifeguard tower markers
    { d: "M310 345 L310 345.2", stroke: "#d44435", strokeWidth: 16 },
    { d: "M438 432 L438 432.2", stroke: "#d44435", strokeWidth: 16 },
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

  function palm(x: number, z: number, k = 1) {
    const h = (11 + rand() * 8) * k;
    add(x, z, 0, 1.2 * k, 1.2 * k, h * 0.72, "#a3815a", round, 0, -1, 0.08 * (rand() - 0.5));
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + rand() * 0.4;
      add(
        x + Math.cos(a) * 2.5 * k,
        z + Math.sin(a) * 2.5 * k,
        h * 0.68,
        5.5 * k,
        2.0 * k,
        1.1 * k,
        pick(palmLeaf),
        box,
        a,
      );
    }
    add(x, z, h * 0.65, 3.2 * k, 3.2 * k, 2.2 * k, pick(palmLeaf), tree);
  }

  function umbrella(x: number, z: number) {
    add(x, z, 0.4, 0.45, 0.45, 4.2, "#d6ccb8", round);
    add(x, z, 4.2, 5.2, 5.2, 1.8, pick(umbrellaColors), spire);
  }

  function lifeguardTower(x: number, z: number) {
    for (const dx of [-2.4, 2.4]) {
      for (const dz of [-2.4, 2.4]) {
        add(x + dx, z + dz, 0, 0.9, 0.9, 8.5, "#f7f4eb");
      }
    }
    add(x, z, 8, 7.2, 7.2, 1.0, "#f5efe0");
    add(x, z, 9, 5.8, 5.8, 5.5, "#d64838");
    add(x, z, 11.2, 6.2, 6.2, 2.2, "#fffcf5");
    add(x, z, 14.5, 7.6, 7.6, 2.8, "#d64838", spire);
  }

  function beachHouse(x: number, z: number, w: number, d: number, h: number, ward: number) {
    add(x, z, 0, w, d, h, pick(beachWall), box, 0, ward);
    const pitched = rand() < 0.52;
    add(x, z, h, w + 0.9, d + 0.9, 0.9, pitched ? pick(beachRoof) : "#fffcf5");
    if (pitched) {
      add(x, z, h + 0.9, w, d, 3.6, pick(beachRoof), spire);
    } else {
      add(x, z, h + 0.9, w * 0.72, d * 0.72, 0.4, "#dce7e8");
    }
    for (let y = 3; y < h - 1; y += 5) {
      add(x, z + d / 2, y, w * 0.54, 0.3, 2.1, "#4e818c", detailBox);
    }
  }

  // Sunlit sandy plinth & shallow turquoise basin
  add(390, 360, -26, 600, 500, 15, "#ccb081");
  add(390, 360, -12, 600, 500, 5.5, "#2b94a6");

  // Sandy banks, shoals, and turquoise channel
  for (let x = 92.5; x < 690; x += 5) {
    const z = channelZ(x);
    const hw = channelHalfWidth();
    const b = z - hw;
    const d = z + hw;
    add(x, (110 + b) / 2, -11, 5, Math.max(4, b - 110), 11, "#eedcb4");
    add(x, (610 + d) / 2, -11, 5, Math.max(4, 610 - d), 11, "#eedcb4");
    // Pale wet sand shoreline + white surf foam
    for (const side of [-1, 1]) {
      add(x, z + side * (hw - 2), -6.5, 5, 8, 6.2, "#f4e6c6");
      if (rand() < 0.7) {
        add(x, z + side * (hw - 6), -5.85, rand() * 8 + 3, 1.4, 0.3, "#e8f9fa");
      }
    }
    // Promenade timber boardwalk along the north shoreline
    if (x > 105 && x < 680) {
      add(x, z - hw - 5, 0.1, 5, 7, 0.8, "#d4b07e");
      if (Math.floor(x) % 25 === 0) {
        add(x, z - hw - 8, 0.9, 0.8, 0.8, 6, "#f7f3e8"); // promenade lamp post
        add(x, z - hw - 8, 6.9, 1.6, 1.6, 1.2, "#ffe596", round);
      }
    }
    if (rand() < 0.25 && x > 120 && x < 660) {
      umbrella(x, z + hw - 1);
    }
  }

  // Animated turquoise tidal channel
  const waterways = new T.Mesh(
    new T.PlaneGeometry(expanded ? EXP_WIDTH : 600, expanded ? 220 : 145, expanded ? 120 : 100, 12).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({
      color: "#3cb1c2",
      roughness: 0.22,
      metalness: 0.05,
      transparent: true,
      opacity: 0.78,
    }),
  );
  waterways.position.set(EXP_CENTER_X, -6, 389);
  group.add(waterways);

  // Ward lots at identical fixed centroids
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
      0.26,
      i === 3 ? "#b5cfb0" : i === 5 ? "#e6ebe1" : i === 1 ? "#dde2de" : "#e9d7ad",
    );
    const step = i === 1 ? 30 : i === 3 ? 27 : i === 2 ? 23 : i === 0 ? 15 : 18;
    const nx = Math.max(1, Math.floor((x2 - x1) / step));
    const nz = Math.max(1, Math.floor((z2 - z1) / step));
    const u = (x2 - x1) / nx;
    const v = (z2 - z1) / nz;
    for (let a = 0; a < nx; a++) {
      for (let b = 0; b < nz; b++) {
        const x = x1 + (a + 0.5) * u;
        const z = z1 + (b + 0.5) * v;
        if (rand() < (i === 0 ? 0.14 : 0.2)) {
          if (i === 0 && rand() < 0.5) umbrella(x, z);
          else palm(x, z, 0.8 + rand() * 0.35);
          continue;
        }
        if (i === 1) {
          // Food processing halls & solar panel arrays
          if (rand() < 0.45) {
            add(x, z, 0.4, u - 5, v - 6, 1.5, "#6b7375");
            add(x, z, 2.2, u - 4, v - 5, 0.6, "#1f4e8c", box, 0, 1, 0.25);
            add(x, z, 2.4, u - 4, 0.5, 0.5, "#d8e6f5", detailBox, 0, -1, 0.25);
          } else {
            add(x, z, 0, u - 4, v - 5, 11, "#f2f5f2", box, 0, 1);
            add(x, z, 11, u - 2.5, v - 3.5, 1.6, "#3a8f99");
          }
        } else if (i === 2) {
          // Open-air fish & produce market canopies
          add(x, z, 0, u - 3, v - 4, 7.5, "#f5eee0", box, 0, 2);
          add(x, z, 7.5, u - 1, v - 2, 3.2, pick(["#3a9ca6", "#ea7a57", "#f0b443"]), spire);
        } else if (i === 4) {
          // Low-lying beach homes on timber stilts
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
          if (i === 0) {
            umbrella(x, z + v / 2 - 1);
          }
        }
      }
    }
  }

  // W2 Wind Turbines (animated rotating blades!)
  const rotorGroups: T.Group[] = [];
  const towerMat = new T.MeshStandardMaterial({ color: "#f5f7f7", roughness: 0.4 });
  const bladeMat = new T.MeshStandardMaterial({ color: "#eef2f2", roughness: 0.35 });
  for (const [tx, tz] of [
    [130, 224],
    [176, 224],
    [224, 224],
  ]) {
    const tower = new T.Mesh(new T.CylinderGeometry(1.1, 2.3, 46, 10), towerMat);
    tower.position.set(tx, 23, tz);
    tower.castShadow = true;
    group.add(tower);
    const hub = new T.Group();
    hub.position.set(tx, 46, tz + 1.8);
    for (let k = 0; k < 3; k++) {
      const b = new T.Mesh(new T.BoxGeometry(1.4, 18, 0.5), bladeMat);
      b.geometry.translate(0, 9, 0);
      b.rotation.z = (k * Math.PI * 2) / 3;
      hub.add(b);
    }
    group.add(hub);
    rotorGroups.push(hub);
  }

  // W6 Resort swimming pools & decks
  for (const [px, pz] of [
    [535, 250],
    [618, 290],
    [624, 515],
  ]) {
    add(px, pz, 0.3, 28, 16, 0.6, "#efe5d1");
    add(px, pz, 0.7, 20, 10, 0.4, "#40c4d4");
  }

  // W4 Tourism & Hospitality College courtyard
  add(426, 486, 0, 82, 57, 0.5, "#8fba95");
  for (const x of [394, 458]) beachHouse(x, 485, 14, 50, 13, 3);
  beachHouse(426, 466, 51, 16, 16, 3);
  add(426, 492, 0.6, 18, 18, 0.5, "#42c0cf", round);
  for (let j = 0; j < 6; j++) palm(404 + 9 * j, 508, 0.72);

  // W1 Beach Market entrance pavilion
  for (const x of [396, 416, 436]) {
    const h = x === 416 ? 26 : 19;
    add(x, 256, 0, 18, 13, h, "#fffaf0");
    add(x, 256, h, 19, 15, 6, "#2ba3a8", spire);
  }

  // Lifeguard towers along the tidal channel beaches
  lifeguardTower(312, channelZ(312) - channelHalfWidth() - 10);
  lifeguardTower(438, channelZ(438) + channelHalfWidth() + 10);

  // Sandy perimeter palm belt
  for (let x = 112; x < 665; x += 18) {
    palm(x, 600, 0.85);
    if (x > 380) palm(x, 114, 0.78);
  }
  for (let z = 128; z < 592; z += 18) {
    if (Math.abs(z - channelZ(675)) > 44) palm(674, z, 0.8);
    if (Math.abs(z - channelZ(100)) > 44) palm(102, z, 0.8);
  }

  // Road network matching exact fixed graph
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
    road(ps, 6, "#f5ecd6", "#8c897e", "#fffaf0");
  }
  const routes = Object.entries(paths).slice(0, -1);
  for (const [, ps] of routes) road(ps, 11, "#f5ecd6", "#8c897e", "#fffaf0");

  // Tidal channel bridges on existing corridors
  for (const x of [360, 480, 577]) {
    const z = channelZ(x);
    for (let j = -1; j <= 1; j++) add(x, z + j * 21, -8, 13, 4, 8, "#d4c3a3");
    for (const dx of [-6, 6]) add(x + dx, z, 1, 1, 74, 1.45, "#fff8eb");
  }

  // Coastal tram/rail corridor (aligns with fixed Site B agency polygon)
  for (let z = 113; z < 607; z += 5) add(615, z, 0, 12, 2, 0.9, "#a39175");
  for (const x of [612, 618]) add(x, 360, 0.85, 1, 498, 0.5, "#6b665d");
  for (let j = 0; j < 6; j++) {
    add(615, 330 + j * 19, 1.4, 9, 17, 6, "#2c96a3");
    add(615, 330 + j * 19, 7.4, 9, 17, 1, "#fffaf0");
  }

  if (expanded) {
    buildOuterRing({
      style: "beach",
      waterZ: channelZ,
      waterHalfWidth: channelHalfWidth,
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
        baseY: -6,
        amp: 0.65,
        freq: 0.0021,
        bobAmp: 0.45,
        bobFreq: 0.0022,
      },
    ],
    detailObjects,
    animate(_tMs, dt) {
      for (let i = 0; i < rotorGroups.length; i++) {
        rotorGroups[i].rotation.z -= dt * (1.5 + i * 0.2);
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
