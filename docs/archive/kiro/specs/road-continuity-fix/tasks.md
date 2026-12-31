# Implementation Plan: Road Continuity and Performance Optimization

## Overview

This document provides a step-by-step implementation plan for eliminating road discontinuities and optimizing rendering performance in the Indore 3D digital twin. Tasks are organized into phases with clear validation criteria.

## Tasks

### Phase 1: Core Geometry Builder (Foundation)

- [x] 1.1 Create `src/lib/indore/roadGeometry.ts` file with TypeScript type definitions
  - _Requirements: 1.1, 3.1, 3.2_
  - Define `RoadSegmentInfo`, `EdgeInfo`, and `RoadGeometryOutput` types
  - Import necessary THREE.js types and existing helper functions

- [x] 1.2 Implement `calculateSegmentGeometry()` helper function
  - _Requirements: 1.1, 3.2, 3.3_
  - Calculate left/right edge points for a single segment
  - Handle left-hand traffic normal calculation
  - Apply half-width and elevation offsets correctly

- [x] 1.3 Implement `buildStraightRoadGeometry()` for multi-segment roads without curves
  - _Requirements: 1.1, 1.2, 1.3, 1.4_
  - Create vertex arrays with proper sharing at segment boundaries
  - Generate triangle indices for continuous road surface
  - Populate UV coordinates for texture mapping (maintain 0.08 scale factor)

- [x] 1.4 Add unit tests for straight road geometry
  - _Requirements: 1.1, 1.2, 1.3, 1.4_
  - Test 2-segment road: verify 6 unique vertices (not 8)
  - Test 5-segment road: verify vertex continuity at all boundaries
  - Test vertex coordinate accuracy (tolerance < 0.001m)

### Phase 2: Corner and Curve Handling

- [x] 2.1 Implement `calculateMiterVertex()` for road corners
  - _Requirements: 1.5, 2.3_
  - Calculate angle bisector for two consecutive segments
  - Compute miter offset: `hw / cos(angle/2)`
  - Clamp maximum miter extension to `2.5 × hw`

- [x] 2.2 Implement `calculateBevelVertex()` fallback for sharp angles
  - _Requirements: 1.5, 2.3_
  - Detect when miter exceeds threshold
  - Insert direct connection between segment endpoints

- [x] 2.3 Integrate corner handling into `buildContinuousRoadGeometry()` main function
  - _Requirements: 1.1, 1.5, 2.3_
  - Detect angle between consecutive segments
  - Choose miter or bevel join based on angle
  - Insert extra vertices for smooth curves

- [x] 2.4 Add unit tests for corners and curves
  - _Requirements: 1.5, 2.3_
  - Test 90° corner: verify miter vertex inserted
  - Test 15° sharp angle: verify bevel fallback activated
  - Test S-curve (alternating turns): verify smooth geometry

### Phase 3: Intersection Junction Handling

- [x] 3.1 Implement `findJunctionNodes()` to identify multi-road intersections
  - _Requirements: 2.1, 2.2_
  - Query `sim.graph.core` nodes with 3+ connected edges
  - Group edges by junction node
  - Calculate edge angles and sort clockwise

- [x] 3.2 Implement `buildIntersectionGeometry()` for N-way junctions
  - _Requirements: 2.1, 2.2, 2.4, 2.5_
  - Create triangle fan from center point to outer perimeter
  - Handle roads of different widths with smooth transitions
  - Separate geometries by elevation level
  - Blend with existing intersection node caps

- [x] 3.3 Add unit tests for intersection geometry
  - _Requirements: 2.1, 2.2, 2.4_
  - Test 4-way intersection: verify octagonal fill mesh
  - Test T-junction: verify triangular fill mesh
  - Test intersection with elevation mismatch: verify separate meshes

### Phase 4: Material Batching and Optimization

