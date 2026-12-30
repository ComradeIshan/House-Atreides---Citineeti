import * as T from "three";
import type { Area } from "./geo";
import type { WardId } from "../engine/types";
import { WARD_BY_ID, wardForPoint } from "./wards";

/**
 * High-craft architectural builder for Indore buildings
 * Matches the detailed aesthetic of themed city maps
 */

interface Batch {
  geo: T.BufferGeometry;
  matrices: T.Matrix4[];
  colors: T.Color[];
  ward: number[];
  roughness?: number;
  metalness?: number;
  flatShading?: boolean;
  isDetail?: boolean;
}

function makeSeededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = Math.imul(s, 16807) >>> 0;
    return s / 4294967296;
  };
}

function createBatch(
  geo: T.BufferGeometry,
  opts: Pick<Batch, "roughness" | "metalness" | "flatShading" | "isDetail"> = {},
): Batch {
  return {
    geo,
    matrices: [],
    colors: [],
    ward: [],
    ...opts,
  };
}

export interface IndoreCraftContext {
  rand: () => number;
  pick: <A>(a: A[]) => A;
  box: Batch;
  round: Batch;
  tree: Batch;
  spire: Batch;
  detailBox: Batch;
  detailRound: Batch;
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
  ) => void;
}

export function createIndoreCraftBuilder(seed: number): IndoreCraftContext {
  const rand = makeSeededRand(seed);
  const pick = <A,>(a: A[]): A => a[Math.floor(rand() * a.length)];
  const o = new T.Object3D();

  const box = createBatch(new T.BoxGeometry());
  const round = createBatch(new T.CylinderGeometry(0.5, 0.5, 1, 12));
  const tree = createBatch(new T.DodecahedronGeometry(0.5), { roughness: 0.92 });
  const spire = createBatch(new T.ConeGeometry(0.72, 1, 4).rotateY(Math.PI / 4));
  const detailBox = createBatch(new T.BoxGeometry(), { isDetail: true });
  const detailRound = createBatch(new T.CylinderGeometry(0.5, 0.5, 1, 10), { isDetail: true });

  function add(
    x: number,
    z: number,
    y: number,
    w: number,
    d: number,
    h: number,
    c: string,
    b = box,
    angle = 0,
    ward = -1,
  ) {
    o.position.set(x, y + h / 2, z);
    o.scale.set(w, h, d);
    o.rotation.set(0, angle, 0);
    o.updateMatrix();
    b.matrices.push(o.matrix.clone());
    b.colors.push(new T.Color(c));
    b.ward.push(ward);
  }

  return { rand, pick, box, round, tree, spire, detailBox, detailRound, add };
}

interface BuildingStyle {
  walls: string[];
  roofs: string[];
  trim: string;
  window: string;
  windowSide: string;
  awnings?: string[];
  terrace: string;
  pitchedProb?: number;
  tankProb?: number;
}

const INDORE_STYLES: Record<string, BuildingStyle> = {
  bazaar: {
    walls: ["#f4e2c8", "#ecd6b8", "#f8ead4", "#e4c8a8"],
    roofs: ["#d87048", "#cc6840", "#e08850"],
    trim: "#f5e8cc",
    window: "#5d5248",
    windowSide: "#6a5d52",
    awnings: ["#c64838", "#3e6862", "#c88838"],
    terrace: "#d8c8b0",
    pitchedProb: 0.25,
    tankProb: 0.65,
  },
  industrial: {
    walls: ["#dae0e4", "#ccd4d8", "#e2e4e0"],
    roofs: ["#728088", "#7e8c94", "#647078"],
    trim: "#e8ece8",
    window: "#484c50",
    windowSide: "#585c60",
    terrace: "#c8ccd0",
    pitchedProb: 0.15,
    tankProb: 0.45,
  },
  residential: {
    walls: ["#f4ecdc", "#eadec8", "#f0e2d2", "#e0d4c2"],
    roofs: ["#d47040", "#c86038", "#e08c54"],
    trim: "#f8f0dc",
    window: "#625850",
    windowSide: "#6e645c",
    awnings: ["#b84830", "#c88838"],
    terrace: "#dcd4c8",
    pitchedProb: 0.32,
    tankProb: 0.7,
  },
};

