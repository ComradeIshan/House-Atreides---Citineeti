# Design Document: Road Continuity and Performance Optimization

## Overview

This design addresses the road discontinuity problem in the Indore 3D digital twin by replacing the per-segment rectangular quad approach with a continuous mesh generation system. The root cause is that each road segment (between two OSM waypoints) is independently rendered as a disconnected quad, creating visible gaps at segment boundaries.

The solution introduces a **road way mesh builder** that processes entire road ways (complete OSM paths) and generates unified, continuous geometries with proper vertex sharing at segment boundaries and intelligent intersection handling.

## Key Decisions

1. **Replace per-segment quads with per-way continuous meshes**: Instead of calling `addQuad` for each segment independently, we'll build complete road way geometries that share vertices at segment boundaries

2. **Pre-compute intersection junction meshes**: Generate dedicated geometry for multi-road junctions to eliminate gaps where roads meet

3. **Batch roads by material and elevation**: Group roads with identical materials and elevation levels into merged BufferGeometries to reduce draw calls

4. **Preserve existing elevation and width calculations**: Reuse all existing logic from `roadElevation()`, `roadHalfWidth()`, and `parameters()` functions

5. **Keep network.ts graph unchanged**: The road network topology (nodes, edges) remains identical for traffic simulation compatibility

## Architecture

### Current Implementation (Problem)

```typescript
// scene.ts - Current approach creates gaps
for (const { path, t } of city.ways) {
  for (let i = 1; i < path.length; i++) {
    // Each segment rendered independently
    addQuad(batch, path[i-1][0], path[i-1][1], 
                   path[i][0], path[i][1], hw, h, color);
  }
}
```

**Problems**:
- No vertex sharing between segments
- Each quad has its own 4 vertices (even when adjacent)
- Gaps visible due to floating point precision and lack of welding
- No special handling for curves or intersections

### Proposed Solution (Continuous Roads)

```typescript
// New approach: Build complete road geometries
class RoadWayBuilder {
  buildContinuousRoad(way: Way): BufferGeometry;
  buildIntersectionCap(node: number, edges: Edge[]): BufferGeometry;
}

// Batch by material and elevation
const roadBatches: Map<string, { geometry: BufferGeometry, material: Material }>;
```

## Components and Interfaces

### 1. RoadWayBuilder (`src/lib/indore/roadGeometry.ts` - New File)

**Purpose**: Generate continuous road geometries from OSM way paths

**Key Methods**:

```typescript
export function buildContinuousRoadGeometry(
  way: Way,
  halfWidth: number,
  elevation: number,
  color: THREE.Color
): {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
}
```

**Algorithm - Vertex Sharing at Segment Boundaries**:

```
For a road way with path [P0, P1, P2, P3]:

Segment 1 (P0→P1):
  Left edge:  L0, L1  
  Right edge: R0, R1

Segment 2 (P1→P2):
  Left edge:  L1 (SHARED), L2   ← Reuses L1 from previous segment
  Right edge: R1 (SHARED), R2   ← Reuses R1 from previous segment

Segment 3 (P2→P3):
  Left edge:  L2 (SHARED), L3
  Right edge: R2 (SHARED), R3

Result: 8 unique vertices instead of 12 (33% reduction)
        6 triangles connecting them continuously
```

**Corner Handling for Curves**:

```
At acute angles (< 160°), insert miter vertices:

   L1 ---- L2
    |   M  |     ← M is miter vertex at angle bisector
   P1 ========= P2
    |      |
   R1 ---- R2

Miter offset = hw / cos(angle/2) to prevent overlap
Maximum miter extension: 2.5 × hw (fallback to bevel join if exceeded)
```

### 2. IntersectionMeshBuilder (`src/lib/indore/roadGeometry.ts`)

**Purpose**: Fill gaps at junctions where 3+ roads meet

**Algorithm**:

```typescript
export function buildIntersectionGeometry(
  centerPoint: Point,
  connectedEdges: EdgeInfo[],
  elevation: number
): BufferGeometry

// Steps:
1. Sort edges by angle around center point
2. For each pair of adjacent edges:
   - Find outer edge intersection points
   - Create triangle fan from center to outer perimeter
3. Handle elevation mismatches (keep separate meshes per elevation)
```

**Example - 4-way intersection**:

