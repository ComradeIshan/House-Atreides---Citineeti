import * as T from "three";
import { centers, paths, river, type Pt } from "../plan";
import { createBuilder } from "./helpers";
import { buildOuterRing, EXP_CENTER_X, EXP_DEPTH, EXP_WIDTH } from "./surround";
import type { ThemeBuildResult, ThemeConfig, ThemeMeta } from "./types";

const coastalWall = [
  "#e8ecee",
  "#dde5e7",
  "#f1efe8",
  "#cfe0e4",
  "#e6dfd1",
  "#d5e0db",
];
const coastalRoof = ["#2f6174", "#b85f42", "#47788a", "#c87b55", "#35535e"];
const containerColors = ["#c44b38", "#2d6485", "#2c826d", "#d49438", "#506478"];
const leaf = ["#4f7848", "#5f8a52", "#789a5c", "#3f6a45", "#89a363"];

/** Estuary centerline: aligns with river(x) so Site A sits squarely across water */
export function estuaryZ(x: number) {
  return river(x);
}

/** Widens naturally toward the western sea mouth */
export function estuaryHalfWidth(x: number) {
  if (x < 210) {
    const t = Math.max(0, (210 - x) / 140);
    return 35 + t * 26;
  }
  return 34;
}

export const coastalMeta: ThemeMeta = {
  id: "coastal",
  name: "Coastal",
  subtitle: "Estuary Port · Breakwaters & Dam",
  waterBody: "Estuary",
  wardNames: [
    "Harbour Market",
    "Port & Shipyard",
    "Fishing Harbour",
    "Maritime Univ",
    "Creek Homes",
    "Coastal Town",
  ],
  palette: {
    land: "#d6d4be",
    water: "#337c96",
    waterStroke: "#7ebad0",
    road: "#8f9494",
    flood: "#2f86b8",
    bgRadial: "#f2f8fa",
    bgDot: "#c5d4d9",
    accent: "#1d5266",
    sunColor: 0xfff2e2,
    sunIntensity: 2.5,
    hemiSky: 0xeef7fc,
    hemiGround: 0x8ea3ad,
    hemiIntensity: 1.9,
    rainColor: "#488ab8",
    bridgeDeck: "#586870",
    bridgeRail: "#f2e8d4",
    bridgePier: "#9aa1a1",
  },
  minimapWaterPath:
    "M90 368 Q170 400 260 405 Q410 388 550 382 L720 388",
  minimapWaterWidth: 52,
  minimapExtras: [
    // Upstream dam wall on east
    { d: "M668 350 L668 426", stroke: "#5f6869", strokeWidth: 11 },
    // Lighthouse headland dot on west
    { d: "M112 318 L112 318.1", stroke: "#c44535", strokeWidth: 18 },
    // Breakwaters shielding W5
    { d: "M112 195 L188 185", stroke: "#8f9289", strokeWidth: 7 },
    { d: "M212 185 L298 185", stroke: "#8f9289", strokeWidth: 7 },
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
  waterZ: estuaryZ,
  waterHalfWidth: estuaryHalfWidth,
};

function buildCoastal(_hero: boolean, expanded: boolean): ThemeBuildResult {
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
  } = createBuilder(41);
  const detailObjects: T.Object3D[] = [];

  function plant(x: number, z: number, k = 1) {
    const h = (8 + rand() * 8) * k;
    add(x, z, 0, 1.4, 1.4, h * 0.72, "#755a44");
    add(
      x,
      z,
      h * 0.34,
      h * 0.66,
      h * 0.66,
      h * 0.78,
      pick(leaf),
      tree,
      rand() * 3,
    );
  }

  function coastalBuilding(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    ward: number,
    pitchedProb = 0.55,
  ) {
    const c = pick(coastalWall);
    const pitched = rand() < pitchedProb;
    add(x, z, 0, w, d, h, c, box, 0, ward);
    add(x, z, h, w + 0.9, d + 0.9, 1.0, pitched ? pick(coastalRoof) : "#dfe6e5");
    if (pitched) {
      add(x, z, h + 1, w, d, 4.5, pick(coastalRoof), spire);
    } else {
      add(x, z, h + 1, w * 0.75, d * 0.75, 0.4, "#bec8c9");
    }
    for (let y = 3; y < h - 1; y += 5) {
      add(x, z + d / 2, y, w * 0.52, 0.3, 2.2, "#46606e", detailBox);
      add(x + w / 2, z, y, 0.3, d * 0.52, 2.1, "#4e6875", detailBox);
    }
  }

  function crane(x: number, z: number, dir = 1) {
    // Port gantry crane
    for (const dx of [-4, 4]) {
      add(x + dx, z - 6, 0, 2, 2, 28, "#d46a34");
      add(x + dx, z + 6, 0, 2, 2, 28, "#d46a34");
    }
    add(x, z, 18, 12, 16, 2.2, "#e0873e");
    add(x, z + dir * 16, 26, 2.6, 40, 2.6, "#e89238");
    add(x, z - dir * 5, 29, 8, 8, 5, "#dfe6e6");
  }

  function ship(x: number, z: number, len: number, width: number, hull: string, cargo = true) {
    // Hull floating on estuary water (y=-6)
    add(x, z, -5.8, len, width, 4.8, hull);
    add(x + len * 0.48, z, -5.4, len * 0.18, width * 0.72, 4.2, hull);
    // Bridge cabin
    add(x - len * 0.28, z, -1, len * 0.22, width * 0.78, 8.5, "#eef3f4");
    add(x - len * 0.22, z, 4.5, len * 0.08, width * 0.7, 2.1, "#334c5c");
    if (cargo) {
      for (let i = 0; i < 3; i++) {
        add(
          x + len * (-0.05 + i * 0.16),
          z,
          -1,
          len * 0.14,
          width * 0.78,
          4.2,
          pick(containerColors),
        );
      }
    }
  }

  // Deep coastal plinth & seabed
  add(390, 360, -28, 600, 500, 17, "#7c8885");
  add(390, 360, -12, 600, 500, 5.5, "#235f75");

  // Landbanks carved around widening estuary
  for (let x = 92.5; x < 690; x += 5) {
    const z = estuaryZ(x);
    const hw = estuaryHalfWidth(x);
    const b = z - hw;
    const d = z + hw;
    add(x, (110 + b) / 2, -11, 5, Math.max(4, b - 110), 11, "#d5d3ba");
    add(x, (610 + d) / 2, -11, 5, Math.max(4, 610 - d), 11, "#d5d3ba");
    // Sea-wall embankments & riprap boulders
    add(x, z - hw + 2, -7, 5, 5, 7.6, "#8d938e");
    add(x, z + hw - 2, -7, 5, 5, 7.6, "#8d938e");
    if (rand() < 0.35 && x > 140 && x < 660) {
      add(x, z - hw + 1, -5.8, 3.8, 3.8, 2.2, "#767b77", tree);
      add(x, z + hw - 1, -5.8, 3.8, 3.8, 2.2, "#767b77", tree);
    }
    if (rand() < 0.6) {
      add(x, z + (rand() - 0.5) * hw * 1.1, -5.8, rand() * 11 + 3, 0.7, 0.3, "#bfe6f2");
    }
  }

  // Animated estuary water plane
  const waterways = new T.Mesh(
    new T.PlaneGeometry(expanded ? EXP_WIDTH : 600, expanded ? 480 : 175, expanded ? 120 : 100, 14).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({
      color: "#337c96",
      roughness: 0.28,
      metalness: 0.08,
      transparent: true,
      opacity: 0.82,
    }),
  );
  waterways.position.set(EXP_CENTER_X, -6, 389);
  group.add(waterways);

  // Lots anchored inside identical ward zones
  const lots: [number, number, number, number, number][] = [
    [108, 275, 122, 150, 4],
    [110, 216, 176, 210, 4],
    [268, 325, 179, 219, 4],
    [106, 215, 229, 315, 1],
    [110, 208, 322, 336, 1],
    [270, 311, 285, 344, 1],
    [358, 472, 180, 249, 0],
    [360, 469, 266, 329, 0],
    [373, 461, 354, 372, 0],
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
      0.28,
      i === 1 ? "#aeb5b4" : i === 3 ? "#93b08b" : i === 4 ? "#c9c4aa" : "#c7cbd0",
    );
    const step = i === 1 ? 28 : i === 3 ? 27 : i === 2 ? 22 : i === 0 ? 14 : 17;
    const nx = Math.max(1, Math.floor((x2 - x1) / step));
    const nz = Math.max(1, Math.floor((z2 - z1) / step));
    const u = (x2 - x1) / nx;
    const v = (z2 - z1) / nz;
    for (let a = 0; a < nx; a++) {
      for (let b = 0; b < nz; b++) {
        const x = x1 + (a + 0.5) * u;
        const z = z1 + (b + 0.5) * v;
        if (rand() < (i === 0 ? 0.05 : i === 1 ? 0.08 : 0.16)) {
          plant(x, z, i === 4 ? 0.72 : 0.9);
          continue;
        }
        if (i === 1) {
          // Port container stacks & shipyard warehouses
          if (rand() < 0.58) {
            const stackH = 1 + Math.floor(rand() * 3);
            for (let s = 0; s < stackH; s++) {
              add(x, z, s * 4.2, u - 5, v - 7, 4, pick(containerColors), box, 0, 1);
            }
          } else {
            add(x, z, 0, u - 4, v - 5, 13, "#d2dade", box, 0, 1);
            add(x, z, 13, u - 2, v - 3, 3.8, "#476978", spire);
          }
        } else if (i === 2) {
          // Fishing mandi sheds & cold storage
          add(x, z, 0, u - 3, v - 5, 8.5, "#e7e4db", box, 0, 2);
          add(x, z, 8.5, u - 1, v - 3, 4.2, pick(["#3b6f85", "#c46c47"]), spire);
        } else if (i === 4) {
          // Low-lying creek homes on short stilts
          add(x - 3, z - 2, 0, 1.4, 1.4, 2.5, "#78624b");
          add(x + 3, z + 2, 0, 1.4, 1.4, 2.5, "#78624b");
          coastalBuilding(x, z, u - 3, v - 4, 6 + Math.floor(rand() * 2) * 3, 4, 0.8);
        } else {
          coastalBuilding(
            x,
            z,
            u - 2.2 - rand() * 1.5,
            v - 3 - rand() * 1.5,
            (i === 5 ? 16 : i === 0 ? 11 : 13) + Math.floor(rand() * 4) * 3.5,
            i,
            i === 0 ? 0.65 : 0.45,
          );
        }
        if (i === 0) {
          add(
            x,
            z + v / 2 - 1,
            4,
            u - 3,
            3,
            0.8,
            pick(["#2e6e85", "#c6633d", "#e3a73b"]),
            detailBox,
          );
        }
      }
    }
  }

  // W2 Port gantry cranes & cargo ships
  crane(150, 344, 1);
  crane(192, 340, 1);
  ship(175, 368, 46, 12, "#8f3228", true);
  ship(295, 378, 36, 10, "#2f576e", true);

  // W3 Fishing jetties & trawlers
  for (const jx of [136, 174, 212]) {
    const jz = estuaryZ(jx) + estuaryHalfWidth(jx) - 10;
    add(jx, jz, -2, 6, 30, 2.2, "#8f7153");
    ship(jx + 11, jz - 8, 16, 6, "#d9ebf0", false);
  }

  // W4 Maritime University courtyard + navigation dome
  add(426, 486, 0, 82, 57, 0.5, "#87ab8d");
  for (const x of [394, 458]) coastalBuilding(x, 485, 14, 50, 14, 3, 0.1);
  coastalBuilding(426, 466, 51, 16, 17, 3, 0.1);
  add(426, 466, 18, 16, 16, 9, "#eef4f5", round);
  add(426, 466, 27, 15, 15, 6, "#2c5f78", spire);
  for (let j = 0; j < 6; j++) plant(404 + 9 * j, 507, 0.68);

  // W1 Harbour market archway
  for (const x of [396, 416, 436]) {
    const h = x === 416 ? 34 : 25;
    add(x, 256, 0, 18, 13, h, "#e5ecec");
    add(x, 256, h, 16, 15, 8, "#2d6075", spire);
    add(x, 256, h + 7, 1, 1, 5, "#d8a84a");
  }

  // W5 Protective Breakwaters
  add(150, 198, -2, 76, 8, 6.5, "#7f8786");
  add(258, 196, -2, 86, 8, 6.5, "#7f8786");
  for (let i = 0; i < 16; i++) {
    add(118 + i * 11, 203, -2, 5.5, 5, 4.5, "#949c99", tree);
  }

  // Upstream Concrete Gravity Dam + Spillway on east end (x=668, clear of Site B ROW)
  const damZ = estuaryZ(668);
  add(668, damZ, -10, 14, 86, 34, "#b8bebd");
  add(668, damZ, 23, 18, 86, 3.5, "#d9dede");
  for (const dz of [-24, -8, 8, 24]) {
    add(660, damZ + dz, -5, 4, 10, 26, "#468eae"); // spillway water chutes
    add(656, damZ + dz, -5.8, 10, 10, 1.5, "#cdebf7"); // foam pool
  }

  // Striped Coastal Lighthouse on western headland
  const lhX = 112;
  const lhZ = 318;
  add(lhX, lhZ, -2, 26, 26, 7, "#828985", round);
  add(lhX, lhZ, 5, 13, 13, 12, "#f5f4ee", round);
  add(lhX, lhZ, 17, 11, 11, 12, "#c84637", round);
  add(lhX, lhZ, 29, 9.5, 9.5, 12, "#f5f4ee", round);
  add(lhX, lhZ, 41, 11, 11, 2.5, "#263640", round);
  add(lhX, lhZ, 43.5, 8, 8, 6, "#f7e083", round);
  add(lhX, lhZ, 49.5, 10, 10, 5, "#c84637", spire);

  // Rotating lighthouse beam (separate mesh for animation)
  const beamGroup = new T.Group();
  beamGroup.position.set(lhX, 46.5, lhZ);
  const beamGeo = new T.ConeGeometry(16, 110, 12, 1, true);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, 55);
  const beamMat = new T.MeshBasicMaterial({
    color: "#fff0a6",
    transparent: true,
    opacity: 0.22,
    side: T.DoubleSide,
    depthWrite: false,
  });
  beamGroup.add(new T.Mesh(beamGeo, beamMat));
  group.add(beamGroup);

  // Road network matching exact graph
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
    road(ps, 6, "#e3e4df", "#6c7578", "#f1ead0");
  }
  const routes = Object.entries(paths).slice(0, -1);
  for (const [, ps] of routes) road(ps, 11, "#e3e4df", "#6c7578", "#f1ead0");

  // Existing crossings (W1/W4/W6)
  for (const x of [360, 480, 577]) {
    const z = estuaryZ(x);
    for (let j = -1; j <= 1; j++) add(x, z + j * 21, -8, 13, 4, 8, "#8e9694");
    for (const dx of [-6, 6]) add(x + dx, z, 1, 1, 74, 1.45, "#e2dfd5");
  }

  // Railways corridor (aligning with fixed Site B agency polygon)
  for (let z = 113; z < 607; z += 5) add(615, z, 0, 12, 2, 0.9, "#736b64");
  for (const x of [612, 618]) add(x, 360, 0.85, 1, 498, 0.5, "#4d5254");
  for (let j = 0; j < 6; j++) {
    add(615, 330 + j * 19, 1.4, 9, 17, 6, "#2c6480");
    add(615, 330 + j * 19, 7.4, 9, 17, 1, "#dce6e8");
  }

  // Coastal palms/trees around perimeter
  for (let x = 115; x < 660; x += 17) {
    plant(x, 601, 0.82);
    if (x > 380) plant(x, 113, 0.78);
  }
  for (let z = 128; z < 592; z += 18) {
    if (Math.abs(z - estuaryZ(670)) > 48) plant(678, z, 0.78);
  }

  if (expanded) {
    buildOuterRing({
      style: "coastal",
      waterZ: estuaryZ,
      waterHalfWidth: estuaryHalfWidth,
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
        amp: 0.72,
        freq: 0.0022,
        bobAmp: 0.42,
        bobFreq: 0.0024,
      },
    ],
    detailObjects,
    animate(tMs) {
      beamGroup.rotation.y = (tMs * 0.00085) % (Math.PI * 2);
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
