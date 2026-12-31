# Design Document

## Overview

This document describes the design of an interactive 3D infrastructure construction system for the CitiNeeti Indore digital twin. The system enables planners to design bridges, flyovers, roads, pipelines, and other infrastructure with realistic 3D geometry, intelligent placement suggestions, and functional traffic integration.

### Key Design Decisions

1. **Procedural Generation**: All infrastructure generated using Three.js primitives to minimize memory usage
2. **Intelligent Suggestions**: Rule-based engine identifies congestion points and suggests optimal infrastructure placement
3. **Functional Traffic Integration**: Vehicles dynamically reroute through new infrastructure with proper 3D elevation tracking
4. **Optimized Building Density**: Selected ward has reduced building density with increased road setback for construction clearance
5. **Enhanced UI**: Redesigned right panel with metric cards, visual hierarchy, and collapsible sections
6. **Preservation**: Builds on existing map renderer, network graph, and simulation without replacing core functionality

## Glossary

- **Infrastructure**: Physical structures such as bridges, flyovers, roads, pipelines, drainage, and pedestrian footbridges
- **Procedural Geometry**: 3D mesh generated algorithmically at runtime
- **Network Graph**: Road connectivity structure in `src/lib/indore/network.ts`
- **Snap Point**: Validated connection point on the existing road network
- **Preview Mode**: Visual feedback showing proposed infrastructure before confirmation
- **Suggestion Engine**: Rule-based system that identifies congestion points and recommends infrastructure
- **Spline**: Smooth curve defined by control points for road alignment
- **Deck**: Road surface of a bridge or flyover
- **Pier**: Support column for elevated infrastructure
- **Metric Card**: Visual UI component displaying a single traffic or infrastructure metric

## Architecture

### System Architecture

```mermaid
graph TB
    UI[Infrastructure UI Panel] --> CM[Construction Manager]
    UI --> SE[Suggestion Engine]
    
    CM --> VL[Validation Layer]
    CM --> PG[Procedural Geometry Generator]
    
    SE --> NA[Network Analyzer]
    SE --> VH[Visual Highlighter]
    
    NA --> NG[Network Graph]
    NA --> TM[Traffic Metrics]
    
    VL --> NG
    VL --> TG[Terrain & Geometry Analysis]
    
    PG --> BR[Bridge Builder]
    PG --> FL[Flyover Builder]
    PG --> DR[Drainage Builder]
    
    BR --> R3[Renderer Integration]
    FL --> R3
    DR --> R3
    
    R3 --> SC[Scene Manager]
    R3 --> TS[Traffic Simulation]
    
    SC --> M3[Map createMap function]
    TS --> NW[Network Module]
```

The architecture follows a layered approach:

1. **Presentation Layer**: React UI components for infrastructure selection and configuration
2. **Orchestration Layer**: ConstructionManager state machine coordinates the construction workflow
3. **Domain Layer**: Validation and geometry generation logic
4. **Infrastructure Layer**: Integration with existing Three.js scene and network graph

The design preserves the existing CitiNeeti architecture by:
- Extending the existing `createMap` function without replacing it
- Building on top of the existing network graph structure
- Integrating with the existing traffic simulation
- Using the same coordinate system and rendering pipeline

### Data Flow

1. User selects infrastructure type (e.g., "Draw Bridge")
2. User clicks on map to select start point → ConstructionManager requests snap to nearest road vertex
3. User clicks to select end point → ConstructionManager requests snap to nearest road vertex
4. ValidationLayer checks:
   - Both points are on the connected network
   - Path between points is feasible
   - No unacceptable collisions with buildings, terrain, or existing infrastructure
5. ProceduralGeometryGenerator creates preview geometry (green for valid, red for invalid)
6. User adjusts parameters (lanes, elevation, curve radius) → Preview updates
7. User confirms → ConstructionManager:
   - Requests final geometry from ProceduralGeometryGenerator
   - Requests network graph update from TrafficIntegration
   - Requests scene update from RendererIntegration
8. Infrastructure appears in the 3D scene and is included in traffic simulation

## Components and Interfaces

### InfrastructureConstructionPanel Component

React component for the construction UI.

**Props:**
```typescript
interface InfrastructureConstructionPanelProps {
  onStartConstruction: (type: InfrastructureConstructionType) => void;
  onConfirm: () => void;
  onCancel: () => void;
  onUpdateConfig: (config: Partial<InfrastructureConfig>) => void;
  constructionState: ConstructionState;
  disabled: boolean;
}
```

**Responsibilities:**
- Display infrastructure type buttons (Bridge, Flyover, Road, etc.)
- Show construction phase indicator (Select A, Select B, Review)
- Provide configuration controls (lanes, elevation, curve radius)
- Display validation errors and warnings
- Provide confirm/cancel actions

### ConstructionManager Class

Orchestrates the construction workflow as a state machine.