```
     Road North
         |
   W ----+---- E  Road East
   e     |     a
   s     |     s
   t     |     t
         |
     Road South

Generates: Octagonal fill mesh connecting all 8 road edges
         + 8 triangles from center to perimeter
```

### 3. RoadBatchManager (`src/lib/indore/roadGeometry.ts`)

**Purpose**: Merge multiple road geometries into optimized batches

```typescript
class RoadBatchManager {
  private batches: Map<string, BufferGeometry> = new Map();
  
  addRoad(key: string, geometry: BufferGeometry): void;
  mergeBatch(key: string): BufferGeometry;
  getBatches(): Array<{ geometry: BufferGeometry, material: Material }>;
}
```

**Batch Key Format**: `${materialType}_${elevation}_${major}`

Examples:
- `asphalt_0.35_true` - Main roads at ground level
- `asphalt_4.35_false` - Local roads on bridge
- `sidewalk_0.47_true` - Sidewalks

**Merging Strategy**:
- Combine up to 50 road ways per batch (balance between memory and draw calls)
- Separate batches for different materials (asphalt vs rail vs footway)
- Separate batches for elevation levels (prevent Z-fighting)

### 4. Modified scene.ts Integration

**Changes to `createIndoreScene` function**:

```typescript
// OLD: Per-segment quads
const roadBatch = new TexturedBatch();
for (const { path, t } of city.ways) {
  for (let i = 1; i < path.length; i++) {
    addQuad(roadBatch, ...); // ← REMOVE THIS
  }
}

// NEW: Continuous geometries
import { buildRoadGeometries } from "./roadGeometry";

const { roadMeshes, intersectionMeshes } = buildRoadGeometries(
  city.ways,
  sim.graph,
  textures.asphalt,
  // ... other parameters
);

for (const mesh of roadMeshes) {
  scene.add(mesh);
}
for (const mesh of intersectionMeshes) {
  scene.add(mesh);
}
```

## Data Models

### RoadSegmentInfo

```typescript
type RoadSegmentInfo = {
  startPoint: Point;
  endPoint: Point;
  halfWidth: number;
  elevation: number;
  tangent: [number, number];  // Normalized direction vector
  normal: [number, number];   // Left-hand perpendicular
};
```

### EdgeInfo (for intersections)

```typescript
type EdgeInfo = {
  angle: number;          // Radians from +X axis
  halfWidth: number;
  elevation: number;
  inbound: boolean;       // Edge direction (toward or away from center)
  edgeIndex: number;      // Reference to sim.graph.edges
};
```

## Error Handling

### Degenerate Geometry Prevention

**Problem**: Very short segments or sharp angles can create invalid geometry

**Solutions**:

1. **Short segments** (< 0.2m): Skip and extend previous segment to next point
2. **180° reversals**: Insert small circular turn geometry (radius = halfWidth)
3. **Extreme miter angles** (> 2.5 × halfWidth): Fall back to bevel join
4. **Self-intersecting paths**: Detect and split into multiple sub-ways

### Elevation Transition Handling

**Problem**: Roads changing elevation mid-way (ramp onto bridge)

**Solution**: Split road way at elevation change points, create ramp geometry:

```typescript
if (elevationChange > 0.5) {
  // Create ramp mesh connecting two elevation levels
  const rampLength = Math.max(10, elevationChange * 8); // 1:8 slope
  insertRampGeometry(prevSegment, nextSegment, rampLength);
}
```

## Testing Strategy

### Unit Tests

```typescript
describe("RoadWayBuilder", () => {
  it("generates continuous geometry for straight 3-segment road", () => {
    // Verify vertex count = 8 (not 12)
    // Verify no gaps between segments
  });
  
  it("handles 90° corner with proper miter", () => {
    // Verify miter vertex inserted
    // Verify no overlap or gap at corner
  });
  
  it("handles sharp angle with bevel fallback", () => {
    // Verify bevel join when miter > 2.5 × hw
  });
});

describe("IntersectionMeshBuilder", () => {
  it("fills 4-way intersection completely", () => {
    // Verify octagonal mesh covers all gaps
    // Verify no Z-fighting with connected roads
  });
  
  it("handles T-junction correctly", () => {
    // Verify triangular fill mesh
  });
});
```

### Integration Tests

