import * as T from "three";
import type { Area, City } from "./geo";
import type { WardId } from "../engine/types";
import { parameters } from "./network";
import {
  leftNormal,
  roadElevation,
  roadHalfWidth,
  VEHICLE_KINDS,
  type IndoreSimulation,
  type VehicleKind,
} from "./sim";
import { createIndoreTextures, type IndoreTextures } from "./textures";
import {
  heatmapColorRGB,
  INDORE_WARDS,
  WARD_BY_ID,
  wardForPoint,
  CLIPPED_WARD_POLYGONS,
  type CityEconomyBundle,
  type HeatmapMode,
} from "./wards";
import { 
  createIndoreCraftBuilder, 
  drawIndoreBuilding, 
  drawIndoreTree,
  flushIndoreCraftBatches,
  type IndoreCraftContext 
} from "./craftBuilder";
import { extractInfrastructure, type InfrastructureType } from "./infrastructure";

export type MapVisualMode = "city" | "density" | "simulation";

export type VehicleVisibility = Record<VehicleKind, boolean>;

export const DEFAULT_VEHICLE_VISIBILITY: VehicleVisibility = {
  car: true,
  two_wheeler: true,
  auto: true,
  bus: true,
  delivery: true,
  truck: true,
};

export type LayerVisibility = {
  infrastructure: boolean;
  buildings: boolean;
  vehicles: boolean;
  pedestrians: boolean;
  trafficDensity: boolean;
  wards: boolean;
  economic: boolean;
  cashFlow: boolean;
};

export const DEFAULT_LAYERS: LayerVisibility = {
  infrastructure: true,
  buildings: true,
  vehicles: true,
  pedestrians: true,
  trafficDensity: true,
  wards: true,
  economic: false,
  cashFlow: false,
};

// Realistic architectural palettes for professional GIS visualization
const WALL_PALETTES: Record<string, number[]> = {
  bazaar: [0xe8d4b8, 0xdcc6a8, 0xf0e0c8, 0xd8c0a0, 0xe0ceb0],
  industrial: [0xc8d0d4, 0xb8c2c8, 0xd0d6da, 0xb0bcc2],
  logistics: [0xe0d0b8, 0xd4c4ac, 0xdcc8b0, 0xc8b8a0],
  university: [0xe8d8c0, 0xdcc8a8, 0xe4d4b8, 0xd0bca0],
  riverside: [0xe0d8c8, 0xd8e0d8, 0xe4d4c0, 0xd0d8d0],
  residential: [0xe8e0d0, 0xe0d4c0, 0xe4d8c8, 0xd8ccb8, 0xdcc8b0],
};

const ROOF_PALETTES: Record<string, number[]> = {
  bazaar: [0xc86038, 0xb85830, 0xd06840, 0xa84828, 0xcc6440],
  industrial: [0x788490, 0x848f9c, 0x6c7884, 0x8c96a0],
  logistics: [0xc05830, 0xa84828, 0xcc6038, 0x905438],
  university: [0xb06040, 0xc89078, 0xb86848, 0xd0c0a8],
  riverside: [0xb87050, 0xd0c0a8, 0xa86050, 0xc0b090],
  residential: [0xc06038, 0xd8c0a0, 0xb05830, 0xcc7848, 0xd0b898],
};

function hashString(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

class TexturedBatch {
  positions: number[] = [];
  normals: number[] = [];
  uvs: number[] = [];
  colors: number[] = [];

  addVertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
    c: T.Color,
  ) {
    this.positions.push(x, y, z);
    this.normals.push(nx, ny, nz);
    this.uvs.push(u, v);
    this.colors.push(c.r, c.g, c.b);
  }

  build(material: T.Material, castShadow = false, receiveShadow = false) {
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.Float32BufferAttribute(this.positions, 3),
    );
    geo.setAttribute("normal", new T.Float32BufferAttribute(this.normals, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(this.uvs, 2));
    geo.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    const mesh = new T.Mesh(geo, material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    return mesh;
  }
}

function addQuad(
  batch: TexturedBatch,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  halfW: number,
  y: number,
  c: T.Color,
  vScale = 0.08,
) {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  if (len < 0.05) return;
  const nx = dz / len;
  const nz = -dx / len;
  const ox = nx * halfW;
  const oz = nz * halfW;
  const vLen = len * vScale;

  batch.addVertex(ax + ox, y, az + oz, 0, 1, 0, 0, 0, c);
  batch.addVertex(ax - ox, y, az - oz, 0, 1, 0, 1, 0, c);
  batch.addVertex(bx + ox, y, bz + oz, 0, 1, 0, 0, vLen, c);

  batch.addVertex(bx + ox, y, bz + oz, 0, 1, 0, 0, vLen, c);
  batch.addVertex(ax - ox, y, az - oz, 0, 1, 0, 1, 0, c);
  batch.addVertex(bx - ox, y, bz - oz, 0, 1, 0, 1, vLen, c);
}

function addBoxWall(
  batch: TexturedBatch,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  y0: number,
  y1: number,
  c: T.Color,
  uScale = 1 / 12,
  vScale = 1 / 6,
) {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  if (len < 0.05) return;
  const nx = dz / len;
  const nz = -dx / len;
  const u1 = len * uScale;
  const v0 = y0 * vScale;
  const v1 = y1 * vScale;

  batch.addVertex(ax, y0, az, nx, 0, nz, 0, v0, c);
  batch.addVertex(bx, y0, bz, nx, 0, nz, u1, v0, c);
  batch.addVertex(ax, y1, az, nx, 0, nz, 0, v1, c);

  batch.addVertex(bx, y0, bz, nx, 0, nz, u1, v0, c);
  batch.addVertex(bx, y1, bz, nx, 0, nz, u1, v1, c);
  batch.addVertex(ax, y1, az, nx, 0, nz, 0, v1, c);
}

function addBuildingFootprint(
  roofFlatBatch: TexturedBatch,
  roofTerraBatch: TexturedBatch,
  roofIndBatch: TexturedBatch,
  wallBatch: TexturedBatch,
  parapetBatch: TexturedBatch,
  a: Area,
  addParapet: boolean,
) {
  const p0 = a.rings[0][0];
  const wardId = wardForPoint(p0[0], p0[1]);
  const wDef = WARD_BY_ID[wardId];
  const h = hashString(`${Math.round(p0[0])},${Math.round(p0[1])}`);

  let wallColor: T.Color;
  let roofColor: T.Color;
  let targetRoof: TexturedBatch;

  if (a.source === "recorded") {
    // Recorded landmarks (e.g. Tata Industry 20m) — distinct industrial teal
    wallColor = new T.Color(0x5a8690);
    roofColor = new T.Color(0x586878);
    targetRoof = roofIndBatch;
  } else if (a.source === "levels") {
    // Floor-tagged landmarks — sandstone commercial
    wallColor = new T.Color(0xe0c89c);
    roofColor = new T.Color(0xb86040);
    targetRoof = roofTerraBatch;
  } else {
    const wp = WALL_PALETTES[wDef.character];
    const rp = ROOF_PALETTES[wDef.character];
    wallColor = new T.Color(wp[h % wp.length]);
    roofColor = new T.Color(rp[(h >>> 4) % rp.length]);
    if (wDef.character === "industrial") {
      targetRoof = roofIndBatch;
    } else if (wDef.character === "logistics" || (h % 3 !== 0)) {
      targetRoof = roofTerraBatch;
    } else {
      targetRoof = roofFlatBatch;
    }
  }

  const rings = a.rings.map((r) => (r.length > 1 ? r.slice(0, -1) : r));
  if (!rings[0] || rings[0].length < 3) return;
  const vectors = rings.map((r) => r.map(([x, y]) => new T.Vector2(x, y)));
  const points = rings.flat();

  let faces: number[][];
  try {
    faces = T.ShapeUtils.triangulateShape(vectors[0], vectors.slice(1));
  } catch {
    return;
  }

  for (const face of faces) {
    for (const i of face) {
      const p = points[i];
      if (!p) continue;
      targetRoof.addVertex(
        p[0],
        a.height,
        p[1],
        0,
        1,
        0,
        p[0] * 0.08,
        p[1] * 0.08,
        roofColor,
      );
    }
  }

  if (!a.height) return;

  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i];
      const q = ring[(i + 1) % ring.length];
      addBoxWall(wallBatch, p[0], p[1], q[0], q[1], 0, a.height, wallColor);
      if (addParapet && a.height >= 5.5) {
        addBoxWall(
          parapetBatch,
          p[0],
          p[1],
          q[0],
          q[1],
          a.height,
          a.height + 0.55,
          wallColor.clone().multiplyScalar(0.92),
        );
      }
    }
  }
}

export type IndoreSceneController = {
  scene: T.Scene;
  sync: (
    sim: IndoreSimulation,
    mode: MapVisualMode,
    layers: LayerVisibility,
    visibility: VehicleVisibility,
    heatmapMode: HeatmapMode,
    selectedWard: WardId | null,
    economy: CityEconomyBundle,
    cameraDist: number,
    elapsedSec: number,
    infraType: InfrastructureType | null,
  ) => void;
  setSunShadowTarget: (x: number, z: number) => void;
  dispose: () => void;
};

type VehicleMeshGroup = {
  body: T.InstancedMesh;
  cabin?: T.InstancedMesh;
  brake?: T.InstancedMesh;
  maxCount: number;
};