**Public Interface:**
```typescript
class ConstructionManager {
  constructor(graph: Graph, city: City, scene: THREE.Scene);
  
  startConstruction(type: InfrastructureConstructionType): void;
  onMapClick(vertex: number): void;
  confirmConstruction(): boolean;
  cancelConstruction(): void;
  updateConfig(config: Partial<InfrastructureConfig>): void;
  getState(): ConstructionState;
  dispose(): void;
}
```

**Responsibilities:**
- Manage construction state machine (idle → selecting_start → selecting_end → previewing)
- Coordinate validation, geometry generation, and scene updates
- Handle user interactions (clicks, config changes)
- Manage preview geometry lifecycle

### SuggestionEngine Module

Analyzes the network to recommend infrastructure placement.

**Public Interface:**
```typescript
function analyzeCongestion(graph: Graph, traffic: TrafficResult): CongestionPoint[];
function findGaps(graph: Graph, areas: Area[]): ConnectivityGap[];
function suggestBridges(graph: Graph, city: City, water: Area[]): BridgeSuggestion[];
function suggestFlyovers(graph: Graph, intersections: Intersection[]): FlyoverSuggestion[];
function highlightSuggestion(scene: THREE.Scene, suggestion: Suggestion): THREE.Group;
```

**Responsibilities:**
- Identify edges with high V/C ratio as congestion points
- Find disconnected subgraphs or long detours as connectivity gaps
- Suggest bridges at water crossings with high detour cost
- Suggest flyovers at congested intersections
- Generate visual highlights for suggested locations

### ValidationLayer Module

Validates infrastructure placement feasibility.

**Public Interface:**
```typescript
function validatePlacement(
  graph: Graph,
  city: City,
  startVertex: number,
  endVertex: number,
  config: InfrastructureConfig
): ValidationResult;

function checkCollision(
  position: THREE.Vector3,
  city: City,
  radius: number
): boolean;

function areConnected(
  graph: Graph,
  startVertex: number,
  endVertex: number
): boolean;
```

**Validation Rules:**
- Start and end points must be different
- Points must be on the strongly connected network component
- Minimum distance: 20 meters
- Curve radius must be achievable given distance
- Infrastructure must not clip through buildings (with configurable tolerance)
- Piers must not block existing roads

### ProceduralGeometryGenerator Module

Generates 3D meshes for infrastructure.

**Public Interface:**
```typescript
function generateBridgeGeometry(
  graph: Graph,
  startVertex: number,
  endVertex: number,
  config: InfrastructureConfig,
  city: City
): InfrastructureGeometry;

function generateFlyoverGeometry(...): InfrastructureGeometry;
function generateRoadGeometry(...): InfrastructureGeometry;
function generatePipelineGeometry(...): InfrastructureGeometry;
function generateDrainageGeometry(...): InfrastructureGeometry;
function generateFootbridgeGeometry(...): InfrastructureGeometry;
```

**Responsibilities:**
- Analyze road geometry at endpoints to determine entry/exit directions
- Generate smooth spline alignment using Hermite interpolation
- Calculate optimal pier positions with collision avoidance
- Generate deck, piers, guardrails, ramps using Three.js primitives
- Apply materials and LOD configuration

### TrafficIntegration Module

Integrates infrastructure into the network graph.

**Public Interface:**
```typescript
function integrateIntoNetwork(
  graph: Graph,
  infrastructure: ProposedInfrastructure,
  startVertex: number,
  endVertex: number
): Graph;

function updateVehicleElevation(
  vehicle: Vehicle,
  edge: Edge,
  progress: number,
  infrastructureMap: Map<string, InfrastructureGeometry>
): THREE.Vector3;
```

**Responsibilities:**
- Create new vertices along infrastructure path
- Create edges with appropriate capacity, speed, and lane count
- Connect infrastructure to existing network at endpoints
- Update strongly connected component
- Provide vehicle elevation lookup for 3D infrastructure

### Component Responsibilities Summary

| Component | Responsibility |
|-----------|---------------|
| **InfrastructureConstructionPanel** | UI for selecting infrastructure type, configuring parameters, and managing construction workflow |
| **ConstructionManager** | Orchestrates the construction process, maintains construction state, coordinates validation and generation |
| **ValidationLayer** | Checks feasibility of proposed infrastructure based on terrain, buildings, existing roads, and geometric constraints |
| **ProceduralGeometryGenerator** | Creates 3D meshes for infrastructure using splines, extrusions, and parametric surfaces |
| **BridgeBuilder** | Generates bridge decks, piers, guardrails, ramps, and transitions (part of ProceduralGeometryGenerator) |
| **FlyoverBuilder** | Generates grade-separated flyover geometry with entry/exit ramps |
| **RoadBuilder** | Generates new road segments with appropriate width and markings |
| **PipelineBuilder** | Generates underground pipeline routes with flow indicators |
| **DrainageBuilder** | Generates drainage network routes |
| **FootbridgeBuilder** | Generates pedestrian footbridge with stairs/ramps |
| **RendererIntegration** | Integrates generated infrastructure into the Three.js scene |
| **TrafficIntegration** | Updates the network graph and routing to include new infrastructure |