```typescript
describe("Road Continuity Integration", () => {
  it("renders all Indore roads without gaps", () => {
    // Load indore.geojson
    // Build road geometries
    // Verify no visible gaps (render to offscreen canvas, check pixel coverage)
  });
  
  it("maintains traffic simulation compatibility", () => {
    // Build new road geometry
    // Verify IndoreSimulation still routes vehicles correctly
  });
  
  it("preserves bridge construction snapping", () => {
    // Verify snap() function still works with new geometry
  });
});
```

### Performance Tests

```typescript
describe("Performance Benchmarks", () => {
  it("reduces draw calls by >15%", () => {
    const before = currentImplementation.drawCalls;
    const after = newImplementation.drawCalls;
    expect((before - after) / before).toBeGreaterThan(0.15);
  });
  
  it("maintains 60 FPS at 2200m elevation", () => {
    // Run camera orbit test, measure frame times
    expect(averageFrameTime).toBeLessThan(16.67); // 60 FPS
  });
  
  it("does not increase RAM by >5%", () => {
    const before = performance.memory.usedJSHeapSize;
    const after = newImplementation.memory;
    expect((after - before) / before).toBeLessThan(0.05);
  });
});
```

## Correctness Properties

### Property 1: Vertex Continuity at Segment Boundaries
**Statement**: For any two consecutive segments i and i+1 in a road way, the end vertices of segment i SHALL be numerically identical to the start vertices of segment i+1

**Validates: Requirements 1.1, 1.2, 1.3, 1.4**

**Test**: 
```typescript
for each segment i from 0 to N-2:
  assert segment[i].rightEnd === segment[i+1].rightStart
  assert segment[i].leftEnd === segment[i+1].leftStart
  tolerance: 1e-6 meters
```

### Property 2: Intersection Coverage Completeness
**Statement**: For any junction node with K ≥ 3 connected edges, the intersection mesh SHALL cover 100% of the area between outer road edges within a radius of max(halfWidths)

**Validates: Requirements 2.1, 2.2**

**Test**:
```typescript
for each junction node:
  triangulate intersection mesh
  verify no gaps exist between road edge vertices and mesh perimeter
  verify triangles don't extend beyond 2 × maxHalfWidth from center
```

### Property 3: Coordinate Preservation
**Statement**: For every road way centerline point P in the original OSM data, there SHALL exist vertices in the generated geometry at exactly (P.x ± hw×normal.x, elevation, P.z ± hw×normal.z)

**Validates: Requirements 3.1, 3.2, 3.3**

**Test**:
```typescript
for each OSM waypoint P:
  for each generated vertex V:
    distance = ||V - (P + offset)|| where offset is ±hw in normal direction
    assert distance < 0.001m (floating point tolerance)
```

### Property 4: Draw Call Reduction
**Statement**: The total number of THREE.js draw calls for road rendering SHALL be ≤ 0.85 × baseline_draw_calls

**Validates: Requirements 4.1**

**Test**:
```typescript
baseline = countDrawCallsInCurrentImplementation()
optimized = countDrawCallsInNewImplementation()
assert optimized <= 0.85 × baseline
```

### Property 5: Frame Rate Preservation
**Statement**: The average frame time during a 360° camera orbit at distance 1500m SHALL be ≤ 16.67ms (60 FPS)

**Validates: Requirements 4.2, 7.6**

**Test**:
```typescript
frameTimes = measureFrameTimesDuringOrbit(360°, 1500m distance)
averageFrameTime = mean(frameTimes)
assert averageFrameTime <= 16.67ms
assert 95th_percentile(frameTimes) <= 20ms // Allow some variance
```

### Property 6: Topology Preservation
**Statement**: The network graph G = (V, E) SHALL remain unchanged, where V is the set of nodes and E is the set of edges with identical (from, to, length, capacity) attributes

**Validates: Requirements 3.4, 5.1, 5.4**

**Test**:
```typescript
before = captureNetworkGraph()
afterGeometryChange = captureNetworkGraph()
assert before.nodes === afterGeometryChange.nodes
assert before.edges === afterGeometryChange.edges
assert before.core === afterGeometryChange.core // Largest connected component
```

### Property 7: Material Batch Efficiency
**Statement**: Roads with identical material type, elevation, and major-road classification SHALL be merged into a single BufferGeometry, reducing individual mesh instances by ≥ 70%

**Validates: Requirements 4.4, 4.5**

