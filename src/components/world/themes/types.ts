import type * as T from "three";
import type { CityRenderSnapshot } from "@/lib/engine/types";
import type { Pt } from "../plan";

export type ThemeId = "city" | "coastal" | "beach" | "mountain";

export type Batch = {
  geo: T.BufferGeometry;
  matrices: T.Matrix4[];
  colors: T.Color[];
  ward: number[];
  /** Optional roughness override for material */
  roughness?: number;
  /** Optional metalness override for material */
  metalness?: number;
  /** Whether to apply flatShading */
  flatShading?: boolean;
  /** Optional LOD tag: if true, hidden when camera zoom < lodMinZoom */
  isDetail?: boolean;
};

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  subtitle: string;
  waterBody: string;
  wardNames: [string, string, string, string, string, string];
  /** Colors for minimap, 2D fallback & viewport background */
  palette: {
    land: string;
    water: string;
    waterStroke: string;
    road: string;
    flood: string;
    bgRadial: string;
    bgDot: string;
    accent: string;
    sunColor: number;
    sunIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    rainColor: string;
    bridgeDeck: string;
    bridgeRail: string;
    bridgePier: string;
  };
  /** SVG path string for water in minimap viewBox */
  minimapWaterPath: string;
  minimapWaterWidth: number;
  /** Extra minimap SVG paths (e.g. dam, breakwater, cliffs, dunes) */
  minimapExtras?: Array<{
    d: string;
    stroke?: string;
    fill?: string;
    strokeWidth?: number;
    opacity?: number;
  }>;
  /** Label anchor coordinates [x, z] for W1..W6, Site A, Site B */
  labelAnchors: Pt[];
  /** Camera preset target overrides keyed by camera string */
  cameraTargets: Record<string, Pt>;
  /** World water centerline helper for fallback / placement */
  waterZ: (x: number) => number;
  waterHalfWidth: (x: number) => number;
}

export interface ThemeBuildResult {
  group: T.Group;
  /** Primary instanced mesh receiving ward choropleth tints */
  tintTargets: Array<{
    mesh: T.InstancedMesh;
    batch: Batch;
  }>;
  /** Animated water plane(s) */
  waterMeshes: Array<{
    mesh: T.Mesh;
    baseY: number;
    amp: number;
    freq: number;
    bobAmp: number;
    bobFreq: number;
  }>;
  /** Optional LOD detail meshes hidden when zoomed far out */
  detailObjects: T.Object3D[];
  /** Optional per-frame animation hook */
  animate?: (tMs: number, dt: number, snap: CityRenderSnapshot) => void;
  /** Optional per-snapshot update hook (e.g. for theme-specific reactive props) */
  onSnapshot?: (snap: CityRenderSnapshot, hero: boolean) => void;
  /** Bounds for rain drops [minX, maxX, minZ, maxZ] */
  rainBounds: [number, number, number, number];
  /** Flood plane placement [x, z, w, d, baseY] */
  floodBox: [number, number, number, number, number];
}

export interface ThemeConfig {
  meta: ThemeMeta;
  /** Map world bounds [minX, maxX, minZ, maxZ] centered at (390, 360) */
  bounds: [number, number, number, number];
  /** Shadow camera half-extent */
  shadowExtent: number;
  /** Build the Three.js geometry for this theme */
  build: (hero: boolean, expanded: boolean) => ThemeBuildResult;
}