## Data Models

```typescript
// Infrastructure construction types
export type InfrastructureConstructionType =
  | "bridge"
  | "flyover"
  | "road"
  | "pipeline"
  | "drainage"
  | "footbridge"
  | "road_widening";

// Construction state
export interface ConstructionState {
  mode: InfrastructureConstructionType | null;
  phase: "idle" | "selecting_start" | "selecting_end" | "previewing";
  startPoint: number | null;
  endPoint: number | null;
  config: InfrastructureConfig;
  preview: ProposedInfrastructure | null;
  validation: ValidationResult | null;
  suggestions: Suggestion[];
  showingSuggestions: boolean;
}

// Infrastructure suggestions
export interface Suggestion {
  id: string;
  type: InfrastructureConstructionType;
  startVertex: number;
  endVertex: number;
  reason: string; // Brief explanation of benefit
  priority: "high" | "medium" | "low";
  estimatedImprovement: string; // e.g., "Reduces avg. travel time by 3.2 min"
}

export interface CongestionPoint {
  edgeIndex: number;
  vcRatio: number; // Volume/Capacity ratio
  avgDelay: number; // Minutes
}

export interface ConnectivityGap {
  area1: number; // Ward or area ID
  area2: number; // Ward or area ID
  detourLength: number; // Extra distance in meters
  directDistance: number; // Straight-line distance
}

export interface BridgeSuggestion extends Suggestion {
  crossesWater: boolean;
  shortcutLength: number; // Meters saved
}

// Infrastructure configuration
export interface InfrastructureConfig {
  lanes: number;
  width: number;
  elevation: number;
  curveRadius: number;
  material: "concrete" | "asphalt" | "steel";
  includeGuardrails: boolean;
}

// Proposed infrastructure
export interface ProposedInfrastructure {
  id: string;
  type: InfrastructureConstructionType;
  geometry: InfrastructureGeometry;
  config: InfrastructureConfig;
  cost: number;
  length: number;
}

// Generated 3D geometry
export interface InfrastructureGeometry {
  centerline: THREE.Vector3[];
  deck: THREE.Mesh | null;
  piers: THREE.Mesh[];
  guardrails: THREE.Mesh[];
  ramps: THREE.Mesh[];
  bounds: THREE.Box3;
}

// Validation result
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export interface ValidationError {
  code: string;
  message: string;
}

// Right panel metric card
export interface MetricCard {
  label: string;
  value: string;
  unit?: string;
  color?: string;
  trend?: "up" | "down" | "neutral";
  collapsible?: boolean;
  details?: MetricDetail[];
}

export interface MetricDetail {
  label: string;
  value: string;
}
```
  deck: THREE.Mesh | null;         // Road surface
  piers: THREE.Mesh[];             // Support columns
  guardrails: THREE.Mesh[];        // Safety barriers
  ramps: THREE.Mesh[];             // Entry/exit ramps
  markers: THREE.Group[];          // Lane markings, signs
  bounds: THREE.Box3;              // Bounding box for collision detection
}

// Validation result
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  code: string;
  message: string;
  severity: "error" | "warning";
}

export interface ValidationWarning {
  code: string;
  message: string;
  impact: string; // Description of potential issue
}
```

### Algorithm: Bridge Geometry Generation

```typescript
/**
 * Generate a 3D bridge connecting two points on the road network
 * 
 * Algorithm:
 * 1. Analyze road geometry at start and end points
 * 2. Generate smooth spline alignment considering:
 *    - Road direction at endpoints
 *    - Minimum curve radius constraints
 *    - Terrain elevation
 * 3. Calculate optimal pier positions
 * 4. Generate deck geometry as extruded tube along spline
 * 5. Generate piers with collision avoidance
 * 6. Generate ramps with smooth elevation transitions
 * 7. Add guardrails, markings, and details
 */