- [x] 4.1 Implement `RoadBatchManager` class
  - _Requirements: 4.1, 4.4, 4.5_
  - Create batch key generation: `${materialType}_${elevation}_${major}`
  - Implement `addRoad()` to accumulate geometries
  - Implement `mergeBatch()` using THREE.BufferGeometryUtils.mergeGeometries()

- [x] 4.2 Define material batching strategy
  - _Requirements: 4.1, 4.4, 4.5_
  - Batch asphalt roads by elevation (0.35, 4.35, 8.35, etc.)
  - Batch major roads separately from local roads
  - Limit batch size to 50 ways per merge operation

- [x] 4.3 Implement `buildRoadGeometries()` orchestration function
  - _Requirements: 4.1, 4.4, 4.5_
  - Iterate through `city.ways`
  - Build geometry for each way using `buildContinuousRoadGeometry()`
  - Add to appropriate batch via `RoadBatchManager`
  - Build intersection geometries
  - Return array of merged meshes

- [x] 4.4 Add performance measurement utilities
  - _Requirements: 4.1, 4.2, 7.1, 7.2, 7.3, 7.4_
  - Log draw call count before and after
  - Log vertex count before and after
  - Measure frame time during camera orbit
  - Log initial scene load time

### Phase 5: Scene Integration

- [x] 5.1 Modify `createIndoreScene()` to use new road geometry builder
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2_
  - Import `buildRoadGeometries` from `roadGeometry.ts`
  - Replace per-segment `addQuad` calls with continuous geometry
  - Preserve material assignments (asphalt, sidewalk, markings)
  - Maintain existing elevation calculations

- [x] 5.2 Update road batch creation to use merged geometries
  - _Requirements: 4.1, 4.4, 4.5_
  - Remove old `TexturedBatch` for roads
  - Create THREE.Mesh instances from batched geometries
  - Apply existing materials (asphaltMat, sidewalkMat, etc.)
  - Add meshes to scene with correct shadow settings

- [x] 5.3 Preserve road marking overlay system
  - _Requirements: 5.6_
  - Keep lane divider quad generation unchanged
  - Keep crosswalk stripe generation unchanged
  - Keep edge line generation unchanged
  - Verify markings align with new continuous roads

- [x] 5.4 Preserve sidewalk rendering
  - _Requirements: 5.7_
  - Keep sidewalk `addQuad` calls or convert to continuous geometry
  - Verify sidewalk edges align with new road edges
  - Maintain 1.0m offset from road edge

### Phase 6: Compatibility Testing

- [x] 6.1 Verify traffic simulation compatibility
  - _Requirements: 5.1_
  - Run `IndoreSimulation` with new road geometry
  - Verify vehicles route along roads correctly
  - Verify no vehicles fall through road surface
  - Check vehicle elevation matches road elevation

- [x] 6.2 Verify bridge construction snapping
  - _Requirements: 5.2_
  - Test `snap()` function from `network.ts`
  - Verify construction preview snaps to road nodes
  - Verify validation checks road clearances correctly

- [x] 6.3 Verify infrastructure placement validation
  - _Requirements: 5.3_
  - Test placing bridges, roads, drainage
  - Verify clearance checks work with new geometry
  - Verify "too close to existing road" detection

- [ ] 6.4 Verify Canvas2D fallback overlay
  - _Requirements: 5.5_
  - Test in browsers without WebGL
  - Verify 2D overlay roads align with 3D geometry
  - Verify traffic V/C coloring overlay aligns

### Phase 7: Edge Cases and Special Road Types

- [x] 7.1 Handle railway tracks
  - _Requirements: 6.1_
  - Apply continuous geometry to `railway=yes` ways
  - Maintain 2m half-width for rail
  - Verify rail elevation handling

- [x] 7.2 Handle footways and paths
  - _Requirements: 6.2_
  - Apply continuous geometry to `highway=footway/path` ways
  - Maintain 1.2m half-width for paths
  - Verify distinct material rendering

