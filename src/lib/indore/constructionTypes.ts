import type { Vector3, Group, Box3, Mesh } from "three";

export type InfrastructureConstructionType =
  | "bridge"
  | "flyover"
  | "road"
  | "pipeline"
  | "drainage"
  | "footbridge"
  | "road_widening";
export interface InfrastructureConfig {
  lanes: number;
  width: number;
  elevation: number;
  curveRadius: number;
  material: "asphalt" | "concrete" | "steel";
  includeGuardrails: boolean;
  includePedestrian: boolean;
}
export interface ValidationError {
  code: string;
  message: string;
  severity: "error" | "warning";
}
export interface ValidationWarning {
  code: string;
  message: string;
  impact: string;
}
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}
export interface InfrastructureGeometry {
  centerline: Vector3[];
  root: Group;
  deck: Mesh;
  ramps: Mesh[];
  guardrails: Mesh[];
  piers: Mesh[];
  supports: Vector3[];
  markers: Group[];
  bounds: Box3;
}
export interface ProposedInfrastructure {
  id: string;
  type: InfrastructureConstructionType;
  start: number;
  end: number;
  widened: number[];
  geometry: InfrastructureGeometry;
  config: InfrastructureConfig;
  length: number;
  cost: number | null;
}
export interface Suggestion {
  id: string;
  type: InfrastructureConstructionType;
  startVertex: number;
  endVertex: number;
  reason: string;
  priority: "high" | "medium" | "low";
  estimatedImprovement: string;
  score?: number;
  crossesWater?: boolean;
  shortcutLength?: number;
  widenedLanes?: number;
}
export interface CongestionPoint {
  edgeIndex: number;
  vcRatio: number;
  avgDelay: number;
}
export interface ConnectivityGap {
  area1: number;
  area2: number;
  detourLength: number;
  directDistance: number;
  startVertex: number;
  endVertex: number;
}
export interface BridgeSuggestion extends Suggestion {
  crossesWater: boolean;
  shortcutLength: number;
}
export interface MetricDetail {
  label: string;
  value: string;
  color?: string;
}
export interface MetricCard {
  label: string;
  value: string;
  unit?: string;
  color?: string;
  trend?: "up" | "down" | "neutral";
  collapsible?: boolean;
  details?: MetricDetail[];
}
export interface ConstructionState {
  mode: InfrastructureConstructionType | null;
  phase: "idle" | "selecting_start" | "selecting_end" | "previewing";
  startPoint: number | null;
  endPoint: number | null;
  config: InfrastructureConfig;
  preview: ProposedInfrastructure | null;
  validation: ValidationResult | null;
  built: ProposedInfrastructure[];
  underground: boolean;
  suggestions: Suggestion[];
  showingSuggestions: boolean;
}
export const utility = (t: InfrastructureConstructionType) =>
  t === "pipeline" || t === "drainage";
export const elevated = (t: InfrastructureConstructionType) =>
  t === "bridge" || t === "flyover" || t === "footbridge";
export function defaults(
  type: InfrastructureConstructionType,
): InfrastructureConfig {
  return {
    lanes: type === "footbridge" ? 1 : 2,
    width: utility(type) ? 1 : type === "footbridge" ? 3 : 7,
    elevation: utility(type) ? -3 : elevated(type) ? 6 : 0,
    curveRadius: 50,
    material:
      type === "road" || type === "road_widening" ? "asphalt" : "concrete",
    includeGuardrails: elevated(type),
    includePedestrian: false,
  };
}