function generateBridgeGeometry(
  graph: Graph,
  startVertex: number,
  endVertex: number,
  config: InfrastructureConfig,
  city: City
): InfrastructureGeometry {
  const start = graph.points[startVertex];
  const end = graph.points[endVertex];
  
  // 1. Analyze road geometry
  const startRoad = findConnectedRoad(graph, startVertex);
  const endRoad = findConnectedRoad(graph, endVertex);
  const startDirection = getRoadDirection(startRoad, startVertex);
  const endDirection = getRoadDirection(endRoad, endVertex);
  
  // 2. Generate smooth spline with Hermite curve
  // Use road directions as tangent vectors for smooth transitions
  const controlPoints = generateHermiteSpline(
    start,
    end,
    startDirection,
    endDirection,
    config.curveRadius
  );
  
  // Create THREE.js CatmullRomCurve3 for smooth path
  const spline = new THREE.CatmullRomCurve3(
    controlPoints.map(p => new THREE.Vector3(p[0], config.elevation, p[1])),
    false,
    'catmullrom',
    0.5
  );
  
  // 3. Calculate pier positions
  // Place piers every 20-40m depending on span
  const bridgeLength = spline.getLength();
  const pierSpacing = Math.max(20, Math.min(40, bridgeLength / 4));
  const pierPositions: THREE.Vector3[] = [];
  
  for (let dist = pierSpacing; dist < bridgeLength; dist += pierSpacing) {
    const t = dist / bridgeLength;
    const pos = spline.getPoint(t);
    
    // Check collision with buildings and existing roads
    if (!checkCollision(pos, city)) {
      pierPositions.push(pos);
    }
  }
  
  // 4. Generate deck as tube geometry along spline
  const deckWidth = config.width;
  const deck = new THREE.Mesh(
    new THREE.TubeGeometry(spline, 64, deckWidth / 2, 8, false),
    new THREE.MeshStandardMaterial({
      color: config.material === 'concrete' ? '#8b8b8b' : '#3a3a3a',
      roughness: 0.8
    })
  );
  
  // Flatten deck vertically for road surface
  deck.scale.y = 0.15;
  
  // 5. Generate piers
  const pierMaterial = new THREE.MeshStandardMaterial({
    color: '#c4ac8a',
    roughness: 0.6
  });
  
  const piers = pierPositions.map(pos => {
    const pierHeight = pos.y + 3; // Extend to ground
    const pier = new THREE.Mesh(
      new THREE.CylinderGeometry(2, 2.5, pierHeight, 8),
      pierMaterial
    );
    pier.position.set(pos.x, pos.y - pierHeight / 2, pos.z);
    return pier;
  });
  
  // 6. Generate entry/exit ramps with smooth elevation transition
  const ramps: THREE.Mesh[] = [];
  
  // Start ramp
  const startRampCurve = generateRampCurve(
    start,
    controlPoints[0],
    0, // Ground level
    config.elevation,
    startDirection
  );
  ramps.push(createRampMesh(startRampCurve, deckWidth));
  
  // End ramp
  const endRampCurve = generateRampCurve(
    controlPoints[controlPoints.length - 1],
    end,
    config.elevation,
    0, // Ground level
    endDirection
  );
  ramps.push(createRampMesh(endRampCurve, deckWidth));
  
  // 7. Generate guardrails
  const guardrails: THREE.Mesh[] = [];
  
  if (config.includeGuardrails) {
    const railMaterial = new THREE.MeshStandardMaterial({
      color: '#f8e2bd',
      roughness: 0.4
    });
    
    for (const side of [-1, 1]) {
      const offset = side * (deckWidth / 2 + 0.5);
      const railCurve = new THREE.CatmullRomCurve3(
        controlPoints.map(p => new THREE.Vector3(
          p[0] + offset * Math.cos(Math.PI / 2),
          config.elevation + 0.8,
          p[1] + offset * Math.sin(Math.PI / 2)
        ))
      );
      
      const rail = new THREE.Mesh(
        new THREE.TubeGeometry(railCurve, 48, 0.1, 6, false),
        railMaterial
      );
      guardrails.push(rail);
    }
  }
  
  // Calculate bounding box for collision detection
  const bounds = new THREE.Box3();
  bounds.setFromObject(deck);
  
  return {
    centerline: controlPoints.map(p => new THREE.Vector3(p[0], config.elevation, p[1])),
    deck,
    piers,
    guardrails,
    ramps,
    markers: [], // Lane markings added separately
    bounds
  };
}

/**
 * Generate Hermite spline control points for smooth road alignment
 */
function generateHermiteSpline(
  start: Point,
  end: Point,
  startTangent: THREE.Vector2,
  endTangent: THREE.Vector2,
  minRadius: number
): THREE.Vector3[] {
  // Cubic Hermite spline interpolation
  // P(t) = (2t³ - 3t² + 1)P₀ + (t³ - 2t² + t)T₀ + (-2t³ + 3t²)P₁ + (t³ - t²)T₁
  
  const p0 = new THREE.Vector2(start[0], start[1]);
  const p1 = new THREE.Vector2(end[0], end[1]);
  
  // Scale tangents based on distance and desired smoothness
  const distance = p0.distanceTo(p1);
  const tangentScale = Math.min(distance / 3, minRadius);
  
  const t0 = startTangent.clone().multiplyScalar(tangentScale);
  const t1 = endTangent.clone().multiplyScalar(tangentScale);
  
  const controlPoints: THREE.Vector3[] = [];
  const segments = Math.max(8, Math.floor(distance / 10));
  
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const t2 = t * t;
    const t3 = t2 * t;
    
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    
    const point = new THREE.Vector2()
      .addScaledVector(p0, h00)
      .addScaledVector(t0, h10)
      .addScaledVector(p1, h01)
      .addScaledVector(t1, h11);
    
    controlPoints.push(new THREE.Vector3(point.x, 0, point.y));
  }
  
  return controlPoints;
}

