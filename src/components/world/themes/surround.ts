import type { Pt } from "../plan";
import type { Batch } from "./types";

/** Exact 4x world bounds (2x each side around core [90..690] x [110..610]) */
export const CORE_MIN_X = 90;
export const CORE_MAX_X = 690;
export const CORE_MIN_Z = 110;
export const CORE_MAX_Z = 610;
export const EXP_MIN_X = -210;
export const EXP_MAX_X = 990;
export const EXP_MIN_Z = -140;
export const EXP_MAX_Z = 860;
export const EXP_CENTER_X = 390;
export const EXP_CENTER_Z = 360;
export const EXP_WIDTH = 1200;
export const EXP_DEPTH = 1000;

export interface SurroundOptions {
  style: "city" | "coastal" | "beach" | "mountain";
  waterZ: (x: number) => number;
  waterHalfWidth: (x: number) => number;
  rand: () => number;
  pick: <A>(a: A[]) => A;
  box: Batch;
  round: Batch;
  tree: Batch;
  spire: Batch;
  add: (
    x: number,
    z: number,
    y: number,
    w: number,
    d: number,
    h: number,
    c: string,
    b?: Batch,
    angle?: number,
    ward?: number,
    rotX?: number,
    rotZ?: number,
  ) => void;
  road: (
    ps: Pt[],
    width: number,
    curb?: string,
    asphalt?: string,
    dash?: string,
  ) => void;
}

const PALETTES = {
  city: {
    plinthSide: "#b09876",
    seabed: "#4a999c",
    land: "#d5ceaf",
    bank: "#cbb99a",
    foam: "#a3d4ce",
    wall: ["#e7c59d", "#dbc3a0", "#f4dfc4", "#c49474", "#e8dabd"],
    roof: ["#be6842", "#ab5535", "#cf7950", "#8e6a50"],
    leaf: ["#698341", "#758d4f", "#93a756", "#587543"],
    trunk: "#846043",
    curb: "#eee1cb",
    asphalt: "#777973",
    dash: "#f3e4b5",
    railTie: "#876d54",
    railTrack: "#5c554d",
    park: "#a0b475",
    fieldA: "#bcc47a",
    fieldB: "#a5b568",
  },
  coastal: {
    plinthSide: "#7c8885",
    seabed: "#235f75",
    land: "#d5d3ba",
    bank: "#8d938e",
    foam: "#bfe6f2",
    wall: ["#e8ecee", "#dde5e7", "#f1efe8", "#cfe0e4", "#e6dfd1"],
    roof: ["#2f6174", "#b85f42", "#47788a", "#c87b55"],
    leaf: ["#4f7848", "#5f8a52", "#789a5c", "#3f6a45"],
    trunk: "#755a44",
    curb: "#e3e4df",
    asphalt: "#6c7578",
    dash: "#f1ead0",
    railTie: "#736b64",
    railTrack: "#4d5254",
    park: "#93b08b",
    fieldA: "#b9c49d",
    fieldB: "#9bb398",
  },
  beach: {
    plinthSide: "#ccb081",
    seabed: "#2b94a6",
    land: "#eedcb4",
    bank: "#f4e6c6",
    foam: "#e8f9fa",
    wall: ["#fffbf2", "#f7ede0", "#e6f2f0", "#faebd9"],
    roof: ["#2ba3a8", "#ea7a57", "#3f87a8", "#f0b443"],
    leaf: ["#4d8a47", "#5ea352", "#75b359", "#3d7a40"],
    trunk: "#a3815a",
    curb: "#f5ecd6",
    asphalt: "#8c897e",
    dash: "#fffaf0",
    railTie: "#a39175",
    railTrack: "#6b665d",
    park: "#b5cfb0",
    fieldA: "#e6d8aa",
    fieldB: "#d4c89b",
  },
  mountain: {
    plinthSide: "#5e635f",
    seabed: "#1f5a78",
    land: "#8f9e73",
    bank: "#767a73",
    foam: "#d8f2fa",
    wall: ["#dcd5c9", "#cfc6b6", "#e6dfd2", "#c8bfb0"],
    roof: ["#4f5d61", "#6c4b39", "#5c676b", "#824933"],
    leaf: ["#2e523a", "#3a6342", "#264733", "#46704b"],
    trunk: "#5c4534",
    curb: "#b8b0a0",
    asphalt: "#656662",
    dash: "#e8dfb9",
    railTie: "#6e5d4d",
    railTrack: "#4e4d4b",
    park: "#7a9458",
    fieldA: "#7b9158",
    fieldB: "#68824d",
  },
};