- [x] 7.3 Handle waterways (rivers)
  - _Requirements: 6.3_
  - Apply continuous geometry to `waterway=river` ways
  - Maintain 9m half-width for rivers
  - Keep 0.19m elevation for water surface

- [x] 7.4 Handle degenerate segments
  - _Requirements: 6.4, 6.5_
  - Skip segments shorter than 0.2m
  - Handle single-segment ways (2 points)
  - Detect and handle self-intersecting paths

- [x] 7.5 Handle one-way roads with reversed direction
  - _Requirements: 6.6_
  - Verify `oneway=-1` roads render correctly
  - Maintain geometric continuity regardless of direction

- [x] 7.6 Handle roundabouts
  - _Requirements: 6.7_
  - Detect `junction=roundabout` ways
  - Apply miter joins with smaller angle steps
  - Verify smooth circular appearance

### Phase 8: Performance Optimization

- [ ] 8.1 Profile and measure baseline performance
  - _Requirements: 4.1, 4.2, 4.3, 7.1, 7.2, 7.3, 7.4, 7.5_
  - Record draw call count in current implementation
  - Record frame time at 1500m distance
  - Record RAM usage (performance.memory API)
  - Record initial load time

- [ ] 8.2 Optimize batch sizes
  - _Requirements: 4.1, 4.4, 4.5_
  - Experiment with 25, 50, 75, 100 ways per batch
  - Measure impact on draw calls vs memory
  - Choose optimal batch size (target: 50)

- [ ] 8.3 Add Level of Detail (LOD) if needed
  - _Requirements: 4.6_
  - Implement simplified geometry for roads beyond 2000m distance
  - Reduce vertex density for distant roads
  - Switch LOD based on camera distance

- [ ] 8.4 Verify performance targets met
  - _Requirements: 4.1, 4.2, 4.3, 7.6_
  - Confirm ≥15% draw call reduction
  - Confirm 60 FPS at 2200m elevation
  - Confirm ≤5% RAM increase
  - Confirm frame time reduction during panning

### Phase 9: Integration Testing and QA

- [ ] 9.1 Visual regression testing
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.3_
  - Compare screenshots before and after at 10 camera positions
  - Verify no visible gaps at any camera angle
  - Verify roads appear visually identical (minus gaps)

- [ ] 9.2 Full map stress test
  - _Requirements: 4.2, 4.3_
  - Load complete indore.geojson (all 400+ ways)
  - Pan camera across entire map boundary
  - Verify stable 60 FPS throughout
  - Monitor for memory leaks during extended use

- [ ] 9.3 Cross-browser testing
  - _Requirements: 5.5_
  - Test in Chrome, Firefox, Edge
  - Test in Safari if available
  - Test Canvas2D fallback mode
  - Verify consistent rendering across browsers

- [ ] 9.4 Test with infrastructure construction active
  - _Requirements: 5.2, 5.3_
  - Build 5 bridges at different locations
  - Verify construction preview renders correctly
  - Verify validation feedback aligns with roads
  - Toggle underground/above-ground view

### Phase 10: Documentation and Deployment

- [x] 10.1 Add inline code documentation
  - Document `roadGeometry.ts` functions with JSDoc
  - Explain miter vs bevel join logic
  - Document batch key format
  - Add usage examples

- [ ] 10.2 Update MODIFICATIONS_LOG.md
  - List all modified files
  - Describe changes to scene.ts
  - Document new roadGeometry.ts module
  - Record performance improvements achieved

- [ ] 10.3 Create performance comparison report
  - Baseline vs optimized draw calls
  - Baseline vs optimized frame times
  - Baseline vs optimized memory usage
  - Visual examples of eliminated gaps

- [ ]* 10.4 (Optional) Create user-facing documentation
  - Explain improved road rendering
  - Describe performance benefits
  - Add before/after comparison images

## Checkpoints

