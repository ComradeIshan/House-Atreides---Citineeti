# Indore Digital Twin — Infrastructure & Simulation Upgrade Specification

## Document Purpose
Technical specification for the major upgrade to transform the Indore 3D map into a comprehensive urban infrastructure visualization and simulation platform.

## Current State Analysis

### Existing Assets
- **Geographic Data**: Real OSM GeoJSON covering central Indore
- **Six-Ward System**: W1 (Old Bazaar), W2 (Industrial Belt), W3 (Bhawarkuwa Hub), W4 (University), W5 (Riverside), W6 (Peri-Urban)
- **3D Rendering**: Three.js with WebGL, craft building system (recently added)
- **Road Network**: Connected graph with 6 vehicle types, traffic simulation
- **Pedestrians**: Currently 850 pedestrians with basic movement
- **Control System**: Basic layer toggles, ward selection, traffic simulation controls

### Identified Issues
1. **Map Boundary**: Oversized bounds with empty peripheral areas
2. **Infrastructure**: No dedicated infrastructure visualization system
3. **Population Density**: Insufficient pedestrian and vehicle activity for realistic urban feel
4. **Infrastructure Categories**: No way to filter/highlight hospitals, universities, bridges, etc.

## Phase 1: Map Boundary Optimization

### Goal
Clean square-framed map appearance matching other themed maps

### Technical Approach
1. Analyze current GeoJSON bounds from `geo.ts` ingest function
2. Calculate meaningful urban core boundary (buildings + major roads)
3. Implement viewport clipping or geographic boundary mask
4. Ensure compatibility with zoom, pan, rotation controls

### Implementation Files
- `src/lib/indore/geo.ts` - Add boundary calculation
- `src/lib/indore/scene.ts` - Apply rendering boundary
- `src/lib/indore/map.ts` - Update camera limits

## Phase 2: Infrastructure Data Layer System

### Infrastructure Categories
1. **Bridges & Flyovers** - OSM: `bridge=yes`, `man_made=bridge`
2. **Underground Pipelines** - Synthetic/planned routes (no OSM data)
3. **Roads & Transportation** - Existing network graph
4. **Universities & Colleges** - OSM: `amenity=university|college`
5. **Hospitals & Healthcare** - OSM: `amenity=hospital|clinic`
6. **Manufacturing Plants** - OSM: `building=industrial|manufacture`
7. **Water Supply** - OSM: `man_made=water_works`
8. **Drainage** - OSM: `man_made=wastewater_plant`
9. **Railway** - OSM: `railway=*`
10. **Public Transport** - OSM: `highway=bus_stop`, `amenity=bus_station`
11. **Parks** - OSM: `leisure=park`
12. **Proposed Projects** - Synthetic planning layer

### Data Structure
```typescript
export type InfrastructureType = 
  | "bridges" | "pipelines" | "roads" | "universities" 
  | "hospitals" | "industrial" | "water_supply" | "drainage"
  | "railway" | "public_transport" | "parks" | "proposed";

export type InfrastructureItem = {
  id: string;
  type: InfrastructureType;
  name?: string;
  geometry: Point[] | Area;
  status: "existing" | "under_construction" | "proposed";
  ward: WardId;
  metadata?: Record<string, any>;
};

export type InfrastructureLayer = {
  type: InfrastructureType;
  items: InfrastructureItem[];
  visible: boolean;
  highlighted: boolean;
};
```

### Implementation Files
- `src/lib/indore/infrastructure.ts` - NEW: Core infrastructure system
- `src/lib/indore/infrastructureData.ts` - NEW: Extract infrastructure from OSM
- `src/lib/indore/infrastructureRenderer.ts` - NEW: Rendering & animations

## Phase 3: Advanced Infrastructure Highlighting

### Visual Effects by Category

#### Bridges
- Animated light pulse along bridge geometry
- Connected road network highlight
- Illuminated boundaries
- Traffic animation overlay
- Info panel on selection

#### Underground Pipelines
- **Underground visualization mode**:
  - Transparent ground surface (alpha 0.3-0.5)
  - 3D underground pipeline tubes at depth -3m to -8m
  - Animated flow direction pulses
  - Junction node highlights
  - Camera rotation support

#### Universities/Hospitals/Industrial
- Building geometry glow effect (emissive material)
- Animated outline pulse
- Connected road access highlights
- Surrounding pedestrian activity emphasis
- Info panel with metadata