/**
 * Find the road edge connected to a vertex and determine its direction
 */
function getRoadDirection(graph: Graph, vertex: number): THREE.Vector2 {
  // Find edges connected to this vertex
  const edges = graph.edges.filter(e => e.from === vertex || e.to === vertex);
  
  if (edges.length === 0) {
    // Fallback: use direction to nearest vertex
    return new THREE.Vector2(0, 1);
  }
  
  const edge = edges[0];
  const fromPoint = graph.points[edge.from];
  const toPoint = graph.points[edge.to];
  
  const direction = new THREE.Vector2(
    toPoint[0] - fromPoint[0],
    toPoint[1] - fromPoint[1]
  ).normalize();
  
  // If vertex is the destination, reverse direction for smooth exit
  if (edge.to === vertex) {
    direction.multiplyScalar(-1);
  }
  
  return direction;
}

/**
 * Check if a position collides with buildings or existing infrastructure
 */
function checkCollision(
  position: THREE.Vector3,
  city: City,
  radius: number = 5
): boolean {
  // Check buildings
  for (const area of city.areas) {
    if (area.height === 0) continue; // Skip water/platform
    
    const poly = area.rings[0];
    if (pointInPolygon([position.x, position.z], poly, radius)) {
      return true;
    }
  }
  
  return false;
}

/**
 * Point-in-polygon test with buffer radius
 */
function pointInPolygon(point: Point, polygon: Point[], buffer: number = 0): boolean {
  // Ray casting algorithm with buffer
  // Implementation details omitted for brevity
  return false; // Placeholder
}
```

### Algorithm: Traffic Integration

```typescript
/**
 * Integrate new infrastructure into the traffic network
 * 
 * Algorithm:
 * 1. Create new vertices along the infrastructure path
 * 2. Create edges connecting new vertices
 * 3. Connect infrastructure to existing network at endpoints
 * 4. Update graph's strongly connected component
 * 5. Recalculate traffic assignments
 */
function integrateIntoNetwork(
  graph: Graph,
  infrastructure: ProposedInfrastructure,
  startVertex: number,
  endVertex: number
): Graph {
  const newGraph = cloneGraph(graph);
  const { centerline, config } = infrastructure;
  
  // 1. Create vertices along centerline (every ~50m)
  const newVertices: number[] = [];
  const segmentLength = 50; // meters
  const totalLength = calculateSplineLength(centerline);
  const segments = Math.ceil(totalLength / segmentLength);
  
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const point = interpolateSpline(centerline, t);
    const vertexId = newGraph.points.length;
    newGraph.points.push([point.x, point.z]);
    newVertices.push(vertexId);
  }
  
  // 2. Create edges along infrastructure
  const capacity = 900 * config.lanes;
  const speed = config.material === 'highway' ? 60 : 40; // km/h
  
  // Connect start → first new vertex
  newGraph.edges.push({
    from: startVertex,
    to: newVertices[0],
    length: segmentLength,
    capacity,
    speed,
    lanes: config.lanes,
    way: createInfrastructureWay(infrastructure),
    segment: 0
  });
  
  // Connect intermediate vertices
  for (let i = 0; i < newVertices.length - 1; i++) {
    newGraph.edges.push({
      from: newVertices[i],
      to: newVertices[i + 1],
      length: segmentLength,
      capacity,
      speed,
      lanes: config.lanes,
      way: createInfrastructureWay(infrastructure),
      segment: i + 1
    });
  }
  
  // Connect last new vertex → end
  newGraph.edges.push({
    from: newVertices[newVertices.length - 1],
    to: endVertex,
    length: segmentLength,
    capacity,
    speed,
    lanes: config.lanes,
    way: createInfrastructureWay(infrastructure),
    segment: segments - 1
  });
  
  // 3. Update strongly connected component
  newGraph.core = component(newGraph.points.length, newGraph.edges);
  
  return newGraph;
}

/**
 * Update vehicle positions to follow 3D infrastructure geometry
 */
function updateVehicleElevation(
  vehicle: Vehicle,
  edge: Edge,
  progress: number, // 0-1 along edge
  infrastructureMap: Map<string, InfrastructureGeometry>
): THREE.Vector3 {
  const edgeKey = `${edge.from}-${edge.to}`;
  const infrastructure = infrastructureMap.get(edgeKey);
  
  if (!infrastructure) {
    // Regular road - use standard elevation
    return new THREE.Vector3(vehicle.x, 1.65, vehicle.z);
  }
  
  // Sample infrastructure centerline at progress
  const point = interpolateSpline(infrastructure.centerline, progress);
  
  // Vehicles ride on the deck surface
  return new THREE.Vector3(point.x, point.y + 0.5, point.z);
}
```

### Construction Workflow State Machine

```typescript
/**
 * Construction Manager State Machine
 */