**Test**:
```typescript
uniqueBatches = countUniqueMaterialElevationCombinations()
meshInstances = countTotalRoadMeshes()
assert meshInstances <= uniqueBatches × 50 // Max 50 ways per batch
assert meshInstances <= 0.3 × totalWayCount // 70% reduction
```

### Property 8: Elevation Separation
**Statement**: For any two road geometries R1 and R2 where |elevation(R1) - elevation(R2)| > 1.0m, their vertices SHALL NOT share the same (x, z) coordinates within 0.5m tolerance

**Validates: Requirements 2.4, 3.6**

**Test**:
```typescript
for each pair (R1, R2) where |R1.elevation - R2.elevation| > 1.0:
  for each vertex V1 in R1:
    for each vertex V2 in R2:
      horizontal_distance = sqrt((V1.x - V2.x)² + (V1.z - V2.z)²)
      assert horizontal_distance > 0.5m OR |V1.y - V2.y| > 1.0m
```

## Implementation Order

**Phase 1 - Core Geometry Builder** (Highest risk, foundational)
1. Create `roadGeometry.ts` with `buildContinuousRoadGeometry` function
2. Implement vertex sharing algorithm for straight roads
3. Add miter/bevel corner handling
4. Unit test with simple 3-segment paths

**Phase 2 - Intersection Handling**
5. Implement `buildIntersectionGeometry` for N-way junctions
6. Integrate intersection meshes with road endpoints
7. Test with real junction data from indore.geojson

**Phase 3 - Batching and Integration**
8. Implement `RoadBatchManager` for geometry merging
9. Integrate with `createIndoreScene` in scene.ts
10. Remove old `addQuad` calls for roads
11. Verify rendering matches old appearance (minus gaps)

**Phase 4 - Performance Optimization**
12. Profile draw calls and vertex counts
13. Optimize batch sizes (tune 50-way-per-batch parameter)
14. Add LOD system if needed for distant roads
15. Run performance benchmark suite

**Phase 5 - Compatibility Testing**
16. Verify traffic simulation routes correctly
17. Verify bridge construction snapping works
18. Verify Canvas2D fallback overlay aligns
19. Test with all road types (rail, footway, waterway)

**Phase 6 - Polish and Edge Cases**
20. Handle elevation ramps
21. Handle roundabouts and sharp curves
22. Add error recovery for degenerate geometry
23. Final QA pass on full Indore map

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Geometry complexity breaks rendering | High | Incremental implementation with fallback to per-segment rendering if mesh build fails |
| Performance worse than current | High | Profile early and often; optimize batch sizes; add LOD if needed |
| Traffic simulation breaks due to coordinate changes | Medium | Freeze network.ts graph structure; only change visual geometry |
| Z-fighting at intersections | Medium | Use small vertical offsets (0.001m) for intersection caps; careful elevation handling |
| Curved roads look faceted | Low | Increase miter vertex count on sharp curves; acceptable tradeoff for continuity |
| Memory exhaustion on low-end devices | Low | Limit batch size to 50 ways; monitor heap usage in tests |

## Success Metrics

1. **Visual Quality**: Zero visible gaps when inspecting roads from any camera angle
2. **Performance**: 15-25% reduction in draw calls, maintained 60 FPS
3. **Compatibility**: All existing features (traffic, construction, overlays) work unchanged
4. **Code Quality**: 95%+ test coverage for new geometry builder
5. **User Feedback**: Positive response from city planners reviewing the map

## Open Questions

1. Should we implement dynamic LOD for roads beyond 3000m distance? (Nice-to-have, defer if 60 FPS achieved without it)
2. Should roundabouts get special circular geometry or use standard miter joins? (Standard miters acceptable if angle steps < 20°)
3. How to handle roads that cross map boundary after clipping? (Clamp endpoints to boundary, existing clipping logic handles this)

## Dependencies

- **Internal**: `network.ts` (Graph structure), `sim.ts` (road width/elevation functions), `geo.ts` (coordinate projection)
- **External**: THREE.js BufferGeometry, BufferAttribute classes
- **Data**: `indore.geojson` OSM dataset

## Glossary Updates

**Miter Join**: A sharp corner created by extending road edges until they intersect, forming a pointed vertex
**Bevel Join**: A flat corner created by directly connecting the endpoints of two road edges with a straight line
**Draw Call**: A single GPU rendering command; reducing draw calls improves performance
**BufferGeometry**: THREE.js efficient geometry representation using typed arrays