export function drawIndoreBuilding(
  ctx: IndoreCraftContext,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  character: string,
  ward: number,
  baseY = 0,
) {
  const { add, rand, pick, box, spire, detailBox, round } = ctx;
  const style = INDORE_STYLES[character] || INDORE_STYLES.residential;
  
  const wall = pick(style.walls);
  const pitched = rand() < (style.pitchedProb ?? 0.3);

  // Main building body
  add(x, z, baseY, w, d, h, wall, box, 0, ward);

  // Roof cornice
  add(x, z, baseY + h, w + 1.0, d + 1.0, 0.9, style.trim, box);

  if (pitched) {
    // Pitched terracotta roof
    const roofCol = pick(style.roofs);
    add(x, z, baseY + h + 0.9, w + 0.4, d + 0.4, Math.min(5, Math.max(3, Math.min(w, d) * 0.28)), roofCol, spire);
  } else {
    // Flat roof with terrace
    add(x, z, baseY + h + 0.9, w * 0.84, d * 0.84, 0.35, style.terrace, box);
    
    // Water tank or AC unit
    if (rand() < (style.tankProb ?? 0.65)) {
      add(x - w * 0.18, z - d * 0.12, baseY + h + 1.2, 2.8, 2.8, 2.4, "#6c7674", round);
    }
  }

  // Windows on front face
  const winStepY = 4.5;
  for (let y = 2.8; y < h - 1; y += winStepY) {
    const cols = w >= 15 ? 3 : 2;
    for (let c = 0; c < cols; c++) {
      const fx = -0.26 + (c * 0.52) / (cols - 1);
      add(
        x + fx * w,
        z + d / 2 + 0.02,
        baseY + y,
        w * (cols === 3 ? 0.16 : 0.2),
        0.25,
        2.0,
        style.window,
        detailBox,
      );
    }
    
    // Windows on side face
    if (d >= 15) {
      add(
        x + w / 2 + 0.02,
        z,
        baseY + y,
        0.25,
        d * 0.5,
        2.0,
        style.windowSide,
        detailBox,
      );
    }
  }

  // Ground floor awning for shops
  if (character === "bazaar" && style.awnings && rand() < 0.65) {
    add(x, z + d / 2 + 1.1, baseY + 3.5, w * 0.92, 2.4, 0.65, pick(style.awnings), detailBox);
  }
}

export function drawIndoreTree(
  ctx: IndoreCraftContext,
  x: number,
  z: number,
  leafColors: string[],
  k = 1,
  baseY = 0,
) {
  const { add, rand, pick, box, tree } = ctx;
  const h = (8 + rand() * 7) * k;
  
  // Tree trunk
  add(x, z, baseY, 1.3 * k, 1.3 * k, h * 0.6, "#7a5938", box);
  
  // Tree canopy
  add(x, z, baseY + h * 0.24, h * 0.65, h * 0.65, h * 0.78, pick(leafColors), tree, rand() * 3);
}

export function flushIndoreCraftBatches(
  group: T.Group,
  batches: Batch[],
  detailObjects: T.Object3D[],
) {
  const meshes: Array<{ mesh: T.InstancedMesh; batch: Batch }> = [];
  
  for (const b of batches) {
    if (b.matrices.length === 0) {
      b.geo.dispose();
      continue;
    }
    
    const mat = new T.MeshStandardMaterial({
      roughness: b.roughness ?? 0.88,
      metalness: b.metalness ?? 0.02,
      flatShading: b.flatShading ?? true,
    });
    
    const mesh = new T.InstancedMesh(b.geo, mat, b.matrices.length);
    
    b.matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, b.colors[i]);
    });
    
    mesh.castShadow = !b.isDetail;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    
    group.add(mesh);
    if (b.isDetail) detailObjects.push(mesh);
    meshes.push({ mesh, batch: b });
  }
  
  return meshes;
}