export class ConstructionManager {
  private state: ConstructionState;
  private graph: Graph;
  private city: City;
  private scene: THREE.Scene;
  private previewGroup: THREE.Group;
  
  constructor(graph: Graph, city: City, scene: THREE.Scene) {
    this.graph = graph;
    this.city = city;
    this.scene = scene;
    this.previewGroup = new THREE.Group();
    this.scene.add(this.previewGroup);
    
    this.state = {
      mode: null,
      phase: "idle",
      startPoint: null,
      endPoint: null,
      intermediatePoints: [],
      config: this.getDefaultConfig("bridge"),
      preview: null,
      validation: null
    };
  }
  
  /**
   * Start construction of a specific infrastructure type
   */
  startConstruction(type: InfrastructureConstructionType): void {
    this.state.mode = type;
    this.state.phase = "selecting_start";
    this.state.config = this.getDefaultConfig(type);
    this.clearPreview();
  }
  
  /**
   * Handle map click during construction
   */
  onMapClick(vertex: number): void {
    switch (this.state.phase) {
      case "selecting_start":
        this.state.startPoint = vertex;
        this.state.phase = "selecting_end";
        this.showStartMarker(vertex);
        break;
        
      case "selecting_end":
        this.state.endPoint = vertex;
        this.state.phase = "previewing";
        this.generatePreview();
        break;
    }
  }
  
  /**
   * Generate preview of proposed infrastructure
   */
  private generatePreview(): void {
    if (!this.state.startPoint || !this.state.endPoint || !this.state.mode) {
      return;
    }
    
    // Validate placement
    this.state.validation = this.validate();
    
    if (!this.state.validation.valid) {
      this.showErrorPreview(this.state.validation);
      return;
    }
    
    // Generate geometry
    const geometry = this.generateGeometry(
      this.state.mode,
      this.state.startPoint,
      this.state.endPoint,
      this.state.config
    );
    
    // Calculate length and cost
    const length = calculateSplineLength(geometry.centerline);
    const cost = this.estimateCost(this.state.mode, length, this.state.config);
    
    this.state.preview = {
      id: generateId(),
      type: this.state.mode,
      geometry,
      config: this.state.config,
      cost,
      length
    };
    
    // Show preview in scene (green for valid)
    this.showPreview(this.state.preview, true);
  }
  
  /**
   * Validate proposed infrastructure placement
   */
  private validate(): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    
    if (this.state.startPoint === this.state.endPoint) {
      errors.push({
        code: "SAME_POINT",
        message: "Start and end points must be different",
        severity: "error"
      });
    }
    
    // Check if points are on connected network
    if (!this.areConnected(this.state.startPoint!, this.state.endPoint!)) {
      errors.push({
        code: "NOT_CONNECTED",
        message: "Points are not on the connected road network",
        severity: "error"
      });
    }
    
    // Check minimum distance
    const start = this.graph.points[this.state.startPoint!];
    const end = this.graph.points[this.state.endPoint!];
    const distance = Math.hypot(end[0] - start[0], end[1] - start[1]);
    
    if (distance < 20) {
      errors.push({
        code: "TOO_SHORT",
        message: "Infrastructure must be at least 20 meters long",
        severity: "error"
      });
    }
    
    // Check curve radius feasibility
    const minRadius = this.state.config.curveRadius;
    if (distance / minRadius < 2) {
      warnings.push({
        code: "SHARP_CURVE",
        message: "Curve may be too sharp for safe vehicle navigation",
        impact: "Vehicles may need to slow significantly"
      });
    }
    
    // Check building collisions (done during geometry generation)
    
    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }
  
  /**
   * Confirm construction and integrate into scene and network
   */
  confirmConstruction(): boolean {
    if (!this.state.preview || !this.state.validation?.valid) {
      return false;
    }
    
    // Add to scene permanently
    this.addToScene(this.state.preview);
    
    // Update network graph
    this.graph = integrateIntoNetwork(
      this.graph,
      this.state.preview,
      this.state.startPoint!,
      this.state.endPoint!
    );
    
    // Reset state
    this.cancelConstruction();
    
    return true;
  }
  
  /**
   * Cancel construction and clear preview
   */
  cancelConstruction(): void {
    this.clearPreview();
    this.state = {
      mode: null,
      phase: "idle",
      startPoint: null,
      endPoint: null,
      intermediatePoints: [],
      config: this.getDefaultConfig("bridge"),
      preview: null,
      validation: null
    };
  }
  
  /**
   * Update configuration parameters and refresh preview
   */
  updateConfig(config: Partial<InfrastructureConfig>): void {
    this.state.config = { ...this.state.config, ...config };
    if (this.state.phase === "previewing") {
      this.generatePreview();
    }
  }
  
  private getDefaultConfig(type: InfrastructureConstructionType): InfrastructureConfig {
    return {
      lanes: type === "footbridge" ? 1 : 2,
      width: type === "footbridge" ? 3 : 7,
      elevation: type === "bridge" || type === "flyover" ? 6 : 0,
      curveRadius: 50,
      material: "concrete",
      includeGuardrails: true,
      includePedestrian: false
    };
  }
  
  // Additional helper methods...
}
```

### UI Component Structure

```typescript
/**
 * Infrastructure Construction Panel Component
 */