const DUMMY = new T.Object3D();
const DUMMY2 = new T.Object3D();
const COLOR = new T.Color();
const COLOR_GREEN = new T.Color(0x28a858);
const COLOR_YELLOW = new T.Color(0xf0b430);
const COLOR_RED = new T.Color(0xe03c2c);
const COLOR_DIM_LIGHT = new T.Color(0x2c3034);
const COLOR_BRAKE_ON = new T.Color(0xe83024);
const COLOR_BRAKE_OFF = new T.Color(0x4c1e1b);

export function createIndoreScene(
  city: City,
  sim: IndoreSimulation,
): IndoreSceneController {
  const scene = new T.Scene();
  const textures: IndoreTextures = createIndoreTextures();

  // Professional warm lighting matching premium themed maps
  const skyColor = new T.Color(0xe8e4d8);  // Softer neutral background
  scene.background = skyColor;
  scene.fog = new T.Fog(0xe8e4d8, 5000, 15000);

  // Golden hour sunlight (stronger, more vibrant)
  const sun = new T.DirectionalLight(0xfff8e8, 2.6);
  sun.position.set(1600, 2800, -1200);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 400;
  sun.shadow.camera.far = 6000;
  const sc = 2000;
  sun.shadow.camera.left = -sc;
  sun.shadow.camera.right = sc;
  sun.shadow.camera.top = sc;
  sun.shadow.camera.bottom = -sc;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.6;
  scene.add(sun);
  scene.add(sun.target);

  // Warm ambient with stronger fill
  const hemi = new T.HemisphereLight(0xfffdf5, 0xd8cbb8, 1.8);
  scene.add(hemi);

  // Enhanced fill light for depth and vibrancy
  const fill = new T.DirectionalLight(0xffe8c8, 0.65);
  fill.position.set(-1400, 900, 1200);
  scene.add(fill);

  // Professional themed map foundation (like Malwa-Nagar coastal/beach/mountain themes)
  // Deep base plinth for miniature diorama effect
  const plinth = new T.Mesh(
    new T.BoxGeometry(3200, 22, 2800),
    new T.MeshStandardMaterial({
      color: 0x5a686e, // Professional base color like coastal theme
      roughness: 0.95,
      metalness: 0.05,
    }),
  );
  plinth.position.set(0, -11, 0);
  plinth.receiveShadow = true;
  scene.add(plinth);

  // Upper ground layer with professional GIS texture
  const groundMat = new T.MeshStandardMaterial({
    map: textures.ground,
    color: 0xd6d3be, // Professional land color matching coastal theme
    roughness: 0.96,
    metalness: 0.0,
  });
  const ground = new T.Mesh(new T.PlaneGeometry(3200, 2800), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.08, 0);
  ground.receiveShadow = true;
  scene.add(ground);

  // Elevated border walls (like mountains in reference image)
  const borderHeight = 45;
  const borderThickness = 8;
  const borderColor = 0x6a8a5a; // Green mountain color
  
  // North wall
  // Border walls removed per user request - clean flat platform
  // const northWall = new T.Mesh(
  //   new T.BoxGeometry(3200 + borderThickness * 2, borderHeight, borderThickness),
  //   new T.MeshStandardMaterial({ color: borderColor, roughness: 0.95 })
  // );
  // northWall.position.set(0, borderHeight / 2, -1400 - borderThickness / 2);
  // northWall.castShadow = true;
  // scene.add(northWall);
  
  // South wall
  // const southWall = new T.Mesh(
  //   new T.BoxGeometry(3200 + borderThickness * 2, borderHeight, borderThickness),
  //   new T.MeshStandardMaterial({ color: borderColor, roughness: 0.95 })
  // );
  // southWall.position.set(0, borderHeight / 2, 1400 + borderThickness / 2);
  // southWall.castShadow = true;
  // scene.add(southWall);
  
  // West wall
  // const westWall = new T.Mesh(
  //   new T.BoxGeometry(borderThickness, borderHeight, 2800),
  //   new T.MeshStandardMaterial({ color: borderColor, roughness: 0.95 })
  // );
  // westWall.position.set(-1600 - borderThickness / 2, borderHeight / 2, 0);
  // westWall.castShadow = true;
  // scene.add(westWall);
  
  // East wall
  // const eastWall = new T.Mesh(
  //   new T.BoxGeometry(borderThickness, borderHeight, 2800),
  //   new T.MeshStandardMaterial({ color: borderColor, roughness: 0.95 })
  // );
  // eastWall.position.set(1600 + borderThickness / 2, borderHeight / 2, 0);
  // eastWall.castShadow = true;
  // scene.add(eastWall);

  // Subtle platform edge frame (thin line to define boundary)
  const frameGeo = new T.EdgesGeometry(new T.BoxGeometry(3220, 3, 2820));
  const frameMat = new T.LineBasicMaterial({ color: 0xb0a898, transparent: true, opacity: 0.3 });  // Very subtle
  const frame = new T.LineSegments(frameGeo, frameMat);
  frame.position.set(0, 0.5, 0);
  scene.add(frame);

  // Six-ward ground overlays (subtle tinted polygons + crisp borders) & heatmap polygons
  const wardFillGroup = new T.Group();
  const wardBorderGroup = new T.Group();
  const wardFillMats: Record<WardId, T.MeshBasicMaterial> = {} as Record<
    WardId,
    T.MeshBasicMaterial
  >;
  const wardBorderMats: Record<WardId, T.LineBasicMaterial> = {} as Record<
    WardId,
    T.LineBasicMaterial
  >;

  for (const wDef of INDORE_WARDS) {
    // Use clipped polygon that stays within map bounds
    const polygon = CLIPPED_WARD_POLYGONS[wDef.id];
    const shape = new T.Shape(polygon.map(([x, z]) => new T.Vector2(x, -z)));
    const geo = new T.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    const mat = new T.MeshBasicMaterial({
      color: wDef.hex,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      side: T.DoubleSide,
    });
    wardFillMats[wDef.id] = mat;
    const mesh = new T.Mesh(geo, mat);
    mesh.position.y = 0.04;
    wardFillGroup.add(mesh);

    // Boundary outline slightly raised above ground (using clipped polygon)
    const pts = [...polygon, polygon[0]].map(
      ([x, z]) => new T.Vector3(x, 0.9, z),
    );
    const lineGeo = new T.BufferGeometry().setFromPoints(pts);
    const lineMat = new T.LineBasicMaterial({
      color: wDef.hex,
      transparent: true,
      opacity: 0.72,
    });
    wardBorderMats[wDef.id] = lineMat;
    wardBorderGroup.add(new T.Line(lineGeo, lineMat));
  }
  scene.add(wardFillGroup);
  scene.add(wardBorderGroup);

  // Static building materials (vibrant architectural surfaces)
  const roofFlatMat = new T.MeshStandardMaterial({
    map: textures.rooftop,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.03,
  });
  const roofTerraMat = new T.MeshStandardMaterial({
    map: textures.rooftopTerracotta,
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.02,
  });
  const roofIndMat = new T.MeshStandardMaterial({
    map: textures.rooftopIndustrial,
    vertexColors: true,
    roughness: 0.58,
    metalness: 0.3,
  });
  const wallDefaultMat = new T.MeshStandardMaterial({
    map: textures.facadeDefault,
    vertexColors: true,
    roughness: 0.8,
    metalness: 0.04,
    side: T.DoubleSide,
  });
  const wallLevelsMat = new T.MeshStandardMaterial({
    map: textures.facadeLevels,
    vertexColors: true,
    roughness: 0.76,
    metalness: 0.06,
    side: T.DoubleSide,
  });
  const wallRecordedMat = new T.MeshStandardMaterial({
    map: textures.facadeRecorded,
    vertexColors: true,
    roughness: 0.46,
    metalness: 0.28,
    side: T.DoubleSide,
  });
  const parapetMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
    side: T.DoubleSide,
  });
  const waterMat = new T.MeshStandardMaterial({
    map: textures.water,
    roughness: 0.24,
    metalness: 0.14,
  });
  const platformMat = new T.MeshStandardMaterial({
    color: 0xa69d92,
    roughness: 0.88,
    side: T.DoubleSide,
  });

  // Group buildings into 750 m spatial tiles
  const allBuildingsGroup = new T.Group();
  const roofsGroup = new T.Group();
  const wallsGroup = new T.Group();
  const parapetsGroup = new T.Group();
  const tiles = new Map<string, Area[]>();
  const waterBatch = new TexturedBatch();
  const platformBatch = new TexturedBatch();

  for (const a of city.areas) {
    if (a.source === "water" || a.source === "platform") {
      const rings = a.rings.map((r) => (r.length > 1 ? r.slice(0, -1) : r));
      if (!rings[0] || rings[0].length < 3) continue;
      const vecs = rings.map((r) => r.map(([x, y]) => new T.Vector2(x, y)));
      const pts = rings.flat();
      let faces: number[][];
      try {
        faces = T.ShapeUtils.triangulateShape(vecs[0], vecs.slice(1));
      } catch {
        continue;
      }
      const target = a.source === "water" ? waterBatch : platformBatch;
      const y = a.source === "water" ? 0.18 : 0.26;
      const col = new T.Color(a.source === "water" ? 0xffffff : 0xa59b8e);
      for (const f of faces)
        for (const i of f)
          target.addVertex(
            pts[i][0],
            y,
            pts[i][1],
            0,
            1,
            0,
            pts[i][0] * 0.03,
            pts[i][1] * 0.03,
            col,
          );
      continue;
    }
    const key = a.rings[0][0].map((n) => Math.floor(n / 750)).join(",");
    let arr = tiles.get(key);
    if (!arr) tiles.set(key, (arr = []));
    arr.push(a);
  }

  const infraGroup = new T.Group();
  if (waterBatch.positions.length)
    infraGroup.add(waterBatch.build(waterMat, false, true));
  if (platformBatch.positions.length)
    infraGroup.add(platformBatch.build(platformMat, false, true));

  const whiteColor = new T.Color(0xffffff);
  for (const areas of tiles.values()) {
    const rFlat = new TexturedBatch();
    const rTerra = new TexturedBatch();
    const rInd = new TexturedBatch();
    const wDef = new TexturedBatch();
    const wLvl = new TexturedBatch();
    const wRec = new TexturedBatch();
    const paras = new TexturedBatch();
    const cx = areas[0].rings[0][0][0];
    const cz = areas[0].rings[0][0][1];
    const isCentral = Math.hypot(cx, cz) < 2500;

    for (const a of areas) {
      const targetWall =
        a.source === "recorded"
          ? wRec
          : a.source === "levels"
            ? wLvl
            : wDef;
      addBuildingFootprint(rFlat, rTerra, rInd, targetWall, paras, a, isCentral);
    }

    if (rFlat.positions.length) roofsGroup.add(rFlat.build(roofFlatMat, true, true));
    if (rTerra.positions.length) roofsGroup.add(rTerra.build(roofTerraMat, true, true));
    if (rInd.positions.length) roofsGroup.add(rInd.build(roofIndMat, true, true));
    if (wDef.positions.length) wallsGroup.add(wDef.build(wallDefaultMat, true, true));
    if (wLvl.positions.length) wallsGroup.add(wLvl.build(wallLevelsMat, true, true));
    if (wRec.positions.length) wallsGroup.add(wRec.build(wallRecordedMat, true, true));
    if (paras.positions.length) parapetsGroup.add(paras.build(parapetMat, false, true));
  }

  // Subtle industrial chimneys near the real Tata Industry (1550, -93) for unmistakable silhouette
  const chimneyMat = new T.MeshStandardMaterial({ color: 0x8f4e3c, roughness: 0.8 });
  const stripeMat = new T.MeshStandardMaterial({ color: 0xf0eee8, roughness: 0.85 });
  const chimneyGroup = new T.Group();
  for (const [cx, cz, h] of [
    [1568, -76, 36],
    [1586, -84, 30],
  ]) {
    const body = new T.Mesh(new T.CylinderGeometry(1.4, 2.2, h, 10), chimneyMat);
    body.position.set(cx, h / 2, cz);
    body.castShadow = true;
    const band = new T.Mesh(new T.CylinderGeometry(1.52, 1.56, 3.2, 10), stripeMat);
    band.position.set(cx, h - 5, cz);
    chimneyGroup.add(body, band);
  }
  allBuildingsGroup.add(roofsGroup, wallsGroup, parapetsGroup, chimneyGroup);
  scene.add(allBuildingsGroup);

  // === HIGH-CRAFT DETAILED ARCHITECTURAL LAYER ===
  // Add detailed 3D buildings with windows, awnings, and proper architectural features
  // matching the themed city quality - NOW COVERING THE ENTIRE MAP!
  const craftGroup = new T.Group();
  const detailObjects: T.Object3D[] = [];
  const craftCtx = createIndoreCraftBuilder(42);
  const leafColors = ["#6a8544", "#758f52", "#92a658", "#597646"];
  
  // Convert ALL buildings to detailed 3D architecture (not just central area)
  const allBuildingAreas = city.areas.filter((a) => {
    return a.source !== "water" && a.source !== "platform" && a.height > 2;
  });

  console.log(`Generating detailed 3D buildings for ${allBuildingAreas.length} structures...`);

  for (const a of allBuildingAreas) {
    const p0 = a.rings[0][0];
    const wardId = wardForPoint(p0[0], p0[1]);
    const wDef = WARD_BY_ID[wardId];
    
    // Calculate building bounds
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of a.rings[0]) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    
    // Add detailed buildings for all reasonable sizes (expanded coverage)
    if (w > 6 && w < 120 && d > 6 && d < 120 && a.height > 2) {
      drawIndoreBuilding(
        craftCtx,
        cx,
        cz,
        w * 0.90,
        d * 0.90,
        a.height,
        wDef.character,
        ["W1", "W2", "W3", "W4", "W5", "W6"].indexOf(wardId),
        0.3,
      );
    }
  }
  
  console.log(`Generated ${allBuildingAreas.length} detailed 3D buildings`);
  
  // Add dense tree coverage along ALL roads for full map greenery
  const treeSpacing = 28; // Slightly denser for better coverage
  let craftTreeCount = 0;
  
  for (const { path, t } of city.ways) {
    // Include all highway types for comprehensive tree coverage
    if (t.highway && /^(primary|secondary|tertiary|residential|unclassified)/.test(t.highway)) {
      for (let i = 0; i < path.length - 1; i++) {
        const [x1, z1] = path[i];
        const [x2, z2] = path[i + 1];
        const dist = Math.hypot(x2 - x1, z2 - z1);
        const steps = Math.floor(dist / treeSpacing);
        
        for (let s = 0; s < steps; s++) {
          const t = (s + 0.5) / steps;
          const tx = x1 + (x2 - x1) * t;
          const tz = z1 + (z2 - z1) * t;
          
          // Offset trees to side of road
          const dx = x2 - x1;
          const dz = z2 - z1;
          const len = Math.hypot(dx, dz);
          if (len > 0) {
            const nx = -dz / len;
            const nz = dx / len;
            const offset = 10; // Slightly closer to road
            
            for (const side of [-1, 1]) {
              const ftx = tx + nx * offset * side;
              const ftz = tz + nz * offset * side;
              
              // Expand tree coverage to full map bounds
              if (Math.abs(ftx) < 2500 && Math.abs(ftz) < 2000) {
                drawIndoreTree(craftCtx, ftx, ftz, leafColors, 0.8 + craftCtx.rand() * 0.35, 0.3);
                craftTreeCount++;
              }
            }
          }
        }
      }
    }
  }
  
  console.log(`Added ${craftTreeCount} street trees across the full map`);
  
  const craftMeshes = flushIndoreCraftBatches(craftGroup, [
    craftCtx.box,
    craftCtx.round,
    craftCtx.tree,
    craftCtx.spire,
    craftCtx.detailBox,
    craftCtx.detailRound,
  ], detailObjects);
  
  scene.add(craftGroup);
  console.log(`Craft layer complete with ${craftMeshes.length} mesh groups`);
  // === END HIGH-CRAFT LAYER ===

  // Roads, sidewalks, bridge girders, rivers, railways
  const asphaltMat = new T.MeshStandardMaterial({
    map: textures.asphalt,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });
  const sidewalkMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
  });
  const markMat = new T.MeshBasicMaterial({
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const bridgeSideMat = new T.MeshStandardMaterial({
    color: 0x999891,
    roughness: 0.88,
  });

  const roadBatch = new TexturedBatch();
  const riverWayBatch = new TexturedBatch();
  const sidewalkBatch = new TexturedBatch();
  const markingsBatch = new TexturedBatch();
  const bridgeGirderBatch = new TexturedBatch();

  const colRoadMain = new T.Color(0xc8cac8);
  const colRoadLocal = new T.Color(0xd4d6d4);
  const colBridgeDeck = new T.Color(0xc0beb0);
  const colTunnel = new T.Color(0xa8aeb0);
  const colRail = new T.Color(0x846d58);
  const colRailPlan = new T.Color(0xb0a394);
  const colFootway = new T.Color(0xe0d6c4);
  const colSidewalk = new T.Color(0xd2c8b8);
  const colDividerYellow = new T.Color(0xf0c048);
  const colLineWhite = new T.Color(0xfafaf6);
  const colCrosswalk = new T.Color(0xfcfcf4);
  const colGirder = new T.Color(0xa4a29c);

  const treePositions: { x: number; z: number; scale: number; tint: number }[] = [];
  const lampPositions: { x: number; z: number; rot: number; y: number }[] = [];
  const propCells = new Set<string>();
  const canPlaceProp = (x: number, z: number, cell: number) => {
    const k = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
    if (propCells.has(k)) return false;
    propCells.add(k);
    return true;
  };
  const bldgGrid = new Map<string, [number, number, number, number][]>();
  for (const a of city.areas) {
    if (a.source === "water" || a.source === "platform") continue;
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity;
    for (const [x, z] of a.rings[0]) {
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
    const gx0 = Math.floor((x0 - 3) / 40);
    const gx1 = Math.floor((x1 + 3) / 40);
    const gz0 = Math.floor((z0 - 3) / 40);
    const gz1 = Math.floor((z1 + 3) / 40);
    for (let gx = gx0; gx <= gx1; gx++)
      for (let gz = gz0; gz <= gz1; gz++) {
        const k = `${gx},${gz}`;
        let arr = bldgGrid.get(k);
        if (!arr) bldgGrid.set(k, (arr = []));
        arr.push([x0 - 2.2, z0 - 2.2, x1 + 2.2, z1 + 2.2]);
      }
  }
  const insideBuilding = (x: number, z: number) => {
    const arr = bldgGrid.get(`${Math.floor(x / 40)},${Math.floor(z / 40)}`);
    if (!arr) return false;
    for (const [x0, z0, x1, z1] of arr) {
      if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return true;
    }
    return false;
  };

  const bridgePierCoords: { x: number; z: number; h: number }[] = [];

  for (const { path, t } of city.ways) {
    const isWater = Boolean(t.waterway);
    const isRail = Boolean(t.railway);
    const isFoot =
      t.highway === "footway" ||
      t.highway === "path" ||
      t.highway === "steps";
    const isMain = /^(primary|secondary)/.test(t.highway ?? "");
    const isTertiary = /^tertiary/.test(t.highway ?? "");
    const isBridge = Boolean(t.bridge && t.bridge !== "no");
    const { lanes, one } = parameters(t);
    const hw = roadHalfWidth(t, lanes);
    const h = roadElevation(t);

    if (isWater) {
      for (let i = 1; i < path.length; i++) {
        addQuad(
          riverWayBatch,
          path[i - 1][0],
          path[i - 1][1],
          path[i][0],
          path[i][1],
          hw,
          0.19,
          whiteColor,
          0.025,
        );
        const dx = path[i][0] - path[i - 1][0];
        const dz = path[i][1] - path[i - 1][1];
        const len = Math.hypot(dx, dz);
        if (len > 12) {
          const ln = leftNormal(dx / len, dz / len);
          for (let d = 8; d < len; d += 22) {
            for (const side of [-1, 1]) {
              const tx = path[i - 1][0] + (dx / len) * d + ln[0] * (hw + 6.5) * side;
              const tz = path[i - 1][1] + (dz / len) * d + ln[1] * (hw + 6.5) * side;
              if (
                Math.abs(tx) < 2300 &&
                Math.abs(tz) < 1800 &&
                !insideBuilding(tx, tz) &&
                canPlaceProp(tx, tz, 15)
              ) {
                treePositions.push({
                  x: tx,
                  z: tz,
                  scale: 0.95 + ((hashString(`${Math.round(tx)},${Math.round(tz)}`) % 100) / 180),
                  tint: hashString(`${Math.round(tz)}`) % 4,
                });
              }
            }
          }
        }
      }
      continue;
    }

    const color = isRail
      ? ["construction", "proposed"].includes(t.railway)
        ? colRailPlan
        : colRail
      : isFoot
        ? colFootway
        : t.tunnel === "yes"
          ? colTunnel
          : isBridge
            ? colBridgeDeck
            : isMain
              ? colRoadMain
              : colRoadLocal;

    const target = isFoot ? sidewalkBatch : roadBatch;

    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1];
      const b = path[i];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.2) continue;
      const tx = dx / len;
      const tz = dz / len;
      const ln = leftNormal(tx, tz);

      addQuad(target, a[0], a[1], b[0], b[1], hw, h, color, 0.08);

      if (isBridge && h > 1.5) {
        for (const side of [-1, 1]) {
          addBoxWall(
            bridgeGirderBatch,
            a[0] + ln[0] * hw * side,
            a[1] + ln[1] * hw * side,
            b[0] + ln[0] * hw * side,
            b[1] + ln[1] * hw * side,
            h - 0.65,
            h + 0.55,
            colGirder,
          );
        }
        if (len > 22) {
          for (let d = 18; d < len - 10; d += 36) {
            bridgePierCoords.push({
              x: a[0] + tx * d,
              z: a[1] + tz * d,
              h: h - 0.5,
            });
          }
        }
      }

      if (isRail || isFoot) continue;

      if ((isMain || isTertiary) && !isBridge && Math.abs(h - 0.35) < 1) {
        for (const side of [-1, 1]) {
          const off = hw + 1.0;
          addQuad(
            sidewalkBatch,
            a[0] + ln[0] * off * side,
            a[1] + ln[1] * off * side,
            b[0] + ln[0] * off * side,
            b[1] + ln[1] * off * side,
            1.05,
            h + 0.12,
            colSidewalk,
            0.08,
          );
        }
      }

      if (isMain || (isTertiary && len > 10)) {
        const my = h + 0.045;
        if (!one && lanes >= 3) {
          addQuad(
            markingsBatch,
            a[0] + ln[0] * 0.2,
            a[1] + ln[1] * 0.2,
            b[0] + ln[0] * 0.2,
            b[1] + ln[1] * 0.2,
            0.09,
            my,
            colDividerYellow,
          );
          addQuad(
            markingsBatch,
            a[0] - ln[0] * 0.2,
            a[1] - ln[1] * 0.2,
            b[0] - ln[0] * 0.2,
            b[1] - ln[1] * 0.2,
            0.09,
            my,
            colDividerYellow,
          );
        } else if (!one && len > 8) {
          for (let d = 2; d < len - 2; d += 8) {
            const d1 = Math.min(len - 1, d + 4);
            addQuad(
              markingsBatch,
              a[0] + tx * d,
              a[1] + tz * d,
              a[0] + tx * d1,
              a[1] + tz * d1,
              0.08,
              my,
              colLineWhite,
            );
          }
        }
        if (isMain && len > 12) {
          const edgeOff = hw - 0.35;
          for (const side of [-1, 1]) {
            addQuad(
              markingsBatch,
              a[0] + ln[0] * edgeOff * side,
              a[1] + ln[1] * edgeOff * side,
              b[0] + ln[0] * edgeOff * side,
              b[1] + ln[1] * edgeOff * side,
              0.08,
              my,
              colLineWhite,
            );
          }
        }
        if (lanes >= 4 && !one) {
          const laneOff = hw * 0.5;
          for (const side of [-1, 1]) {
            for (let d = 2; d < len - 2; d += 9) {
              const d1 = Math.min(len - 1, d + 4);
              addQuad(
                markingsBatch,
                a[0] + tx * d + ln[0] * laneOff * side,
                a[1] + tz * d + ln[1] * laneOff * side,
                a[0] + tx * d1 + ln[0] * laneOff * side,
                a[1] + tz * d1 + ln[1] * laneOff * side,
                0.07,
                my,
                colLineWhite,
              );
            }
          }
        }
      }

      if ((isMain || isTertiary) && !isBridge && Math.abs(h - 0.35) < 1 && len > 18) {
        const mx = (a[0] + b[0]) * 0.5;
        const mz = (a[1] + b[1]) * 0.5;
        if (Math.abs(mx) < 2200 && Math.abs(mz) < 1700) {
          const step = isMain ? 48 : 68;
          for (let d = 12; d < len - 8; d += step) {
            const side = Math.floor(d / step) % 2 === 0 ? 1 : -1;
            const lx = a[0] + tx * d + ln[0] * (hw + 1.55) * side;
            const lz = a[1] + tz * d + ln[1] * (hw + 1.55) * side;
            if (lampPositions.length < 520 && canPlaceProp(lx, lz, 26)) {
              const angle = Math.atan2(-ln[0] * side, -ln[1] * side);
              lampPositions.push({ x: lx, z: lz, rot: angle, y: h + 0.1 });
            }
          }
          if (isMain && len > 22 && treePositions.length < 950) {
            for (let d = 18; d < len - 8; d += 30) {
              for (const side of [-1, 1]) {
                const txp = a[0] + tx * d + ln[0] * (hw + 3.4) * side;
                const tzp = a[1] + tz * d + ln[1] * (hw + 3.4) * side;
                if (!insideBuilding(txp, tzp) && canPlaceProp(txp, tzp, 14)) {
                  treePositions.push({
                    x: txp,
                    z: tzp,
                    scale: 0.8 + ((hashString(`${Math.round(txp)},${Math.round(tzp)}`) % 100) / 210),
                    tint: hashString(`${Math.round(txp)}`) % 4,
                  });
                }
              }
            }
          }
        }
      }
    }
  }

  for (const cw of sim.crosswalks) {
    const numStripes = Math.max(4, Math.floor(cw.length / 1.15));
    const dx = (cw.bx - cw.ax) / numStripes;
    const dz = (cw.bz - cw.az) / numStripes;
    const pnx = -cw.tz;
    const pnz = cw.tx;
    for (let s = 0; s < numStripes; s += 2) {
      const sx = cw.ax + dx * (s + 0.5);
      const sz = cw.az + dz * (s + 0.5);
      addQuad(
        markingsBatch,
        sx - pnx * 1.1,
        sz - pnz * 1.1,
        sx + pnx * 1.1,
        sz + pnz * 1.1,
        0.34,
        cw.y + 0.025,
        colCrosswalk,
      );
    }
  }

  // Intersection node caps
  const capGeo = new T.CylinderGeometry(1, 1, 0.06, 12);
  const capEntries: { x: number; y: number; z: number; r: number }[] = [];
  for (const node of sim.graph.core) {
    const outs = sim.outEdges[node];
    if (outs.length < 3) continue;
    let maxHw = 0;
    let elev = 0.35;
    for (const ei of outs) {
      const eg = sim.edgeGeoms[ei];
      if (eg.halfWidth > maxHw) maxHw = eg.halfWidth;
      if (eg.elevation > elev) elev = eg.elevation;
    }
    if (maxHw > 0) {
      const p = sim.graph.points[node];
      capEntries.push({ x: p[0], y: elev - 0.03, z: p[1], r: maxHw });
    }
  }
  const capMesh = new T.InstancedMesh(
    capGeo,
    new T.MeshStandardMaterial({ color: 0x565a5c, roughness: 0.88 }),
    Math.max(1, capEntries.length),
  );
  capMesh.count = capEntries.length;
  capMesh.receiveShadow = true;
  capEntries.forEach((c, i) => {
    DUMMY.position.set(c.x, c.y, c.z);
    DUMMY.rotation.set(0, 0, 0);
    DUMMY.scale.set(c.r, 1, c.r);
    DUMMY.updateMatrix();
    capMesh.setMatrixAt(i, DUMMY.matrix);
  });
  infraGroup.add(capMesh);

  if (riverWayBatch.positions.length)
    infraGroup.add(riverWayBatch.build(waterMat, false, true));
  if (roadBatch.positions.length)
    infraGroup.add(roadBatch.build(asphaltMat, false, true));
  if (sidewalkBatch.positions.length)
    infraGroup.add(sidewalkBatch.build(sidewalkMat, false, true));
  if (markingsBatch.positions.length)
    infraGroup.add(markingsBatch.build(markMat, false, false));
  if (bridgeGirderBatch.positions.length)
    infraGroup.add(bridgeGirderBatch.build(bridgeSideMat, true, true));

  const pierGeo = new T.CylinderGeometry(0.65, 0.8, 1, 8);
  const pierMesh = new T.InstancedMesh(
    pierGeo,
    bridgeSideMat,
    Math.max(1, bridgePierCoords.length),
  );
  pierMesh.count = bridgePierCoords.length;
  bridgePierCoords.forEach((p, i) => {
    DUMMY.position.set(p.x, p.h * 0.5, p.z);
    DUMMY.rotation.set(0, 0, 0);
    DUMMY.scale.set(1, Math.max(0.5, p.h), 1);
    DUMMY.updateMatrix();
    pierMesh.setMatrixAt(i, DUMMY.matrix);
  });
  pierMesh.castShadow = true;
  infraGroup.add(pierMesh);

  // Lush Indore avenue & riverbank trees (olive, neem, bright canopy variety)
  const treeCount = treePositions.length;
  const trunkGeo = new T.CylinderGeometry(0.24, 0.36, 3.2, 6);
  const crownGeo = new T.DodecahedronGeometry(2.85, 1);
  const trunkMat = new T.MeshStandardMaterial({ color: 0x624d3b, roughness: 0.95 });
  const crownMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
  const trunksMesh = new T.InstancedMesh(trunkGeo, trunkMat, Math.max(1, treeCount));
  const crownsMesh = new T.InstancedMesh(crownGeo, crownMat, Math.max(1, treeCount));
  trunksMesh.count = crownsMesh.count = treeCount;
  trunksMesh.castShadow = crownsMesh.castShadow = true;
  const treeTints = [0x577e45, 0x6b8e4e, 0x456b3b, 0x7a9954];
  treePositions.forEach((tr, i) => {
    DUMMY.position.set(tr.x, 1.6 * tr.scale, tr.z);
    DUMMY.rotation.set(0, (i * 1.7) % (Math.PI * 2), 0);
    DUMMY.scale.set(tr.scale, tr.scale, tr.scale);
    DUMMY.updateMatrix();
    trunksMesh.setMatrixAt(i, DUMMY.matrix);

    DUMMY.position.set(tr.x, 4.4 * tr.scale, tr.z);
    DUMMY.scale.set(tr.scale * 1.15, tr.scale * 0.9, tr.scale * 1.08);
    DUMMY.updateMatrix();
    crownsMesh.setMatrixAt(i, DUMMY.matrix);
    crownsMesh.setColorAt(i, COLOR.setHex(treeTints[tr.tint]));
  });
  if (crownsMesh.instanceColor) crownsMesh.instanceColor.needsUpdate = true;

  // Streetlights
  const lampCount = lampPositions.length;
  const poleGeo = new T.CylinderGeometry(0.08, 0.12, 6.2, 5);
  const armGeo = new T.BoxGeometry(0.14, 0.12, 1.5);
  const poleMat = new T.MeshStandardMaterial({ color: 0x475055, roughness: 0.6, metalness: 0.5 });
  const lampHeadMat = new T.MeshBasicMaterial({ color: 0xfff0c4 });
  const lampPoles = new T.InstancedMesh(poleGeo, poleMat, Math.max(1, lampCount));
  const lampHeads = new T.InstancedMesh(armGeo, lampHeadMat, Math.max(1, lampCount));
  lampPoles.count = lampHeads.count = lampCount;
  lampPositions.forEach((lp, i) => {
    DUMMY.position.set(lp.x, lp.y + 3.1, lp.z);
    DUMMY.rotation.set(0, lp.rot, 0);
    DUMMY.scale.set(1, 1, 1);
    DUMMY.updateMatrix();
    lampPoles.setMatrixAt(i, DUMMY.matrix);

    DUMMY.position.set(
      lp.x + Math.sin(lp.rot) * 0.72,
      lp.y + 6.18,
      lp.z + Math.cos(lp.rot) * 0.72,
    );
    DUMMY.updateMatrix();
    lampHeads.setMatrixAt(i, DUMMY.matrix);
  });
  const propsGroup = new T.Group();
  propsGroup.add(trunksMesh, crownsMesh, lampPoles, lampHeads);
  infraGroup.add(propsGroup);
  scene.add(infraGroup);

  // ─── Infrastructure Highlight Layer ───────────────────────────
  const infraHighlightGroup = new T.Group();
  scene.add(infraHighlightGroup);
  const infraData = extractInfrastructure(city);

  // Materials for each infrastructure type
  const infraMaterials: Record<string, T.Material> = {
    bridges:        new T.LineBasicMaterial({ color: 0xe09b21, linewidth: 4, transparent: true, opacity: 0.95 }),
    pipelines:      new T.LineBasicMaterial({ color: 0x2b87a8, linewidth: 3, transparent: true, opacity: 0.9 }),
    roads:          new T.LineBasicMaterial({ color: 0x168474, linewidth: 3, transparent: true, opacity: 0.85 }),
    universities:   new T.MeshBasicMaterial({ color: 0x5b6ea8, transparent: true, opacity: 0.55, side: T.DoubleSide }),
    hospitals:      new T.MeshBasicMaterial({ color: 0xd93829, transparent: true, opacity: 0.55, side: T.DoubleSide }),
    industrial:     new T.MeshBasicMaterial({ color: 0x586e75, transparent: true, opacity: 0.5, side: T.DoubleSide }),
    railway:        new T.LineBasicMaterial({ color: 0x8B4513, linewidth: 4, transparent: true, opacity: 0.9 }),
    parks:          new T.MeshBasicMaterial({ color: 0x29a860, transparent: true, opacity: 0.5, side: T.DoubleSide }),
    public_transport: new T.MeshBasicMaterial({ color: 0x235963, transparent: true, opacity: 0.6, side: T.DoubleSide }),
  };

  // Glow (additive blending) versions for pulse effect
  const infraGlowMaterials: Record<string, T.Material> = {
    bridges:      new T.LineBasicMaterial({ color: 0xffcc44, linewidth: 8, transparent: true, opacity: 0.3, blending: T.AdditiveBlending }),
    pipelines:    new T.LineBasicMaterial({ color: 0x44ccff, linewidth: 7, transparent: true, opacity: 0.25, blending: T.AdditiveBlending }),
    roads:        new T.LineBasicMaterial({ color: 0x44ffcc, linewidth: 7, transparent: true, opacity: 0.25, blending: T.AdditiveBlending }),
    universities: new T.MeshBasicMaterial({ color: 0x8899ff, transparent: true, opacity: 0.2, side: T.DoubleSide, blending: T.AdditiveBlending }),
    hospitals:    new T.MeshBasicMaterial({ color: 0xff5566, transparent: true, opacity: 0.2, side: T.DoubleSide, blending: T.AdditiveBlending }),
    industrial:   new T.MeshBasicMaterial({ color: 0x88aacc, transparent: true, opacity: 0.2, side: T.DoubleSide, blending: T.AdditiveBlending }),
    railway:      new T.LineBasicMaterial({ color: 0xdd8844, linewidth: 8, transparent: true, opacity: 0.3, blending: T.AdditiveBlending }),
    parks:        new T.MeshBasicMaterial({ color: 0x44ff88, transparent: true, opacity: 0.2, side: T.DoubleSide, blending: T.AdditiveBlending }),
    public_transport: new T.MeshBasicMaterial({ color: 0x44aaff, transparent: true, opacity: 0.25, side: T.DoubleSide, blending: T.AdditiveBlending }),
  };

  // Flow line offset state for animated dash
  const pipelineFlowLines: T.Line[] = [];
  const pulseMeshes: T.Object3D[] = [];
  let activeInfraType: InfrastructureType | null = null;

  // Underground pipeline group: tubes shown below ground
  const undergroundGroup = new T.Group();
  undergroundGroup.visible = false;
  scene.add(undergroundGroup);

  function buildInfraHighlights(type: InfrastructureType) {
    infraHighlightGroup.clear();
    undergroundGroup.clear();
    pipelineFlowLines.length = 0;
    pulseMeshes.length = 0;
    activeInfraType = type;

    const items = infraData.get(type) ?? [];
    if (!items.length) return;

    const mat = infraMaterials[type];
    const glowMat = infraGlowMaterials[type];
    if (!mat) return;

    for (const item of items) {
      if (Array.isArray(item.geometry)) {
        // Line geometry (roads, bridges, railway, pipelines)
        const path = item.geometry as [number, number][];
        if (path.length < 2) continue;

        const yBase = type === 'pipelines' ? -4.5 : (type === 'bridges' ? 2.5 : 1.5);
        const pts = path.map(p => new T.Vector3(p[0], yBase, p[1]));
        const geo = new T.BufferGeometry().setFromPoints(pts);
        const lineMesh = new T.Line(geo, mat);
        infraHighlightGroup.add(lineMesh);

        // Glow
        const geoG = new T.BufferGeometry().setFromPoints(pts);
        const glowLine = new T.Line(geoG, glowMat);
        infraHighlightGroup.add(glowLine);
        pulseMeshes.push(glowLine);

        // For pipelines: also add underground 3D tubes
        if (type === 'pipelines') {
          const curve = new T.CatmullRomCurve3(pts);
          const tubeGeo = new T.TubeGeometry(curve, Math.max(8, path.length), 0.55, 6, false);
          const tubeMat2 = new T.MeshStandardMaterial({ color: 0x1a6fa8, metalness: 0.75, roughness: 0.3, transparent: true, opacity: 0.88 });
          const tube = new T.Mesh(tubeGeo, tubeMat2);
          undergroundGroup.add(tube);

          // Flow line inside tube
          const dashMat = new T.LineDashedMaterial({ color: 0x44ccff, linewidth: 2, dashSize: 12, gapSize: 8, transparent: true, opacity: 0.85 });
          const flowPts = path.map(p => new T.Vector3(p[0], -4.5, p[1]));
          const flowGeo = new T.BufferGeometry().setFromPoints(flowPts);
          const flowLine = new T.Line(flowGeo, dashMat);
          flowLine.computeLineDistances();
          undergroundGroup.add(flowLine);
          pipelineFlowLines.push(flowLine);
        }

        // For bridges: add end markers
        if (type === 'bridges') {
          for (const ep of [path[0], path[path.length - 1]]) {
            const ringGeo = new T.RingGeometry(2.5, 4.5, 24);
            const ringMat2 = new T.MeshBasicMaterial({ color: 0xffcc44, transparent: true, opacity: 0.5, side: T.DoubleSide, blending: T.AdditiveBlending });
            const ring = new T.Mesh(ringGeo, ringMat2);
            ring.rotation.x = -Math.PI / 2;
            ring.position.set(ep[0], 2.6, ep[1]);
            infraHighlightGroup.add(ring);
            pulseMeshes.push(ring);
          }
        }

      } else {
        // Area geometry (buildings: universities, hospitals, industrial, parks)
        const area = item.geometry as { rings: [number, number][][]; height: number };
        const rings = area.rings.map(r => r.length > 1 ? r.slice(0, -1) : r);
        if (!rings[0] || rings[0].length < 3) continue;
        const h = (area.height || 6) + 1;

        try {
          const vectors = rings.map(r => r.map(([x, y]) => new T.Vector2(x, y)));
          const shape = new T.Shape(vectors[0]);
          const shapeGeo = new T.ShapeGeometry(shape);
          shapeGeo.rotateX(-Math.PI / 2);

          // Highlight cap on top of building
          const capMesh = new T.Mesh(shapeGeo, mat);
          capMesh.position.y = h;
          infraHighlightGroup.add(capMesh);

          // Glow halo above
          const glowGeo = new T.ShapeGeometry(shape);
          glowGeo.rotateX(-Math.PI / 2);
          const haloMesh = new T.Mesh(glowGeo, glowMat);
          haloMesh.position.y = h + 1.5;
          infraHighlightGroup.add(haloMesh);
          pulseMeshes.push(haloMesh);

          // Outline rings on rooftop perimeter
          for (const ring of rings) {
            const outPts = [...ring, ring[0]].map(p => new T.Vector3(p[0], h + 0.5, p[1]));
            const outGeo = new T.BufferGeometry().setFromPoints(outPts);
            const outLine = new T.Line(outGeo, mat);
            infraHighlightGroup.add(outLine);
          }
        } catch { /* skip bad geometry */ }
      }
    }

    // Show underground tubes for pipelines
    undergroundGroup.visible = type === 'pipelines';
  }

  function clearInfraHighlights() {
    infraHighlightGroup.clear();
    undergroundGroup.clear();
    pipelineFlowLines.length = 0;
    pulseMeshes.length = 0;
    activeInfraType = null;
    undergroundGroup.visible = false;
  }

  // Economic Activity Markers (subtle translucent vertical beacon columns scaled by ward GDP share)
  const econGroup = new T.Group();
  const econCols: Partial<Record<WardId, T.Mesh>> = {};
  for (const wDef of INDORE_WARDS) {
    const colGeo = new T.CylinderGeometry(24, 34, 1, 20);
    const colMat = new T.MeshStandardMaterial({
      color: wDef.hex,
      transparent: true,
      opacity: 0.58,
      roughness: 0.4,
    });
    const m = new T.Mesh(colGeo, colMat);
    m.position.set(wDef.centroid[0], 20, wDef.centroid[1]);
    econCols[wDef.id] = m;
    econGroup.add(m);
  }
  econGroup.visible = false;
  scene.add(econGroup);

  // Cash-Flow Inter-Ward Arcs (curved architectural ribbons connecting wards to core W1/W2/W3)
  const cashFlowGroup = new T.Group();
  const pairs: [WardId, WardId, number][] = [
    ["W2", "W1", 1.0],
    ["W3", "W2", 0.9],
    ["W3", "W1", 0.85],
    ["W4", "W1", 0.65],
    ["W6", "W1", 0.7],
    ["W5", "W1", 0.55],
    ["W4", "W2", 0.6],
  ];
  for (const [from, to, weight] of pairs) {
    const a = WARD_BY_ID[from].centroid;
    const b = WARD_BY_ID[to].centroid;
    const mid: [number, number] = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
    const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const curve = new T.QuadraticBezierCurve3(
      new T.Vector3(a[0], 28, a[1]),
      new T.Vector3(mid[0], 95 + dist * 0.14, mid[1]),
      new T.Vector3(b[0], 28, b[1]),
    );
    const tubeGeo = new T.TubeGeometry(curve, 30, 5 + weight * 8, 8, false);
    const tubeMat = new T.MeshBasicMaterial({
      color: weight > 0.8 ? 0x1fa875 : 0xd49b28,
      transparent: true,
      opacity: 0.62,
    });
    cashFlowGroup.add(new T.Mesh(tubeGeo, tubeMat));
  }
  cashFlowGroup.visible = false;
  scene.add(cashFlowGroup);

  // Live Traffic Signal Gantries
  const signalArmsFlat = sim.signals.flatMap((sig) =>
    sig.arms.map((arm) => ({ sig, arm })),
  );
  const sigCount = signalArmsFlat.length;
  const sigPoles = new T.InstancedMesh(
    new T.CylinderGeometry(0.14, 0.18, 5.4, 6),
    new T.MeshStandardMaterial({ color: 0x2f363a, roughness: 0.55, metalness: 0.6 }),
    Math.max(1, sigCount),
  );
  const sigBoxes = new T.InstancedMesh(
    new T.BoxGeometry(0.56, 1.55, 0.42),
    new T.MeshStandardMaterial({ color: 0x1e2225, roughness: 0.6 }),
    Math.max(1, sigCount),
  );
  const sigLampGeo = new T.SphereGeometry(0.18, 8, 6);
  const sigRed = new T.InstancedMesh(sigLampGeo, new T.MeshBasicMaterial({ color: 0xffffff }), Math.max(1, sigCount));
  const sigYel = new T.InstancedMesh(sigLampGeo, new T.MeshBasicMaterial({ color: 0xffffff }), Math.max(1, sigCount));
  const sigGrn = new T.InstancedMesh(sigLampGeo, new T.MeshBasicMaterial({ color: 0xffffff }), Math.max(1, sigCount));
  sigPoles.count = sigBoxes.count = sigRed.count = sigYel.count = sigGrn.count = sigCount;

  signalArmsFlat.forEach(({ arm }, i) => {
    const faceAngle = arm.heading + Math.PI;
    const fx = Math.sin(faceAngle);
    const fz = Math.cos(faceAngle);
    DUMMY.position.set(arm.poleX, arm.elevation + 2.7, arm.poleZ);
    DUMMY.rotation.set(0, faceAngle, 0);
    DUMMY.scale.set(1, 1, 1);
    DUMMY.updateMatrix();
    sigPoles.setMatrixAt(i, DUMMY.matrix);

    DUMMY.position.set(arm.poleX, arm.elevation + 5.15, arm.poleZ);
    DUMMY.updateMatrix();
    sigBoxes.setMatrixAt(i, DUMMY.matrix);

    DUMMY.position.set(arm.poleX + fx * 0.22, arm.elevation + 5.58, arm.poleZ + fz * 0.22);
    DUMMY.updateMatrix();
    sigRed.setMatrixAt(i, DUMMY.matrix);
    DUMMY.position.set(arm.poleX + fx * 0.22, arm.elevation + 5.15, arm.poleZ + fz * 0.22);
    DUMMY.updateMatrix();
    sigYel.setMatrixAt(i, DUMMY.matrix);
    DUMMY.position.set(arm.poleX + fx * 0.22, arm.elevation + 4.72, arm.poleZ + fz * 0.22);
    DUMMY.updateMatrix();
    sigGrn.setMatrixAt(i, DUMMY.matrix);
  });
  const signalsGroup = new T.Group();
  signalsGroup.add(sigPoles, sigBoxes, sigRed, sigYel, sigGrn);
  scene.add(signalsGroup);

  // Dynamic Live Traffic Density Ribbons
  const activeEdges = sim.edgeGeoms.filter(
    (eg) => sim.coreSet.has(eg.from) && sim.coreSet.has(eg.to) && eg.length > 3,
  );
  const densityPositions = new Float32Array(activeEdges.length * 6 * 3);
  const densityColors = new Float32Array(activeEdges.length * 6 * 3);
  activeEdges.forEach((eg, idx) => {
    const hw = Math.max(1.8, eg.halfWidth * 0.85);
    const y = eg.elevation + 0.16;
    const ln = leftNormal(eg.tx, eg.tz);
    const off = eg.oneWay ? 0 : hw * 0.45;
    const ax = eg.ax + ln[0] * off;
    const az = eg.az + ln[1] * off;
    const bx = eg.bx + ln[0] * off;
    const bz = eg.bz + ln[1] * off;
    const w = hw * (eg.oneWay ? 0.92 : 0.42);
    const ox = ln[0] * w;
    const oz = ln[1] * w;
    const base = idx * 18;
    densityPositions.set(
      [
        ax + ox, y, az + oz,
        ax - ox, y, az - oz,
        bx + ox, y, bz + oz,
        bx + ox, y, bz + oz,
        ax - ox, y, az - oz,
        bx - ox, y, bz - oz,
      ],
      base,
    );
    for (let k = 0; k < 6; k++) {
      densityColors[base + k * 3] = COLOR_GREEN.r;
      densityColors[base + k * 3 + 1] = COLOR_GREEN.g;
      densityColors[base + k * 3 + 2] = COLOR_GREEN.b;
    }
  });
  const densityGeo = new T.BufferGeometry();
  densityGeo.setAttribute("position", new T.BufferAttribute(densityPositions, 3));
  const densityColorAttr = new T.BufferAttribute(densityColors, 3);
  densityGeo.setAttribute("color", densityColorAttr);
  const densityMat = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const densityMesh = new T.Mesh(densityGeo, densityMat);
  densityMesh.visible = false;
  scene.add(densityMesh);

  // Instanced Vehicles (6 realistic Indian classes including Trucks!)
  const MAX_PER_KIND = 1800;  // Increased for very dense traffic (was 850)
  const vBodyMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.24 });
  const vGlassMat = new T.MeshStandardMaterial({ color: 0x263238, roughness: 0.2, metalness: 0.5 });
  const vYellowMat = new T.MeshStandardMaterial({ color: 0xe3b129, roughness: 0.5 });
  const vBrakeMat = new T.MeshBasicMaterial({ color: 0xffffff });
  const vWheelMat = new T.MeshStandardMaterial({ color: 0x1d1f21, roughness: 0.9 });
  const vCargoMat = new T.MeshStandardMaterial({ color: 0xc2b8a8, roughness: 0.8 });

  const makeGroup = (
    bodyGeo: T.BufferGeometry,
    cabinGeo: T.BufferGeometry | undefined,
    cabinMat: T.Material,
    brakeGeo: T.BufferGeometry,
  ): VehicleMeshGroup => {
    const body = new T.InstancedMesh(bodyGeo, vBodyMat, MAX_PER_KIND);
    body.castShadow = true;
    body.count = 0;
    body.frustumCulled = false;
    scene.add(body);

    let cabin: T.InstancedMesh | undefined;
    if (cabinGeo) {
      cabin = new T.InstancedMesh(cabinGeo, cabinMat, MAX_PER_KIND);
      cabin.count = 0;
      cabin.frustumCulled = false;
      scene.add(cabin);
    }

    const brake = new T.InstancedMesh(brakeGeo, vBrakeMat, MAX_PER_KIND);
    brake.count = 0;
    brake.frustumCulled = false;
    scene.add(brake);

    return { body, cabin, brake, maxCount: MAX_PER_KIND };
  };

  const vehicleGroups: Record<VehicleKind, VehicleMeshGroup> = {
    car: makeGroup(
      new T.BoxGeometry(1.95, 0.88, 4.5), // Larger, more visible body
      new T.BoxGeometry(1.68, 0.72, 2.6), // Taller cabin
      vGlassMat,
      new T.BoxGeometry(1.6, 0.26, 0.18), // Bigger brake lights
    ),
    two_wheeler: makeGroup(
      new T.BoxGeometry(0.68, 0.92, 2.25), // More visible motorcycle
      new T.BoxGeometry(0.62, 0.78, 0.75),
      vWheelMat,
      new T.BoxGeometry(0.42, 0.20, 0.14),
    ),
    auto: makeGroup(
      new T.BoxGeometry(1.52, 1.05, 3.05), // Iconic auto-rickshaw size
      new T.BoxGeometry(1.42, 0.88, 2.4),
      vYellowMat,
      new T.BoxGeometry(1.15, 0.22, 0.14),
    ),
    delivery: makeGroup(
      new T.BoxGeometry(2.15, 2.25, 5.25), // Visible delivery van
      new T.BoxGeometry(1.92, 1.05, 1.35),
      vGlassMat,
      new T.BoxGeometry(1.75, 0.26, 0.16),
    ),
    truck: makeGroup(
      new T.BoxGeometry(2.55, 3.15, 6.0), // Large truck cargo
      new T.BoxGeometry(2.35, 2.45, 2.15), // Forward cab
      vCargoMat,
      new T.BoxGeometry(2.15, 0.32, 0.18),
    ),
    bus: makeGroup(
      new T.BoxGeometry(2.65, 3.15, 11.5), // Full-size bus
      new T.BoxGeometry(2.68, 1.05, 10.8), // Large windows
      vGlassMat,
      new T.BoxGeometry(2.35, 0.32, 0.18),
    ),
  };

  // Instanced Pedestrians - highly visible miniature figures
  const MAX_PEDS = 6000;  // Increased for very dense pedestrian traffic (was 3200)
  const pedBody = new T.InstancedMesh(
    new T.CylinderGeometry(0.28, 0.32, 1.55, 8), // Larger, more visible
    new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 }),
    MAX_PEDS,
  );
  const pedHead = new T.InstancedMesh(
    new T.SphereGeometry(0.22, 8, 7), // Larger head
    new T.MeshStandardMaterial({ color: 0x6e4d3c, roughness: 0.82 }),
    MAX_PEDS,
  );
  pedBody.count = pedHead.count = 0;
  pedBody.castShadow = true; // Pedestrians cast shadows
  pedHead.castShadow = true;
  pedBody.frustumCulled = pedHead.frustumCulled = false;
  scene.add(pedBody, pedHead);

  let lastDensityUpdate = -1;

  function sync(
    curSim: IndoreSimulation,
    mode: MapVisualMode,
    layers: LayerVisibility,
    visibility: VehicleVisibility,
    heatmapMode: HeatmapMode,
    selectedWard: WardId | null,
    economy: CityEconomyBundle,
    cameraDist: number,
    elapsedSec: number,
    infraType: InfrastructureType | null,
  ) {
    const isClose = cameraDist < 3400;
    const isUltraFar = cameraDist > 6000;

    infraGroup.visible = layers.infrastructure;
    allBuildingsGroup.visible = layers.buildings;
    wallsGroup.visible = layers.buildings && cameraDist < 7500; // Increased visibility range
    parapetsGroup.visible = layers.buildings && cameraDist < 4200; // Increased range
    propsGroup.visible = layers.infrastructure && cameraDist < 5000; // Increased range
    signalsGroup.visible = curSim.signalsEnabled && layers.infrastructure && cameraDist < 4200; // Increased range
    
    // Make craft layer detail objects visible at reasonable distances
    craftGroup.visible = layers.buildings;
    for (const obj of detailObjects) {
      obj.visible = cameraDist < 5500; // Windows and details visible further out
    }

    // Update Six-Ward ground overlays & Heatmap colors
    const showHeatmap = heatmapMode !== "off";
    wardFillGroup.visible = layers.wards || showHeatmap;
    wardBorderGroup.visible = layers.wards || showHeatmap;

    for (const wDef of INDORE_WARDS) {
      const fMat = wardFillMats[wDef.id];
      const bMat = wardBorderMats[wDef.id];
      const isSelected = selectedWard === wDef.id;
      if (showHeatmap) {
        const val = economy.wards[wDef.id].metrics[heatmapMode];
        const [r, g, b] = heatmapColorRGB(val);
        fMat.color.setRGB(r, g, b);
        fMat.opacity = isSelected ? 0.52 : selectedWard ? 0.28 : 0.42;
      } else {
        fMat.color.setHex(wDef.hex);
        fMat.opacity = isSelected ? 0.26 : selectedWard ? 0.05 : 0.1;
      }
      bMat.opacity = isSelected ? 1.0 : selectedWard ? 0.3 : 0.72;
    }

    // Economic Activity & Cash-Flow layers
    econGroup.visible = layers.economic;
    if (layers.economic) {
      for (const wDef of INDORE_WARDS) {
        const m = econCols[wDef.id];
        if (!m) continue;
        const h = 24 + economy.wards[wDef.id].gdpShare * 480;
        m.scale.set(1, h, 1);
        m.position.y = h / 2;
      }
    }
    cashFlowGroup.visible = layers.cashFlow;

    // Water shimmer
    textures.water.offset.x = (elapsedSec * 0.012) % 1;

    // Traffic density ribbons
    const showDensity = layers.trafficDensity && (mode === "density" || mode === "simulation");
    densityMesh.visible = showDensity;
    if (showDensity) {
      densityMat.opacity = mode === "density" ? 0.88 : 0.44;
      if (lastDensityUpdate < 0 || elapsedSec - lastDensityUpdate > 0.25) {
        lastDensityUpdate = elapsedSec;
        const arr = densityColorAttr.array as Float32Array;
        for (let i = 0; i < activeEdges.length; i++) {
          const tier = curSim.edgeTier[activeEdges[i].index];
          const col = tier === 2 ? COLOR_RED : tier === 1 ? COLOR_YELLOW : COLOR_GREEN;
          const base = i * 18;
          for (let k = 0; k < 6; k++) {
            arr[base + k * 3] = col.r;
            arr[base + k * 3 + 1] = col.g;
            arr[base + k * 3 + 2] = col.b;
          }
        }
        densityColorAttr.needsUpdate = true;
      }
    }

    // Signals
    if (signalsGroup.visible && sigCount > 0) {
      for (let i = 0; i < sigCount; i++) {
        const { sig, arm } = signalArmsFlat[i];
        const col = curSim.getSignalPhaseColor(sig.id, arm.phase);
        sigRed.setColorAt(i, col === "red" ? COLOR_RED : COLOR_DIM_LIGHT);
        sigYel.setColorAt(i, col === "yellow" ? COLOR_YELLOW : COLOR_DIM_LIGHT);
        sigGrn.setColorAt(i, col === "green" ? COLOR_GREEN : COLOR_DIM_LIGHT);
      }
      if (sigRed.instanceColor) sigRed.instanceColor.needsUpdate = true;
      if (sigYel.instanceColor) sigYel.instanceColor.needsUpdate = true;
      if (sigGrn.instanceColor) sigGrn.instanceColor.needsUpdate = true;
    }

    // Vehicles
    const showVehicles = layers.vehicles && !isUltraFar;
    const counters: Record<VehicleKind, number> = {
      car: 0,
      two_wheeler: 0,
      auto: 0,
      bus: 0,
      delivery: 0,
      truck: 0,
    };

    if (showVehicles) {
      for (let i = 0; i < curSim.vehicles.length; i++) {
        const v = curSim.vehicles[i];
        if (!visibility[v.kind]) continue;
        const idx = counters[v.kind];
        const grp = vehicleGroups[v.kind];
        if (idx >= grp.maxCount) continue;
        counters[v.kind] = idx + 1;

        const sinH = Math.sin(v.heading);
        const cosH = Math.cos(v.heading);

        const bodyY =
          v.kind === "bus" || v.kind === "truck"
            ? 1.48
            : v.kind === "delivery"
              ? 1.12
              : v.kind === "auto"
                ? 0.56
                : v.kind === "two_wheeler"
                  ? 0.52
                  : 0.56;
        DUMMY.position.set(v.x, v.y + bodyY, v.z);
        DUMMY.rotation.set(v.pitch ?? 0, v.heading, 0, 'YXZ');
        DUMMY.scale.set(1, 1, 1);
        DUMMY.updateMatrix();
        grp.body.setMatrixAt(idx, DUMMY.matrix);
        grp.body.setColorAt(idx, COLOR.setHex(v.color));

        if (grp.cabin) {
          if (v.kind === "car") {
            DUMMY2.position.set(v.x - sinH * 0.16, v.y + 1.16, v.z - cosH * 0.16);
          } else if (v.kind === "two_wheeler") {
            DUMMY2.position.set(v.x - sinH * 0.12, v.y + 1.16, v.z - cosH * 0.12);
          } else if (v.kind === "auto") {
            DUMMY2.position.set(v.x - sinH * 0.18, v.y + 1.32, v.z - cosH * 0.18);
          } else if (v.kind === "delivery") {
            DUMMY2.position.set(v.x + sinH * 1.65, v.y + 1.24, v.z + cosH * 1.65);
          } else if (v.kind === "truck") {
            DUMMY2.position.set(v.x + sinH * 2.55, v.y + 1.16, v.z + cosH * 2.55);
          } else {
            DUMMY2.position.set(v.x, v.y + 2.02, v.z);
          }
          if (v.pitch) DUMMY2.position.y -= Math.sin(v.pitch) * ((DUMMY2.position.x - v.x) * sinH + (DUMMY2.position.z - v.z) * cosH);
          DUMMY2.rotation.copy(DUMMY.rotation);
          DUMMY2.scale.set(1, 1, 1);
          DUMMY2.updateMatrix();
          grp.cabin.setMatrixAt(idx, DUMMY2.matrix);
        }

        if (grp.brake) {
          const backOff =
            v.kind === "bus"
              ? 5.22
              : v.kind === "truck"
                ? 2.75
                : v.kind === "delivery"
                  ? 2.38
                  : v.kind === "car"
                    ? 2.08
                    : v.kind === "auto"
                      ? 1.38
                      : 0.98;
          const bY = v.kind === "bus" || v.kind === "truck" ? 0.95 : 0.62;
          DUMMY2.position.set(v.x - sinH * backOff, v.y + bY, v.z - cosH * backOff);
          if (v.pitch) DUMMY2.position.y -= Math.sin(v.pitch) * ((DUMMY2.position.x - v.x) * sinH + (DUMMY2.position.z - v.z) * cosH);
          DUMMY2.rotation.copy(DUMMY.rotation);
          DUMMY2.scale.set(1, 1, 1);
          DUMMY2.updateMatrix();
          grp.brake.setMatrixAt(idx, DUMMY2.matrix);
          grp.brake.setColorAt(idx, v.braking ? COLOR_BRAKE_ON : COLOR_BRAKE_OFF);
        }
      }
    }

    for (const k of VEHICLE_KINDS) {
      const grp = vehicleGroups[k];
      grp.body.count = counters[k];
      grp.body.instanceMatrix.needsUpdate = true;
      if (grp.body.instanceColor) grp.body.instanceColor.needsUpdate = true;
      if (grp.cabin) {
        grp.cabin.count = counters[k];
        grp.cabin.instanceMatrix.needsUpdate = true;
      }
      if (grp.brake) {
        grp.brake.count = counters[k];
        grp.brake.instanceMatrix.needsUpdate = true;
        if (grp.brake.instanceColor) grp.brake.instanceColor.needsUpdate = true;
      }
    }

    // Pedestrians - always visible like miniature figures in diorama
    if (layers.pedestrians && curSim.pedestriansEnabled && cameraDist < 4500) { // Increased range
      const pCount = Math.min(MAX_PEDS, curSim.pedestrians.length);
      pedBody.count = pedHead.count = pCount;
      for (let i = 0; i < pCount; i++) {
        const p = curSim.pedestrians[i];
        const bob = p.mode === "waiting" ? 0 : Math.abs(Math.sin(p.phase)) * 0.08;
        DUMMY.position.set(p.x, p.y + 0.62 + bob, p.z);
        DUMMY.rotation.set(0, p.heading, p.mode === "waiting" ? 0 : Math.sin(p.phase) * 0.06);
        DUMMY.scale.set(1, 1, 1);
        DUMMY.updateMatrix();
        pedBody.setMatrixAt(i, DUMMY.matrix);
        pedBody.setColorAt(i, COLOR.setHex(p.color));

        DUMMY.position.set(p.x, p.y + 1.38 + bob, p.z);
        DUMMY.rotation.set(0, p.heading, 0);
        DUMMY.updateMatrix();
        pedHead.setMatrixAt(i, DUMMY.matrix);
      }
      pedBody.instanceMatrix.needsUpdate = true;
      if (pedBody.instanceColor) pedBody.instanceColor.needsUpdate = true;
      pedHead.instanceMatrix.needsUpdate = true;
    } else {
      pedBody.count = pedHead.count = 0;
    }

    // Infrastructure highlights with animated pulse + flow
    const pulseFactor = 0.5 + 0.5 * Math.sin(elapsedSec * 2.8);

    if (infraType !== activeInfraType) {
      if (infraType) buildInfraHighlights(infraType);
      else clearInfraHighlights();
    }

    // Animate pulse meshes (glow + rings)
    for (const obj of pulseMeshes) {
      if (obj instanceof T.Mesh && obj.material instanceof T.Material) {
        (obj.material as T.MeshBasicMaterial).opacity = 0.12 + pulseFactor * 0.22;
        obj.material.needsUpdate = true;
      } else if (obj instanceof T.Line && obj.material instanceof T.Material) {
        (obj.material as T.LineBasicMaterial).opacity = 0.15 + pulseFactor * 0.25;
        obj.material.needsUpdate = true;
      }
    }

    // Animate flow lines (pipeline dash offset)
    for (const fl of pipelineFlowLines) {
      if (fl.material instanceof T.LineDashedMaterial) {
        (fl.material as unknown as { dashOffset: number }).dashOffset = -(elapsedSec * 18);
      }
    }
  }

  function setSunShadowTarget(x: number, z: number) {
    const sx = Math.round(x / 150) * 150;
    const sz = Math.round(z / 150) * 150;
    sun.target.position.set(sx, 0, sz);
    sun.position.set(sx + 1600, 2200, sz - 1050);
    sun.target.updateMatrixWorld();
  }

  return {
    scene,
    sync,
    setSunShadowTarget,
    dispose() {
      textures.dispose();
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh || obj instanceof T.InstancedMesh || obj instanceof T.Line) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}