#### Roads
- Flowing animated line along geometry
- Major intersection highlights
- Road classification colors
- Individual segment inspection

### Animation System
```typescript
export type InfrastructureAnimation = {
  type: "pulse" | "flow" | "glow" | "highlight";
  speed: number;
  color: THREE.Color;
  intensity: number;
};

export class InfrastructureAnimator {
  update(deltaTime: number): void;
  animateItem(item: InfrastructureItem, animation: InfrastructureAnimation): void;
  stopAnimation(itemId: string): void;
}
```

### Implementation Files
- `src/lib/indore/infrastructureAnimations.ts` - NEW: Animation system
- `src/lib/indore/undergroundRenderer.ts` - NEW: Underground pipeline viz

## Phase 4: Infrastructure Planning Mode

### Features
- Overlay mode for proposed infrastructure
- Visual distinction: existing (solid), proposed (dashed/translucent), under construction (animated)
- Preview geometry for new infrastructure
- Implementation information panels
- Status filtering

### UI Controls
```typescript
export type PlanningMode = {
  active: boolean;
  category: InfrastructureType | null;
  showExisting: boolean;
  showProposed: boolean;
  showUnderConstruction: boolean;
};
```

### Implementation Files
- `src/lib/indore/planning.ts` - NEW: Planning mode logic
- `src/app/indore/InfrastructurePanel.tsx` - NEW: UI panel component

## Phase 5: Enhanced Population Simulation

### Current State
- 850 pedestrians
- ~100-150 vehicles
- Basic movement patterns

### Target State
- **3000-4000 pedestrians** across the full map
- **400-600 vehicles** (cars, bikes, buses, trucks, autos, delivery)
- Ward-specific density
- Realistic Indian urban traffic behavior

### Pedestrian Enhancements
```typescript
export type PedestrianDensityConfig = {
  ward: WardId;
  baseCount: number;
  distributionAreas: {
    commercial: number; // multiplier
    residential: number;
    educational: number;
    industrial: number;
  };
};
```

### Vehicle Enhancements
- Left-hand traffic enforcement
- Traffic signal queuing
- Lane-following behavior
- Speed variation based on road type
- Collision avoidance
- Continuous simulation across road segments

### Implementation Files
- `src/lib/indore/sim.ts` - Enhance existing simulation
- `src/lib/indore/pedestrianDensity.ts` - NEW: Advanced pedestrian logic
- `src/lib/indore/trafficBehavior.ts` - NEW: Enhanced vehicle AI

## Phase 6: Construction Animations

### Animation Types
- **Bridge Construction**: Cranes, construction vehicles, workers, gradual assembly
- **Road Construction**: Excavation equipment, roadwork zones, traffic diversions
- **Pipeline Construction**: Ground cutaway, trench, pipe placement stages
- **Building Construction**: Crane movement, structure completion stages

### Implementation
```typescript
export type ConstructionSite = {
  id: string;
  type: InfrastructureType;
  location: Point;
  stage: number; // 0-100% completion
  equipment: ("crane" | "excavator" | "truck" | "worker")[];
  animationSpeed: number;
};
```

### Implementation Files
- `src/lib/indore/construction.ts` - NEW: Construction simulation
- `src/lib/indore/constructionAssets.ts` - NEW: Equipment geometry

## Phase 7: Advanced Map Control Panel

### Control Hierarchy
```typescript
export type MapControls = {
  layers: {
    infrastructure: InfrastructureType[];
    simulation: ("pedestrians" | "vehicles" | "density" | "economic")[];
  };
  simulation: {
    playbackState: "playing" | "paused" | "reset";
    speed: 1 | 2 | 5 | 10;
    vehicleDensity: "low" | "medium" | "high" | "peak";
    pedestrianVisibility: boolean;
    infrastructureAnimation: boolean;
  };
  camera: {
    preset: "overview" | "street" | "plan" | "ward";
    focusTarget: string | null;
  };
};
```

### Implementation Files
- `src/app/indore/AdvancedControls.tsx` - NEW: Comprehensive control panel
- `src/app/indore/InfrastructureSelector.tsx` - NEW: Infrastructure category selector
- `src/app/indore/SimulationControls.tsx` - Enhance existing