export function InfrastructureConstructionPanel({
  onStartConstruction,
  onConfirm,
  onCancel,
  onUpdateConfig,
  constructionState,
  disabled
}: InfrastructureConstructionPanelProps) {
  const [selectedType, setSelectedType] = useState<InfrastructureConstructionType | null>(null);
  
  return (
    <div className={s.constructionPanel}>
      <h3>Infrastructure Tools</h3>
      
      {/* Infrastructure Type Selection */}
      <div className={s.typeGrid}>
        {INFRASTRUCTURE_TYPES.map(type => (
          <button
            key={type.id}
            className={s.typeButton}
            onClick={() => {
              setSelectedType(type.id);
              onStartConstruction(type.id);
            }}
            disabled={disabled}
            aria-label={`Draw ${type.label}`}
          >
            <type.icon size={20} />
            <span>{type.label}</span>
          </button>
        ))}
      </div>
      
      {/* Construction in progress */}
      {constructionState.phase !== "idle" && (
        <div className={s.constructionActive}>
          <div className={s.phaseIndicator}>
            {constructionState.phase === "selecting_start" && (
              <><MapPin size={16} /> Select starting point on a road</>
            )}
            {constructionState.phase === "selecting_end" && (
              <><MapPin size={16} /> Select ending point on a road</>
            )}
            {constructionState.phase === "previewing" && (
              <><Eye size={16} /> Review and configure</>
            )}
          </div>
          
          {/* Configuration controls (when in preview phase) */}
          {constructionState.phase === "previewing" && constructionState.preview && (
            <div className={s.configPanel}>
              <label>
                Lanes:
                <input
                  type="number"
                  min="1"
                  max="6"
                  value={constructionState.config.lanes}
                  onChange={(e) => onUpdateConfig({ lanes: Number(e.target.value) })}
                />
              </label>
              
              {(selectedType === "bridge" || selectedType === "flyover") && (
                <label>
                  Elevation (m):
                  <input
                    type="number"
                    min="3"
                    max="15"
                    step="0.5"
                    value={constructionState.config.elevation}
                    onChange={(e) => onUpdateConfig({ elevation: Number(e.target.value) })}
                  />
                </label>
              )}
              
              <label>
                Min. Curve Radius (m):
                <input
                  type="number"
                  min="20"
                  max="200"
                  step="10"
                  value={constructionState.config.curveRadius}
                  onChange={(e) => onUpdateConfig({ curveRadius: Number(e.target.value) })}
                />
              </label>
              
              <div className={s.infoPanel}>
                <p>Length: {constructionState.preview.length.toFixed(1)} m</p>
                <p>Est. Cost: ₹{(constructionState.preview.cost / 10000000).toFixed(2)} Cr</p>
              </div>
              
              {/* Validation messages */}
              {constructionState.validation && (
                <div className={s.validation}>
                  {constructionState.validation.errors.map((err, i) => (
                    <div key={i} className={s.error}>
                      <AlertCircle size={14} /> {err.message}
                    </div>
                  ))}
                  {constructionState.validation.warnings.map((warn, i) => (
                    <div key={i} className={s.warning}>
                      <AlertTriangle size={14} /> {warn.message}
                    </div>
                  ))}
                </div>
              )}
              
              <div className={s.actions}>
                <button
                  onClick={onConfirm}
                  disabled={!constructionState.validation?.valid}
                  className={s.confirmButton}
                >
                  <Check size={16} /> Confirm Construction
                </button>
                <button
                  onClick={onCancel}
                  className={s.cancelButton}
                >
                  <X size={16} /> Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const INFRASTRUCTURE_TYPES = [
  { id: "bridge" as const, label: "Bridge", icon: Bridge },
  { id: "flyover" as const, label: "Flyover", icon: Layers },
  { id: "road" as const, label: "Road", icon: Route },
  { id: "pipeline" as const, label: "Pipeline", icon: Droplet },
  { id: "drainage" as const, label: "Drainage", icon: Waves },
  { id: "footbridge" as const, label: "Footbridge", icon: Users },
];
```

## Testing Strategy

### Unit Tests

1. **Geometry Generation**: Test that bridge/flyover geometry is generated correctly with expected number of vertices, proper elevation, and smooth curves
2. **Validation Logic**: Test validation rules for various invalid scenarios (same points, too short, sharp curves, building collisions)
3. **Network Integration**: Test that new infrastructure is correctly integrated into the graph with proper edges and connectivity
4. **Spline Generation**: Test Hermite spline generation produces smooth curves with correct tangents

### Integration Tests

1. **Construction Workflow**: Test the complete workflow from starting construction to confirmation
2. **Traffic Simulation**: Test that vehicles follow the new infrastructure geometry correctly
3. **Collision Detection**: Test that piers and infrastructure avoid existing buildings and roads
4. **State Management**: Test that construction state updates correctly through each phase

### Visual Regression Tests

1. **Bridge Rendering**: Capture screenshots of generated bridges from multiple angles
2. **Preview States**: Verify green preview for valid placement, red for invalid
3. **UI Controls**: Verify all construction panel controls render and update correctly

### Performance Tests

1. **Memory Usage**: Monitor memory usage when creating multiple infrastructure pieces
2. **Frame Rate**: Ensure frame rate stays above 30 FPS with 5+ bridges active
3. **Geometry Generation Time**: Ensure bridge generation completes within 100ms

### Acceptance Criteria Validation

Each requirement from the original prompt will be validated:

1. **Actual 3D bridge**: Verify realistic deck, ramps, piers, guardrails, and lane markings are present
2. **Environmental adaptation**: Test snap to road network, curve generation, terrain adaptation, collision avoidance
3. **Traffic integration**: Verify vehicles travel across bridges following actual geometry without clipping
4. **Multiple infrastructure types**: Test each type (bridge, flyover, road, pipeline, drainage, footbridge) independently
5. **Construction interface**: Test UI workflow, preview system, validation feedback
6. **Map compatibility**: Verify integration with existing map, no duplicate networks, preserved functionality
7. **Performance**: Verify RAM usage stays within 8-16GB target, smooth camera movement maintained

## Error Handling

### Construction Errors

| Error | Handling Strategy |
|-------|------------------|
| Invalid start/end points | Show red highlight, display "Choose a distinct road vertex" message |
| Points not connected | Show error "Points are not on the connected road network" |
| Infrastructure too short | Show error "Infrastructure must be at least 20 meters long" |
| Sharp curve warning | Show warning "Curve may be too sharp for safe navigation" |
| Building collision | Show red preview, list affected buildings |
| Memory exhaustion | Dispose old preview geometry, show "Cannot generate preview" error |

### Runtime Errors

| Error | Handling Strategy |
|-------|------------------|
| Geometry generation failure | Fallback to simple tube geometry, log error |
| Network integration failure | Revert to previous graph state, notify user |
| Traffic simulation error | Disable vehicles on problematic infrastructure, log error |

## Performance Optimization

### Memory Management

1. **Geometry Pooling**: Reuse common geometries (pier cylinders, rail tubes) across multiple infrastructure pieces
2. **Instanced Rendering**: Use THREE.InstancedMesh for repeated elements (piers, guardrails)
3. **LOD (Level of Detail)**: Use lower polygon count when camera is far from infrastructure
4. **Disposal**: Properly dispose of preview geometries when cancelled or replaced

### Rendering Optimization

1. **Frustum Culling**: Only render infrastructure visible to camera
2. **Merged Geometries**: Merge static infrastructure pieces into single mesh per type
3. **Texture Atlas**: Use shared texture atlas for materials to reduce draw calls
4. **Shadow Map Optimization**: Only cast shadows from major infrastructure elements

### Computation Optimization

1. **Lazy Validation**: Only validate on user action (click, config change), not every frame
2. **Cached Calculations**: Cache spline points, curve lengths, bounding boxes
3. **Worker Threads**: Consider offloading heavy geometry generation to Web Workers (future enhancement)

## Future Enhancements

1. **Multi-segment infrastructure**: Support intermediate control points for complex curved alignments
2. **Road widening tool**: Modify existing road geometry to increase capacity
3. **Underground visualization**: X-ray view mode for inspecting underground pipelines
4. **Cost-benefit analysis**: Calculate traffic time savings and ROI for proposed infrastructure
5. **Import/Export**: Save and load infrastructure plans
6. **Collaboration**: Share infrastructure proposals with other planners
7. **Realistic materials**: PBR materials with proper reflections and weathering
8. **Construction animation**: Animated sequence showing construction progress over time

## Open Questions

1. Should infrastructure persist across browser sessions (localStorage) or only in-memory?
2. What level of civil engineering validation is appropriate without real design software?
3. Should we implement undo/redo functionality for construction actions?
4. How should we handle infrastructure that crosses ward boundaries in the economic simulation?
