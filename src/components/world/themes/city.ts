import * as T from "three";
import { centers, names, paths, river, type Pt } from "../plan";
import { createBuilder } from "./helpers";
import { buildOuterRing, EXP_CENTER_X, EXP_DEPTH, EXP_WIDTH } from "./surround";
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

export const cityMeta: ThemeMeta = {
  id: "city",
  name: "City",
  subtitle: "Malwa-Nagar · River Basin",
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
  const { rand, pick, box, round, tree, spire, add, line, flushBatches } =
    createBuilder(25);
  const detailObjects: T.Object3D[] = [];

  function plant(x: number, z: number, k = 1) {
    const h = (8 + rand() * 9) * k;
    add(x, z, 0, 1.6, 1.6, h * 0.7, "#846043");
    add(
      x,
      z,
      h * 0.27,
      h * 0.68,
      h * 0.68,
      h * 0.85,
      pick(leaf),
      tree,
      rand() * 3,
    );
  }

  // Carved sandstone plinth and two embankments
  add(390, 360, -27, 600, 500, 16, "#b09876");
  add(390, 360, -12, 600, 500, 5, "#4a999c");
  for (let x = 92.5; x < 690; x += 5) {
    const z = river(x),
      b = z - 33,
      d = z + 33;
    add(x, (110 + b) / 2, -11, 5, b - 110, 11, "#d5ceaf");
    add(x, (610 + d) / 2, -11, 5, 610 - d, 11, "#d5ceaf");
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++)
        add(x, z + side * (27 + j * 2), -8, 5, 3, 3 + j * 1.6, "#cbb99a");
      if (rand() < 0.4) plant(x, z + side * 39, 0.68);
    }
    if (rand() < 0.65)
      add(x, z + rand() * 38 - 19, -5.9, rand() * 10 + 2, 0.64, 0.3, "#a3d4ce");
  }

  const waterways = new T.Mesh(
    new T.PlaneGeometry(expanded ? EXP_WIDTH : 600, expanded ? 220 : 140, expanded ? 120 : 100, 12).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({
      color: "#519fa5",
      roughness: 0.36,
      transparent: true,
      opacity: 0.78,
    }),
  );
  waterways.position.set(EXP_CENTER_X, -6, 389);
  group.add(waterways);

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

  function home(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    i: number,
  ) {
    const c = pick(clay),
      top = rand() < 0.24;
    add(x, z, 0, w, d, h, c, box, 0, i);
    add(x, z, h, w + 0.9, d + 0.9, 1.1, top ? pick(roof) : "#f5e5c9");
    if (top) add(x, z, h + 1, w, d, 5, pick(roof), spire);
    else {
      add(x, z, h + 1, w * 0.8, d * 0.82, 0.35, "#cbbba6");
      if (rand() < 0.58)
        add(x - w * 0.22, z, h + 1, 3.4, 3.4, 3, "#6d7471", round);
    }
    for (let y = 3; y < h - 1; y += 5) {
      for (let t = -0.24; t < 0.3; t += 0.47)
        add(x + t * w, z + d / 2, y, w * 0.22, 0.3, 2.5, "#65584c");
      add(x + w / 2, z, y, 0.3, d * 0.6, 2.2, "#726659");
    }
    if (i === 0)
      add(
        x,
        z + d / 2 + 1,
        4,
        w,
        3,
        0.8,
        pick(["#a24a32", "#41645e", "#bd8632"]),
      );
  }

  for (const [x1, x2, z1, z2, i] of lots) {
    add(
      (x1 + x2) / 2,
      (z1 + z2) / 2,
      0,
      x2 - x1 + 4,
      z2 - z1 + 4,
      0.28,
      i === 3 ? "#a7b573" : "#c6bda5",
    );
    const step = i === 1 ? 30 : i === 3 ? 27 : i === 2 ? 25 : i === 0 ? 13 : 16;
    const nx = Math.max(1, Math.floor((x2 - x1) / step)),
      nz = Math.max(1, Math.floor((z2 - z1) / step)),
      u = (x2 - x1) / nx,
      v = (z2 - z1) / nz;
    for (let a = 0; a < nx; a++)
      for (let b = 0; b < nz; b++) {
        const x = x1 + (a + 0.5) * u,
          z = z1 + (b + 0.5) * v;
        if (rand() < (i === 0 ? 0.05 : 0.17)) {
          plant(x, z);
          continue;
        }
        if (i === 1 || i === 2) {
          const h = i === 1 ? 14 : 9;
          add(x, z, 0, u - 4, v - 6, h, "#e5dcca", box, 0, i);
          add(
            x,
            z,
            h,
            u - 2,
            v - 4,
            4,
            i === 1 ? "#738891" : pick(roof),
            spire,
          );
          add(x, z + v / 2 - 3, 1, u * 0.58, 0.8, h * 0.67, "#585e59");
        } else
          home(
            x,
            z,
            u - 2 - rand() * 2,
            v - 3 - rand() * 2,
            (i === 5 ? 16 : i === 4 ? 6 : 12) + Math.floor(rand() * 4) * 4,
            i,
          );
      }
  }

  // Boiler stacks, grain elevators and loading platforms
  for (let j = 0; j < 3; j++) {
    const x = 126 + j * 15;
    add(x, 223, 0, 7, 7, 41, "#b4583e", round);
    for (let k = 0; k < 3; k++)
      add(x, 223, 26 + k * 5, 7.3, 7.3, 2, "#eee3ce", round);
  }
  for (let j = 0; j < 5; j++) {
    const x = 270 + j * 16;
    add(x, 488, 0, 14, 14, 23, "#bcbcb0", round);
    add(x, 488, 23, 14, 14, 3, "#73868a", round);
  }
  for (let j = 0; j < 14; j++)
    add(120 + j * 7, 514, 0, 6, 6, 5, pick(roof), spire);

  // Courtyard university
  add(426, 486, 0, 82, 57, 0.5, "#9cae64");
  for (const x of [394, 458]) home(x, 485, 14, 50, 14, 3);
  home(426, 466, 51, 16, 17, 3);
  for (let j = 0; j < 7; j++)
    add(405 + j * 7, 477, 0, 2.8, 3, 14, "#fff2db", round);
  add(426, 477, 14, 49, 9, 2, "#f5d9ac");
  for (let j = 0; j < 6; j++) plant(404 + 9 * j, 507, 0.7);

  // Bazaar gateway with chhatris
  for (const x of [396, 416, 436]) {
    const h = x === 416 ? 40 : 29;
    add(x, 256, 0, 18, 13, h, "#d68952");
    for (let k = 0; k < h; k += 7) {
      add(x, 256, k, 20, 15, 1, "#ffdc9c");
      for (let a = -1; a < 2; a++)
        add(x + a * 5, 262.7, k + 2, 2.8, 1, 4, "#634936");
    }
    add(x, 256, h, 16, 15, 10, "#ab4b29", spire);
    add(x, 256, h + 9, 1, 1, 5, "#cca253");
  }

  for (let x = 110; x < 660; x += 13) {
    plant(x, 601, 0.85);
    if (x > 380) plant(x, 113, 0.75);
  }
  for (let z = 125; z < 595; z += 14) {
    if (Math.abs(z - river(670)) > 42) {
      plant(671, z);
      plant(99, z, 0.85);
    }
  }

  // Streets, parapets, rail and dashed lane markings
  function road(ps: Pt[], width: number) {
    for (let i = 1; i < ps.length; i++) {
      const a = ps[i - 1],
        b = ps[i],
        d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      line(a, b, 0.3, width + 3, 0.52, "#eee1cb");
      line(a, b, 0.84, width, 0.4, "#777973");
      const at = (k: number): Pt => [
        a[0] + ((b[0] - a[0]) * k) / d,
        a[1] + ((b[1] - a[1]) * k) / d,
      ];
      for (let k = 1; k < d - 3; k += 9)
        line(at(k), at(k + 3), 1.26, 0.62, 0.09, "#f3e4b5");
      add(...a, 0.35, width, width, 0.87, "#777973", round);
    }
  }
  for (const ps of [
    [
      [99, 260],
      [230, 260],
    ],
    [
      [100, 520],
      [240, 520],
    ],
    [
      [480, 520],
      [666, 520],
    ],
    [
      [110, 165],
      [250, 165],
    ],
    [
      [480, 170],
      [480, 342],
    ],
    [
      [110, 220],
      [315, 220],
    ],
    [
      [349, 256],
      [390, 256],
    ],
    [
      [445, 256],
      [559, 256],
    ],
    [
      [577, 136],
      [577, 260],
    ],
  ] as Pt[][])
    road(ps, 6);
  const routes = Object.entries(paths).slice(0, -1);
  for (const [, ps] of routes) road(ps, 11);

  for (const x of [360, 480, 577]) {
    const z = river(x);
    for (let j = -1; j <= 1; j++) {
      add(x, z + j * 21, -8, 13, 4, 8, "#ae9777");
    }
    for (const dx of [-6, 6]) add(x + dx, z, 1, 1, 73, 1.45, "#dfc292");
  }

  for (let z = 113; z < 607; z += 5) add(615, z, 0, 12, 2, 0.9, "#876d54");
  for (const x of [612, 618]) add(x, 360, 0.85, 1, 498, 0.5, "#5c554d");
  for (let j = 0; j < 6; j++) {
    add(615, 330 + j * 19, 1.4, 9, 17, 6, "#9d4a34");
    add(615, 330 + j * 19, 7.4, 9, 17, 1, "#e1c69e");
  }

  // Shade avenues, parks and the station plaza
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
    for (let i = 0; i < Math.floor((w * d) / 82); i++)
      plant(
        x + (rand() - 0.5) * w,
        z + (rand() - 0.5) * d,
        rand() * 0.6 + 0.65,
      );
  }
  for (let i = 0; i < 15; i++) {
    plant(349, 177 + i * 10, 0.76);
    plant(469, 177 + i * 10, 0.7);
    plant(587, 286 + i * 8, 0.68);
  }
  for (let i = 0; i < 9; i++) {
    plant(270 + i * 10, 532, 0.7);
    plant(501 + i * 9, 355, 0.72);
  }
  for (let j = 0; j < 8; j++) {
    add(627, 246 + j * 14, 0, 14, 13, 6, "#cd9169");
    add(627, 246 + j * 14, 6, 16, 14, 3, "#897565", spire);
  }

  if (expanded) {
    buildOuterRing({
      style: "city",
      waterZ: river,
      waterHalfWidth: () => 33,
      rand,
      pick,
      box,
      round,
      tree,
      spire,
      add,
      road: (ps, w, curb, asphalt, dash) => {
        for (let i = 1; i < ps.length; i++) {
          const a = ps[i - 1],
            b = ps[i],
            d = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (d < 0.01) continue;
          line(a, b, 0.3, w + 3, 0.52, curb ?? "#eee1cb");
          line(a, b, 0.84, w, 0.4, asphalt ?? "#777973");
          const at = (k: number): Pt => [
            a[0] + ((b[0] - a[0]) * k) / d,
            a[1] + ((b[1] - a[1]) * k) / d,
          ];
          for (let k = 1; k < d - 3; k += 12)
            line(at(k), at(k + 4), 1.26, 0.62, 0.09, dash ?? "#f3e4b5");
        }
      },
    });
  }

  const meshes = flushBatches(group, [box, tree, round, spire], detailObjects);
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