## Phase 8: Six-Ward Integration

### Ward-Specific Features
- Infrastructure filtering by ward
- Population density visualization per ward
- Economic activity overlay
- Ward-level statistics panel

### Implementation
```typescript
export function getWardInfrastructure(ward: WardId, type?: InfrastructureType): InfrastructureItem[] {
  // Filter infrastructure items within ward boundary
}

export function getWardDensity(ward: WardId): {
  pedestrians: number;
  vehicles: number;
  trafficLevel: number;
} {
  // Calculate real-time ward metrics
}
```

### Implementation Files
- `src/lib/indore/wards.ts` - Extend existing ward functions
- `src/app/indore/WardPanel.tsx` - Enhance existing panel

## Technical Constraints

### Performance Requirements
- Maintain 30+ FPS with 4000 pedestrians + 600 vehicles
- Use instanced rendering for repeated assets
- Spatial indexing for culling
- LOD system for distant objects

### Data Integrity
- Preserve all existing OSM data
- Do not modify city.json simulation engine data
- Do not break existing six-ward boundaries
- Maintain compatibility with bridge study feature

### Browser Compatibility
- WebGL 2.0 fallback to WebGL 1.0
- Canvas 2D fallback for no-WebGL environments
- Responsive design for different screen sizes

## Implementation Order

### Sprint 1: Foundation (Priority: Critical)
1. Map boundary optimization
2. Infrastructure data extraction from OSM
3. Basic infrastructure layer system

### Sprint 2: Core Features (Priority: High)
4. Infrastructure highlighting system
5. Underground pipeline visualization
6. Enhanced pedestrian density
7. Enhanced vehicle simulation

### Sprint 3: Advanced Features (Priority: Medium)
8. Infrastructure animations
9. Planning mode
10. Advanced control panel
11. Construction animations

### Sprint 4: Polish (Priority: Low)
12. Animation quality improvements
13. Performance optimization
14. Testing and validation

## Testing Checklist

- [ ] Map boundary is clean and square-shaped
- [ ] All six wards remain intact
- [ ] Selecting "Bridges" highlights all bridges
- [ ] Selecting "Hospitals" highlights all hospitals
- [ ] Selecting "Universities" highlights all universities
- [ ] Underground pipeline visualization works
- [ ] Pedestrian count is 3000-4000
- [ ] Vehicle count is 400-600
- [ ] Ward filtering works correctly
- [ ] Construction animations activate appropriately
- [ ] Simulation maintains 30+ FPS
- [ ] Existing features (bridge study, ward analysis) still work
- [ ] Camera controls work smoothly
- [ ] All animations are professional and meaningful

## File Manifest

### New Files
- `src/lib/indore/infrastructure.ts`
- `src/lib/indore/infrastructureData.ts`
- `src/lib/indore/infrastructureRenderer.ts`
- `src/lib/indore/infrastructureAnimations.ts`
- `src/lib/indore/undergroundRenderer.ts`
- `src/lib/indore/planning.ts`
- `src/lib/indore/pedestrianDensity.ts`
- `src/lib/indore/trafficBehavior.ts`
- `src/lib/indore/construction.ts`
- `src/lib/indore/constructionAssets.ts`
- `src/app/indore/InfrastructurePanel.tsx`
- `src/app/indore/AdvancedControls.tsx`
- `src/app/indore/InfrastructureSelector.tsx`

### Modified Files
- `src/lib/indore/geo.ts` - Boundary calculation
- `src/lib/indore/scene.ts` - Infrastructure rendering integration
- `src/lib/indore/map.ts` - Control integration
- `src/lib/indore/sim.ts` - Enhanced simulation
- `src/lib/indore/wards.ts` - Ward-infrastructure integration
- `src/app/indore/Workspace.tsx` - UI integration
- `src/app/indore/SimControls.tsx` - Enhanced controls
- `src/app/indore/WardPanel.tsx` - Infrastructure display

## Notes

- All infrastructure positioning must use real OSM geographic data
- Pipeline routes are synthetic/planned where OSM data doesn't exist - must be clearly labeled
- Do not fabricate building locations or infrastructure that doesn't exist in OSM
- Maintain professional GIS aesthetic, avoid game-like visual treatment
- Respect existing simulation engine and economic model
- All new features must be additive, not replacements

## End of Specification