### Checkpoint 1: After Phase 2 (Core Geometry Working)
- Straight roads render continuously without gaps
- Corners render smoothly with miter joins
- Unit tests passing for geometry builder
- Ready to proceed to intersection handling

### Checkpoint 2: After Phase 5 (Scene Integration Complete)
- Full Indore map renders with continuous roads
- No visible gaps at segment boundaries
- Materials and textures apply correctly
- Ready for performance optimization

### Checkpoint 3: After Phase 8 (Performance Optimized)
- Draw call reduction target met (≥15%)
- Frame rate target met (60 FPS)
- Memory usage target met (≤5% increase)
- Ready for final QA

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["1.4", "2.1", "2.2"] },
    { "id": 4, "tasks": ["2.3"] },
    { "id": 5, "tasks": ["2.4", "3.1"] },
    { "id": 6, "tasks": ["3.2"] },
    { "id": 7, "tasks": ["3.3", "4.1"] },
    { "id": 8, "tasks": ["4.2", "4.3", "4.4"] },
    { "id": 9, "tasks": ["5.1", "5.2"] },
    { "id": 10, "tasks": ["5.3", "5.4"] },
    { "id": 11, "tasks": ["6.1", "6.2", "6.3", "6.4", "7.1", "7.2", "7.3", "7.4", "7.5", "7.6"] },
    { "id": 12, "tasks": ["8.1"] },
    { "id": 13, "tasks": ["8.2", "8.3"] },
    { "id": 14, "tasks": ["8.4", "9.1", "9.2", "9.3", "9.4"] },
    { "id": 15, "tasks": ["10.1", "10.2", "10.3"] }
  ]
}
```

## Notes

### Implementation Guidelines

1. **Incremental Development**: Build and test each phase before moving to the next
2. **Performance Monitoring**: Profile after each major change to catch regressions early
3. **Visual Verification**: Inspect roads visually from multiple angles after each phase
4. **Fallback Strategy**: If a geometry build fails, log error and fall back to per-segment rendering for that specific way
5. **Coordinate Precision**: Use at least 3 decimal places for all coordinate calculations to minimize floating-point errors

### Performance Targets

- **Draw Calls**: Reduce from ~850 to <700 (17% reduction)
- **Frame Time**: Maintain <16.67ms average (60 FPS) during orbit at 1500m
- **Memory**: Keep peak usage <1.2 × baseline
- **Load Time**: Keep initial scene build under 2 seconds on mid-range hardware

### Testing Strategy

- **Unit Tests**: Test individual geometry builder functions in isolation
- **Integration Tests**: Test full scene rendering with new geometry
- **Performance Tests**: Automated benchmarks run on every build
- **Visual Tests**: Manual inspection + screenshot comparison
- **Compatibility Tests**: Verify existing features still work

### Code Quality Standards

- TypeScript strict mode enabled
- ESLint rules followed
- JSDoc comments for all public functions
- Unit test coverage >90% for new code
- No TODO comments in final commit
- No console.log statements in production code (use proper logging if needed)

### Edge Case Handling Priority

1. **High Priority**: Short segments, sharp angles, elevation changes (common in Indore data)
2. **Medium Priority**: Roundabouts, one-way reversals, T-junctions (moderate frequency)
3. **Low Priority**: Self-intersecting paths, 180° reversals (rare, may skip in v1)

### Known Limitations

- Roundabouts may still show slight faceting if angle steps >20° (acceptable tradeoff)
- Very sharp angles (<10°) may use bevel joins instead of perfect miters (acceptable)
- Extreme elevation ramps (>20% grade) may require manual adjustment (rare in real data)
- Roads crossing map boundary are clamped, may show slight distortion at edges (existing behavior)

### Future Enhancements (Out of Scope)

- Smooth bezier curve interpolation for curved roads
- Animated road construction visualization
- Dynamic road damage/wear effects
- Procedural road texture variation
- Real-time road width adjustment based on traffic load