/**
 * Adds a seamless 4x outer ring around the unchanged [90..690] x [110..610] core.
 * Never modifies or moves any ward centroid, road graph edge, bridge, or agency polygon.
 */
export function buildOuterRing(opts: SurroundOptions) {
  const p = PALETTES[opts.style];
  const { add, rand, pick, box, round, tree, spire, waterZ, waterHalfWidth, road } = opts;
  const isMountain = opts.style === "mountain";
  const isBeach = opts.style === "beach";
  const isCoastal = opts.style === "coastal";

  const plinthTop = -11;
  const waterY = isMountain ? -7 : -6;
  const stepX = 10;

  // Extended plinth skirt & outer waterbed (sits slightly below core so zero z-fighting)
  // West slab: [-210..90], Z: [-140..860]
  add(-60, EXP_CENTER_Z, -27.2, 300, EXP_DEPTH, 16, p.plinthSide);
  add(-60, EXP_CENTER_Z, -12.2, 300, EXP_DEPTH, 5, p.seabed);
  // East slab: [690..990], Z: [-140..860]
  add(840, EXP_CENTER_Z, -27.2, 300, EXP_DEPTH, 16, p.plinthSide);
  add(840, EXP_CENTER_Z, -12.2, 300, EXP_DEPTH, 5, p.seabed);
  // North slab: [90..690], Z: [-140..110]
  add(390, -15, -27.2, 600, 250, 16, p.plinthSide);
  add(390, -15, plinthTop, 600, 250, 11, p.land);
  // South slab: [90..690], Z: [610..860]
  add(390, 735, -27.2, 600, 250, 16, p.plinthSide);
  add(390, 735, plinthTop, 600, 250, 11, p.land);

  // West & East water-carved banks extending the river/estuary/gorge/channel
  for (const [xStart, xEnd] of [
    [EXP_MIN_X + stepX / 2, CORE_MIN_X],
    [CORE_MAX_X + stepX / 2, EXP_MAX_X],
  ]) {
    for (let x = xStart; x < xEnd; x += stepX) {
      const z = waterZ(x);
      // For coastal west sea mouth, flare into open ocean
      const flare = isCoastal && x < 50 ? Math.min(180, (50 - x) * 0.72) : 0;
      const hw = waterHalfWidth(x) + flare;
      const northBottom = Math.max(EXP_MIN_Z, z - hw);
      const southTop = Math.min(EXP_MAX_Z, z + hw);
      if (northBottom > EXP_MIN_Z + 4) {
        add(x, (EXP_MIN_Z + northBottom) / 2, plinthTop, stepX, northBottom - EXP_MIN_Z, 11, p.land);
        add(x, northBottom - 2, waterY - 1, stepX, 6, 7, p.bank);
      }
      if (EXP_MAX_Z > southTop + 4) {
        add(x, (EXP_MAX_Z + southTop) / 2, plinthTop, stepX, EXP_MAX_Z - southTop, 11, p.land);
        add(x, southTop + 2, waterY - 1, stepX, 6, 7, p.bank);
      }
      if (rand() < 0.55) {
        add(x, z + (rand() - 0.5) * Math.min(80, hw), waterY + 0.15, rand() * 14 + 4, 0.9, 0.3, p.foam);
      }
    }
  }

  function plantOuter(x: number, z: number, k = 1) {
    if (isMountain) {
      const h = (14 + rand() * 14) * k;
      add(x, z, 0, 1.5 * k, 1.5 * k, h * 0.34, p.trunk, round);
      add(x, z, h * 0.22, h * 0.52, h * 0.52, h * 0.5, pick(p.leaf), spire);
      add(x, z, h * 0.5, h * 0.36, h * 0.36, h * 0.44, pick(p.leaf), spire);
    } else if (isBeach) {
      const h = (12 + rand() * 8) * k;
      add(x, z, 0, 1.2 * k, 1.2 * k, h * 0.72, p.trunk, round);
      add(x, z, h * 0.66, 6 * k, 6 * k, 3.2 * k, pick(p.leaf), tree);
    } else {
      const h = (10 + rand() * 9) * k;
      add(x, z, 0, 1.6, 1.6, h * 0.66, p.trunk);
      add(x, z, h * 0.3, h * 0.68, h * 0.68, h * 0.8, pick(p.leaf), tree, rand() * 3);
    }
  }

  // Continuation approach roads extending straight outward from core edges
  const outerRoads: Pt[][] = [
    [[EXP_MIN_X + 10, 260], [CORE_MIN_X + 9, 260]],
    [[EXP_MIN_X + 10, 520], [CORE_MIN_X + 10, 520]],
    [[CORE_MAX_X - 24, 520], [EXP_MAX_X - 10, 520]],
    [[EXP_MIN_X + 10, 165], [CORE_MIN_X + 20, 165]],
    [[577, EXP_MIN_Z + 10], [577, CORE_MIN_Z + 26]],
    [[480, CORE_MAX_Z - 90], [480, EXP_MAX_Z - 10]],
    [[340, EXP_MIN_Z + 10], [340, CORE_MIN_Z + 10]],
    [[240, CORE_MAX_Z - 20], [240, EXP_MAX_Z - 10]],
  ];
  // For coastal west sea mouth skip road across ocean
  for (const seg of outerRoads) {
    if (isCoastal && seg[0][0] < 0 && seg[0][1] > 280 && seg[0][1] < 480) continue;
    road(seg, 7, p.curb, p.asphalt, p.dash);
  }

  // Continue railway north and south along x=615 (aligned with core rail corridor)
  for (let z = EXP_MIN_Z + 6; z < CORE_MIN_Z + 3; z += 7) {
    add(615, z, 0, 12, 2, 0.9, p.railTie);
  }
  for (let z = CORE_MAX_Z - 3; z < EXP_MAX_Z - 6; z += 7) {
    add(615, z, 0, 12, 2, 0.9, p.railTie);
  }
  add(612, -14, 0.85, 1, 250, 0.5, p.railTrack);
  add(618, -14, 0.85, 1, 250, 0.5, p.railTrack);
  add(612, 734, 0.85, 1, 250, 0.5, p.railTrack);
  add(618, 734, 0.85, 1, 250, 0.5, p.railTrack);

  // Outer peri-urban / regional blocks in 4 bands matching exact visual density
  const outerLots: Array<[number, number, number, number, "urban" | "green" | "field"]> = [
    // North band
    [-160, 40, -110, 70, isMountain ? "green" : "field"],
    [110, 310, -100, 60, "field"],
    [370, 540, -100, 65, "urban"],
    [650, 930, -100, 75, isMountain ? "green" : "urban"],
    // South band
    [-160, 50, 650, 815, "field"],
    [120, 210, 650, 810, "urban"],
    [275, 445, 650, 815, "green"],
    [515, 595, 650, 810, "urban"],
    [650, 930, 650, 815, isMountain ? "green" : "urban"],
    // East band
    [735, 950, 120, 320, "urban"],
    [735, 950, 455, 600, "urban"],
    // West band (avoiding river/estuary mouth)
    [-175, 55, 110, 240, isCoastal ? "green" : "urban"],
    [-175, 55, 540, 620, "urban"],
  ];

  for (const [x1, x2, z1, z2, kind] of outerLots) {
    if (kind === "field") {
      // Agricultural plots / meadows / dunes
      add(
        (x1 + x2) / 2,
        (z1 + z2) / 2,
        0,
        x2 - x1,
        z2 - z1,
        0.24,
        rand() < 0.5 ? p.fieldA : p.fieldB,
      );
      for (let x = x1 + 20; x < x2 - 10; x += 38) {
        for (let z = z1 + 20; z < z2 - 10; z += 36) {
          if (rand() < 0.4) plantOuter(x + (rand() - 0.5) * 14, z + (rand() - 0.5) * 14, 0.9);
          else if (!isMountain && rand() < 0.35) {
            add(x, z, 0, 16, 12, 6, pick(p.wall));
            add(x, z, 6, 18, 14, 3.5, pick(p.roof), spire);
          }
        }
      }
      continue;
    }

    if (kind === "green") {
      add((x1 + x2) / 2, (z1 + z2) / 2, 0, x2 - x1, z2 - z1, 0.25, p.park);
      const count = Math.floor(((x2 - x1) * (z2 - z1)) / 900);
      for (let i = 0; i < count; i++) {
        const px = x1 + 12 + rand() * (x2 - x1 - 24);
        const pz = z1 + 12 + rand() * (z2 - z1 - 24);
        plantOuter(px, pz, 0.8 + rand() * 0.5);
      }
      continue;
    }

    // Outer urban/satellite settlements (un-tinted regional context)
    add((x1 + x2) / 2, (z1 + z2) / 2, 0, x2 - x1, z2 - z1, 0.26, p.land);
    const step = isBeach ? 34 : isMountain ? 36 : 30;
    const nx = Math.max(1, Math.floor((x2 - x1) / step));
    const nz = Math.max(1, Math.floor((z2 - z1) / step));
    const u = (x2 - x1) / nx;
    const v = (z2 - z1) / nz;
    for (let a = 0; a < nx; a++) {
      for (let b = 0; b < nz; b++) {
        const x = x1 + (a + 0.5) * u;
        const z = z1 + (b + 0.5) * v;
        if (Math.abs(z - waterZ(x)) < waterHalfWidth(x) + 28) continue;
        if (rand() < 0.26) {
          plantOuter(x, z, 0.88);
          continue;
        }
        const h = (isBeach ? 8 : isMountain ? 9 : 11) + Math.floor(rand() * 3) * 4;
        const w = u - 6 - rand() * 3;
        const d = v - 6 - rand() * 3;
        add(x, z, 0, w, d, h, pick(p.wall));
        if (rand() < 0.5) {
          add(x, z, h, w + 1, d + 1, 4.5, pick(p.roof), spire);
        } else {
          add(x, z, h, w + 0.8, d + 0.8, 1.0, pick(p.wall));
        }
      }
    }
  }

  // Theme-specific dramatic outer landmarks
  if (isMountain) {
    // High alpine ring peaks framing the enlarged gorge valley
    for (const [px, pz, r, h] of [
      [-150, -80, 95, 130],
      [180, -90, 82, 110],
      [780, -85, 105, 145],
      [920, 180, 85, 115],
      [920, 560, 88, 120],
      [860, 790, 92, 128],
      [-130, 780, 88, 118],
      [-145, 220, 76, 98],
    ]) {
      add(px, pz, -2, r * 1.15, r * 1.15, h * 0.48, "#6a756f", spire, rand() * 0.8);
      add(px, pz, h * 0.4, r * 0.72, r * 0.72, h * 0.42, "#7d8882", spire, rand() * 0.8);
      add(px, pz, h * 0.72, r * 0.44, r * 0.44, h * 0.3, "#eef3f5", spire, rand() * 0.8);
    }
  } else if (isCoastal) {
    // Outer reservoir behind the upstream dam & sea marker buoy / island
    add(-135, 390, -5.8, 52, 42, 4, "#858a82", tree);
    add(-135, 390, -1.8, 36, 26, 2.5, "#6b8c58", tree);
    plantOuter(-132, 386, 0.85);
    plantOuter(-142, 396, 0.72);
    // Upstream dam reservoir calm basin on east
    add(840, waterZ(840), -5.6, 280, 130, 1.2, "#357e99");
  } else if (isBeach) {
    // Coastal sandbar islands & outer wind farm ridge
    for (const [ix, iz, w, d] of [
      [-115, 330, 48, 22],
      [-85, 450, 56, 24],
      [860, 320, 62, 28],
    ]) {
      add(ix, iz, -5.8, w, d, 5.2, "#f0dfb6", round);
      plantOuter(ix - 8, iz, 0.9);
      plantOuter(ix + 10, iz + 3, 0.78);
    }
  } else {
    // City outer belt ring trees & landmark plaza node
    for (let x = EXP_MIN_X + 25; x < EXP_MAX_X - 20; x += 48) {
      plantOuter(x, EXP_MIN_Z + 18, 1.0);
      plantOuter(x, EXP_MAX_Z - 18, 1.0);
    }
  }
}
