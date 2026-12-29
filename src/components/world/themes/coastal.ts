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

/** Estuary centerline: aligns with river(x) so Site A sits cleanly over the shipping channel */
export function estuaryZ(x: number) {
  return river(x);
}

/** Wide coastal estuary that flares rapidly into the ~33% open ocean on the west */
export function estuaryHalfWidth(x: number) {
  if (x < 210) {
    const t = Math.max(0, (210 - x) / 110);
    return 40 + t * 55;
  }
  if (x > 655) {
    // Reservoir widens behind upstream dam
    return 46;
  }
  return 36;
}

/** Coastline X position (everything WEST of this X is open ocean, ~33% of map!) */
export function coastlineX(z: number, expanded: boolean): number {
  const base = expanded ? 112 : 168;
  // Natural undulating peninsula coastline curving around the harbour wards
  const wave = 16 * Math.sin((z - 180) / 105) + 8 * Math.cos(z / 58);
  // Keep W2/W3/W5 centroids solidly on land/quayside
  if (z > 130 && z < 340) return Math.min(base + wave, 108);
  if (z > 450 && z < 590) return Math.min(base + wave, 112);
  return base + wave;
}

export const coastalMeta: ThemeMeta = {
  id: "coastal",
  name: "Coastal",
  subtitle: "Open Sea (~33%) · Shipping Port & Dam",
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
  // Shows large ocean on west (~33%) + wide shipping channel across W2/W3 + reservoir behind east dam
  minimapWaterPath:
    "M90 60 L195 60 Q220 220 198 355 Q330 415 510 385 L710 385 L710 422 Q510 418 198 442 Q220 535 190 630 L90 630 Z",
  minimapWaterWidth: 0,
  minimapExtras: [
    // Fill closed ocean/estuary polygon cleanly
    {
      d: "M90 60 L175 60 Q192 220 180 348 Q330 402 520 374 L710 374 L710 412 Q520 404 182 436 Q195 520 172 630 L90 630 Z",
      fill: "#5ea7c7",
      stroke: "#367f9e",
      strokeWidth: 4,
    },
    // Breakwater arms at harbour mouth
    { d: "M150 318 L205 338", stroke: "#757c7d", strokeWidth: 8 },
    { d: "M152 468 L205 446", stroke: "#757c7d", strokeWidth: 8 },
    // Upstream dam wall on east
    { d: "M668 354 L668 424", stroke: "#596263", strokeWidth: 11 },
    // Lighthouse on west breakwater headland
    { d: "M152 318 L152 318.1", stroke: "#c84637", strokeWidth: 16 },
    // Tiny ship silhouettes in open sea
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
    City: [330, 360],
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

  const minX = expanded ? EXP_MIN_X : 90;
  const maxX = expanded ? EXP_MAX_X : 690;
  const minZ = expanded ? EXP_MIN_Z : 110;
  const maxZ = expanded ? EXP_MAX_Z : 610;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const centerX = expanded ? EXP_CENTER_X : 390;
  const centerZ = expanded ? EXP_CENTER_Z : 360;

  function plant(x: number, z: number, k = 1) {
    const h = (8 + rand() * 8) * k;
    add(x, z, 0, 1.4, 1.4, h * 0.72, "#755a44");
    add(x, z, h * 0.34, h * 0.66, h * 0.66, h * 0.78, pick(leaf), tree, rand() * 3);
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
    if (pitched) add(x, z, h + 1, w, d, 4.5, pick(coastalRoof), spire);
    else add(x, z, h + 1, w * 0.75, d * 0.75, 0.4, "#bec8c9");
    for (let y = 3; y < h - 1; y += 5) {
      add(x, z + d / 2, y, w * 0.52, 0.3, 2.2, "#46606e", detailBox);
      add(x + w / 2, z, y, 0.3, d * 0.52, 2.1, "#4e6875", detailBox);
    }
  }

  function gantryCrane(x: number, z: number, dir = 1) {
    for (const dx of [-4.5, 4.5]) {
      add(x + dx, z - 6.5, 0, 2.1, 2.1, 31, "#d9642e");
      add(x + dx, z + 6.5, 0, 2.1, 2.1, 31, "#d9642e");
    }
    add(x, z, 19, 13, 17, 2.2, "#e88838");
    add(x, z + dir * 18, 28, 2.8, 44, 2.8, "#f0993e");
    add(x, z - dir * 5, 31, 8.5, 8.5, 5, "#eef3f4");
  }

  // Deep ocean seabed spanning ENTIRE map underneath (west ~33% is open water!)
  add(centerX, centerZ, -29, width, depth, 16, "#5a686e");
  add(centerX, centerZ, -13.5, width, depth, 6.5, "#19536b");

  // Full animated ocean + estuary + reservoir water surface!
  const waterGeo = new T.PlaneGeometry(width, depth, 72, 48).rotateX(-Math.PI / 2);
  const waterways = new T.Mesh(
    waterGeo,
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

  // Carve the CONTINENT / LANDMASS east of the undulating coastline (X >= coastX)
  // with the wide shipping estuary carved cleanly between W2 and W3!
  const stepZ = expanded ? 12 : 8;
  for (let z = minZ + stepZ / 2; z < maxZ; z += stepZ) {
    const cx = coastlineX(z, expanded);
    // Keep estuary channel completely open (carve straight to east dam & reservoir)
    const chCenter = estuaryZ(Math.max(cx, 250));
    const hw = z > 320 && z < 470 ? estuaryHalfWidth(250) : 0;
    const isMainChannel = hw > 0 && Math.abs(z - chCenter) < hw + 10;

    if (!isMainChannel) {
      const landW = maxX - cx;
      add(cx + landW / 2, z, -11, landW, stepZ + 0.4, 11, "#d5d3ba");
      // Concrete seawall / riprap quay edge facing the open ocean
      add(cx + 3, z, -7, 8, stepZ + 0.4, 7.6, "#889191");
      if (rand() < 0.35) {
        add(cx - 2, z, -5.8, 5, 5, 2.4, "#727875", tree);
      }
      // Subtle white ocean surf along the seawall
      if (rand() < 0.65) {
        add(cx - 8 - rand() * 8, z, -5.75, 2.4, rand() * 10 + 4, 0.25, "#cdecf7");
      }
    } else {
      // Only fill land east of the upstream dam? No, estuary continues east to reservoir
      // Keep north & south banks solid along the channel (drawn below)
    }
  }

  // Exact estuary north/south banks inside the harbour corridor (x from coastX..maxX)
  const bankStep = expanded ? 10 : 6;
  for (let x = Math.max(minX, expanded ? 108 : 165); x < maxX; x += bankStep) {
    const cz = estuaryZ(x);
    const hw = estuaryHalfWidth(x);
    const nEdge = cz - hw;
    const sEdge = cz + hw;
    // Fill north lip above channel
    if (nEdge > 315) {
      add(x, (310 + nEdge) / 2, -11, bankStep + 0.3, Math.max(2, nEdge - 310), 11, "#d5d3ba");
      add(x, nEdge - 2, -7, bankStep + 0.3, 6, 7.7, "#858f91");
    }
    // Fill south lip below channel
    if (sEdge < 475) {
      add(x, (480 + sEdge) / 2, -11, bankStep + 0.3, Math.max(2, 480 - sEdge), 11, "#d5d3ba");
      add(x, sEdge + 2, -7, bankStep + 0.3, 6, 7.7, "#858f91");
    }
  }

  // Long sweeping ROCKY BREAKWATERS extending into the open ocean to shelter the port!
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
        const px = a[0] + (b[0] - a[0]) * t;
        const pz = a[1] + (b[1] - a[1]) * t;
        add(px, pz, -5.5, 11, 10, 6.2, "#909996", tree, rand());
      }
    }
  }

  // Ocean Shipping Buoys & Marker Posts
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

  // Open-ocean offshore island (adds depth across the ~33% sea expanse!)
  if (expanded) {
    add(-135, 130, -7, 74, 54, 11, "#7c857d", tree);
    add(-135, 130, 3, 52, 38, 5, "#6b8f5c", tree);
    plant(-145, 125, 1.1);
    plant(-122, 136, 0.9);
    // Secondary rocky reef near southern shipping lane
    add(-120, 690, -7, 86, 62, 10, "#757f7a", tree);
    add(-120, 690, 2, 60, 42, 4.5, "#749664", tree);
    plant(-130, 682, 1.0);
    plant(-108, 698, 0.85);
  }

  // Animated CARGO SHIPS, CONTAINER BARGES & TRAWLERS actively traveling on the sea & into port!
  const movingVessels: MovingVessel[] = [];
  function createVessel(
    len: number,
    width: number,
    hullColor: string,
    cargo: boolean,
    curvePts: Pt[],
    speed: number,
    offset: number,
  ) {
    const vGroup = new T.Group();
    const hull = new T.Mesh(
      new T.BoxGeometry(width, 4.8, len),
      new T.MeshStandardMaterial({ color: hullColor, roughness: 0.55 }),
    );
    hull.position.set(0, 2.2, 0);
    hull.castShadow = true;
    vGroup.add(hull);
    // Tapered bow
    const bow = new T.Mesh(
      new T.ConeGeometry(width * 0.52, len * 0.24, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2),
      new T.MeshStandardMaterial({ color: hullColor, roughness: 0.55 }),
    );
    bow.position.set(0, 2.4, len * 0.58);
    vGroup.add(bow);
    // White wheelhouse cabin
    const cabin = new T.Mesh(
      new T.BoxGeometry(width * 0.78, 8.2, len * 0.22),
      new T.MeshStandardMaterial({ color: "#f2f6f7", roughness: 0.4 }),
    );
    cabin.position.set(0, 8.2, -len * 0.28);
    vGroup.add(cabin);
    const bridgeWin = new T.Mesh(
      new T.BoxGeometry(width * 0.72, 2.1, len * 0.08),
      new T.MeshStandardMaterial({ color: "#2b4757" }),
    );
    bridgeWin.position.set(0, 10.6, -len * 0.2);
    vGroup.add(bridgeWin);
    if (cargo) {
      for (let c = 0; c < 3; c++) {
        const cont = new T.Mesh(
          new T.BoxGeometry(width * 0.78, 4.2, len * 0.17),
          new T.MeshStandardMaterial({ color: containerColors[(c + Math.floor(offset * 10)) % containerColors.length] }),
        );
        cont.position.set(0, 6.7, len * (-0.02 + c * 0.19));
        vGroup.add(cont);
      }
    }
    // White wake behind vessel
    const wake = new T.Mesh(
      new T.PlaneGeometry(width * 0.9, len * 0.65).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: "#d6f2fa", transparent: true, opacity: 0.42 }),
    );
    wake.position.set(0, 0.35, -len * 0.78);
    vGroup.add(wake);

    vGroup.position.y = -5.9;
    group.add(vGroup);
    const curve = new T.CatmullRomCurve3(
      curvePts.map(([px, pz]) => new T.Vector3(px, -5.9, pz)),
      false,
      "catmullrom",
      0.35,
    );
    movingVessels.push({ group: vGroup, curve, speed, offset });
  }

  // Open-ocean freight corridor heading North <-> South (~30% sea side)
  createVessel(
    56,
    14,
    "#8e3026",
    true,
    expanded
      ? [[-160, 820], [-115, 580], [-85, 360], [-75, 110], [-100, -110]]
      : [[102, 595], [108, 420], [104, 240], [108, 125]],
    0.045,
    0.1,
  );
  createVessel(
    46,
    12,
    "#26526b",
    true,
    expanded
      ? [[-45, -100], [-30, 140], [-42, 390], [-52, 620], [-65, 830]]
      : [[126, 120], [128, 290], [122, 460], [125, 598]],
    0.052,
    0.45,
  );
  // Inbound/outbound container ship entering harbour mouth toward W2 port cranes
  createVessel(
    42,
    11,
    "#336e5d",
    true,
    expanded
      ? [[-185, 420], [-95, 405], [15, 398], [135, 385], [220, 380], [135, 395], [-10, 412], [-185, 430]]
      : [[108, 404], [155, 392], [220, 382], [155, 398], [108, 412]],
    0.036,
    0.22,
  );
  // Fishing trawler circling south of lighthouse to W3 jetties
  createVessel(
    22,
    7.5,
    "#d49438",
    false,
    expanded
      ? [[-155, 620], [-65, 560], [45, 520], [92, 495], [20, 560], [-85, 645], [-155, 620]]
      : [[108, 550], [132, 515], [155, 478], [135, 528], [108, 560]],
    0.068,
    0.7,
  );
  // Second trawler near northern creek approach
  createVessel(
    20,
    7,
    "#e6edf0",
    false,
    expanded
      ? [[-165, 210], [-75, 240], [35, 265], [75, 285], [0, 225], [-105, 190], [-165, 210]]
      : [[108, 220], [135, 255], [155, 290], [132, 240], [108, 220]],
    0.062,
    0.35,
  );

  // Port piers extending westward from W2 and W3 RIGHT into the ocean/harbour!
  for (const pz of [250, 295]) {
    add(expanded ? 92 : 148, pz, -2, expanded ? 48 : 34, 16, 2.5, "#9ea4a4");
    gantryCrane(expanded ? 86 : 146, pz, 0);
  }
  // Container yard stacks right at the quayside offloading goods onto land!
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const x = 132 + col * 18;
      const z = 236 + row * 19;
      const stackH = 1 + Math.floor(rand() * 3);
      for (let s = 0; s < stackH; s++) {
        add(x, z, s * 4.2, 14, 7, 4, pick(containerColors), box, 0, 1);
      }
    }
  }
  // W2 port gantry cranes facing the main shipping estuary
  gantryCrane(175, 344, 1);
  gantryCrane(215, 340, 1);

  // W3 Fishing Harbour piers & moored trawlers along the south bank
  for (const jx of [142, 178, 214]) {
    const jz = estuaryZ(jx) + estuaryHalfWidth(jx) - 10;
    add(jx, jz, -2, 6, 30, 2.2, "#8f7153");
  }

  // Lots anchored inside identical ward zones (east of coastlineX!)
  const lots: [number, number, number, number, number][] = [
    [130, 275, 122, 150, 4],
    [130, 216, 176, 210, 4],
    [268, 325, 179, 219, 4],
    [186, 224, 229, 315, 1],
    [270, 311, 285, 344, 1],
    [358, 472, 180, 249, 0],
    [360, 469, 266, 329, 0],
    [373, 461, 354, 370, 0],
    [502, 556, 279, 334, 5],
    [586, 647, 228, 319, 5],
    [363, 474, 120, 152, 5],
    [576, 655, 127, 205, 5],
    [130, 218, 456, 505, 2],
    [132, 221, 535, 586, 2],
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
    const step = i === 1 ? 26 : i === 3 ? 27 : i === 2 ? 22 : i === 0 ? 14 : 17;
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
          add(x, z, 0, u - 4, v - 5, 13, "#d2dade", box, 0, 1);
          add(x, z, 13, u - 2, v - 3, 3.8, "#476978", spire);
        } else if (i === 2) {
          add(x, z, 0, u - 3, v - 5, 8.5, "#e7e4db", box, 0, 2);
          add(x, z, 8.5, u - 1, v - 3, 4.2, pick(["#3b6f85", "#c46c47"]), spire);
        } else if (i === 4) {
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

  // W4 Maritime University + navigation dome
  add(426, 486, 0, 82, 57, 0.5, "#87ab8d");
  for (const x of [394, 458]) coastalBuilding(x, 485, 14, 50, 14, 3, 0.1);
  coastalBuilding(426, 466, 51, 16, 17, 3, 0.1);
  add(426, 466, 18, 16, 16, 9, "#eef4f5", round);
  add(426, 466, 27, 15, 15, 6, "#2c5f78", spire);

  // W1 Harbour Market arch
  for (const x of [396, 416, 436]) {
    const h = x === 416 ? 34 : 25;
    add(x, 256, 0, 18, 13, h, "#e5ecec");
    add(x, 256, h, 16, 15, 8, "#2d6075", spire);
    add(x, 256, h + 7, 1, 1, 5, "#d8a84a");
  }

  // W5 Sea Breakwaters shielding the creek homes
  add(156, 198, -2, 70, 8, 6.5, "#7f8786");
  add(258, 196, -2, 86, 8, 6.5, "#7f8786");

  // Upstream Concrete Gravity Dam + Spillway on east end (x=668, clear of Site B ROW)
  const damZ = estuaryZ(668);
  add(668, damZ, -10, 16, 92, 34, "#b8bebd");
  add(668, damZ, 23, 20, 92, 3.5, "#d9dede");
  for (const dz of [-24, -8, 8, 24]) {
    add(660, damZ + dz, -5, 4, 10, 26, "#468eae");
    add(655, damZ + dz, -5.8, 11, 10, 1.5, "#cdebf7");
  }

  // Striped Coastal Lighthouse on the northern breakwater tip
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
  beamGroup.add(
    new T.Mesh(
      beamGeo,
      new T.MeshBasicMaterial({
        color: "#fff0a6",
        transparent: true,
        opacity: 0.24,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  group.add(beamGroup);

  // Inland coastal township blocks stretching across the eastern expanded land (X: 690..980, Z: -130..850)
  if (expanded) {
    for (const [x1, x2, z1, z2] of [
      [190, 560, -110, 75],
      [660, 950, -110, 80],
      [720, 960, 120, 325],
      [720, 960, 455, 610],
      [660, 950, 650, 820],
      [190, 580, 645, 820],
    ]) {
      const step = 36;
      const nx = Math.max(1, Math.floor((x2 - x1) / step));
      const nz = Math.max(1, Math.floor((z2 - z1) / step));
      const u = (x2 - x1) / nx;
      const v = (z2 - z1) / nz;
      for (let a = 0; a < nx; a++) {
        for (let b = 0; b < nz; b++) {
          const x = x1 + (a + 0.5) * u;
          const z = z1 + (b + 0.5) * v;
          if (rand() < 0.28) {
            plant(x, z, 0.92);
            continue;
          }
          coastalBuilding(x, z, u - 8, v - 8, 10 + Math.floor(rand() * 3) * 4, -1, 0.55);
        }
      }
    }
    // Inland connector roads to the east & north/south
    road([[666, 520], [975, 520]], 8, "#e3e4df", "#6c7578", "#f1ead0");
    road([[577, -125], [577, 136]], 7, "#e3e4df", "#6c7578", "#f1ead0");
    road([[480, 520], [480, 845]], 7, "#e3e4df", "#6c7578", "#f1ead0");
    road([[340, -125], [340, 120]], 7, "#e3e4df", "#6c7578", "#f1ead0");
    road([[240, 595], [240, 845]], 7, "#e3e4df", "#6c7578", "#f1ead0");
    // Inland freight rail continuation north/south
    for (let z = EXP_MIN_Z + 8; z < 113; z += 7) add(615, z, 0, 12, 2, 0.9, "#736b64");
    for (let z = 607; z < EXP_MAX_Z - 8; z += 7) add(615, z, 0, 12, 2, 0.9, "#736b64");
    add(612, -14, 0.85, 1, 254, 0.5, "#4d5254");
    add(618, -14, 0.85, 1, 254, 0.5, "#4d5254");
    add(612, 734, 0.85, 1, 254, 0.5, "#4d5254");
    add(618, 734, 0.85, 1, 254, 0.5, "#4d5254");
  }

  // Exact core road graph matching fixed coordinates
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

  // Existing crossings across estuary (W1/W4/W6)
  for (const x of [360, 480, 577]) {
    const z = estuaryZ(x);
    for (let j = -1; j <= 1; j++) add(x, z + j * 21, -8, 13, 4, 8, "#8e9694");
    for (const dx of [-6, 6]) add(x + dx, z, 1, 1, 76, 1.45, "#e2dfd5");
  }

  // Railway corridor (aligns with fixed Site B agency polygon)
  for (let z = 113; z < 607; z += 5) add(615, z, 0, 12, 2, 0.9, "#736b64");
  for (const x of [612, 618]) add(x, 360, 0.85, 1, 498, 0.5, "#4d5254");
  for (let j = 0; j < 6; j++) {
    add(615, 330 + j * 19, 1.4, 9, 17, 6, "#2c6480");
    add(615, 330 + j * 19, 7.4, 9, 17, 1, "#dce6e8");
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
        amp: 0.9,
        freq: 0.0022,
        bobAmp: 0.45,
        bobFreq: 0.0024,
      },
    ],
    detailObjects,
    animate(tMs) {
      beamGroup.rotation.y = (tMs * 0.00085) % (Math.PI * 2);
      for (const v of movingVessels) {
        const u = ((tMs * 0.001 * v.speed + v.offset) % 1 + 1) % 1;
        const pos = v.curve.getPointAt(u);
        const dir = v.curve.getTangentAt(u);
        v.group.position.set(
          pos.x,
          pos.y + Math.sin(tMs * 0.003 + v.offset * 10) * 0.35,
          pos.z,
        );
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
