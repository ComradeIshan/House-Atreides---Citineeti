# Implementation Plan

## Overview

This plan implements the interactive 3D infrastructure construction system for the CitiNeeti Indore digital twin. The implementation is organized into logical phases that build upon each other, starting with core data structures and state management, then adding geometry generation, UI components, and finally integration with traffic simulation.

The implementation preserves all existing functionality and builds on top of the current architecture without replacing core modules.

## Tasks

- [x] 1. Core Infrastructure Types and State Management
  - [x] 1.1 Create infrastructure construction type definitions _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_
  - [x] 1.2 Create ConstructionState interface and types _Requirements: 5.2, 5.3, 5.4_
  - [x] 1.3 Create InfrastructureConfig interface with parameter types _Requirements: 5.7_
  - [x] 1.4 Create ProposedInfrastructure and InfrastructureGeometry interfaces _Requirements: 1.1_
  - [x] 1.5 Create ValidationResult and ValidationError types _Requirements: 2.8, 5.9_

- [x] 2. Construction Manager State Machine
  - [x] 2.1 Implement ConstructionManager class with state machine _Requirements: 5.2, 5.3, 5.4, 5.10, 5.11_
  - [x] 2.2 Implement startConstruction method to initiate workflow _Requirements: 5.2_
  - [x] 2.3 Implement onMapClick handler for point selection _Requirements: 5.3, 5.4_
  - [x] 2.4 Implement phase transition logic (idle → selecting_start → selecting_end → previewing) _Requirements: 5.2, 5.3, 5.4_
  - [x] 2.5 Implement updateConfig method to handle parameter changes _Requirements: 5.7, 5.8_
  - [x] 2.6 Implement confirmConstruction method to finalize infrastructure _Requirements: 5.10_
  - [x] 2.7 Implement cancelConstruction method to reset state _Requirements: 5.11_
  - [x] 2.8 Implement preview geometry lifecycle management _Requirements: 5.5, 5.6_

- [x] 3. Validation Layer
  - [x] 3.1 Implement validatePlacement function with basic checks _Requirements: 2.8, 5.9_
  - [x] 3.2 Implement same point validation _Requirements: 2.8_
  - [x] 3.3 Implement network connectivity check using graph.core _Requirements: 2.1, 3.5_
  - [x] 3.4 Implement minimum distance validation (20m) _Requirements: 2.8_
  - [x] 3.5 Implement curve radius feasibility check _Requirements: 2.8_
  - [x] 3.6 Implement building collision detection _Requirements: 2.5_
  - [x] 3.7 Implement pier obstruction check for existing roads _Requirements: 2.6_

- [x] 4. Procedural Geometry - Core Utilities
  - [x] 4.1 Implement getRoadDirection function to analyze endpoint roads _Requirements: 1.2, 2.3_
  - [x] 4.2 Implement generateHermiteSpline for smooth curve generation _Requirements: 1.2, 2.3, 2.4_
  - [x] 4.3 Implement spline length calculation _Requirements: 3.6_
  - [x] 4.4 Implement checkCollision with building polygons _Requirements: 2.5_
  - [x] 4.5 Implement pointInPolygon utility for spatial checks _Requirements: 2.5_

- [x] 5. Bridge Geometry Generation
  - [x] 5.1 Implement generateBridgeGeometry function _Requirements: 1.1, 1.2_
  - [x] 5.2 Generate smooth spline centerline from endpoints _Requirements: 1.2, 2.3_
  - [x] 5.3 Create deck geometry as tube along spline _Requirements: 1.1_
  - [x] 5.4 Calculate and position support piers with collision avoidance _Requirements: 1.3, 2.6_
  - [x] 5.5 Generate entry and exit ramps with smooth elevation transitions _Requirements: 1.1, 2.4_
  - [x] 5.6 Generate guardrails on both sides _Requirements: 1.4_
  - [x] 5.7 Apply materials consistent with city environment _Requirements: 1.6_
  - [x] 5.8 Calculate deck width from lane configuration _Requirements: 1.5_
  - [x] 5.9 Add lane markings and construction details _Requirements: 1.1_

- [x] 6. Additional Infrastructure Geometry Generators
  - [x] 6.1 Implement generateFlyoverGeometry with grade separation _Requirements: 4.2_
  - [x] 6.2 Implement generateRoadGeometry for new road segments _Requirements: 4.3_
  - [x] 6.3 Implement generatePipelineGeometry for underground pipes _Requirements: 4.4_
  - [x] 6.4 Implement generateDrainageGeometry for drainage networks _Requirements: 4.5_
  - [x] 6.5 Implement generateFootbridgeGeometry with stairs _Requirements: 4.6_
  - [x] 6.6 Implement underground visualization mode toggle _Requirements: 4.9_

- [x] 7. Traffic Integration
  - [x] 7.1 Implement integrateIntoNetwork function _Requirements: 3.1, 3.5_
  - [x] 7.2 Create new vertices along infrastructure centerline _Requirements: 3.1_
  - [x] 7.3 Create edges with appropriate capacity and speed _Requirements: 3.1_
  - [x] 7.4 Connect infrastructure to existing network at endpoints _Requirements: 3.1, 3.2_
  - [x] 7.5 Update strongly connected component after integration _Requirements: 3.5_
  - [x] 7.6 Implement updateVehicleElevation for 3D infrastructure tracking _Requirements: 3.3, 3.4_
  - [x] 7.7 Maintain separate baseline and proposal traffic calculations _Requirements: 3.7_

- [ ] 8. Rendering Integration
  - [x] 8.1 Integrate ConstructionManager with createMap function _Requirements: 6.1_
  - [x] 8.2 Add preview group to Three.js scene _Requirements: 5.5, 5.6_
  - [x] 8.3 Implement showPreview with green/red coloring _Requirements: 5.5, 5.6_
  - [x] 8.4 Implement addToScene for confirmed infrastructure _Requirements: 5.10_
  - [x] 8.5 Implement clearPreview for cancellation _Requirements: 5.11_
  - [x] 8.6 Use existing coordinate system and projections _Requirements: 6.4, 6.5_
  - [ ] 8.7 Preserve existing map controls and camera _Requirements: 6.3_

- [ ] 9. UI Components
  - [x] 9.1 Create InfrastructureConstructionPanel component _Requirements: 5.1_
  - [x] 9.2 Add infrastructure type buttons with icons _Requirements: 5.1_
  - [x] 9.3 Add phase indicator for construction workflow _Requirements: 5.2, 5.3, 5.4_
  - [x] 9.4 Add configuration controls (lanes, elevation, curve radius) _Requirements: 5.7_
  - [x] 9.5 Add validation message display _Requirements: 5.9_
  - [x] 9.6 Add confirm and cancel action buttons _Requirements: 5.10, 5.11_
  - [x] 9.7 Add length and cost estimation display _Requirements: 5.7_
  - [ ] 9.8 Style UI with minimal, professional design _Requirements: 5.12_
  - [x] 9.9 Integrate panel into Workspace component _Requirements: 5.1_

- [ ] 10. Performance Optimizations
  - [x] 10.1 Implement geometry instancing for repeated elements _Requirements: 7.2_
  - [x] 10.2 Implement material sharing across infrastructure _Requirements: 7.2_
  - [ ] 10.3 Implement distance-based LOD for far infrastructure _Requirements: 7.3_
  - [x] 10.4 Implement proper geometry disposal on removal _Requirements: 7.7_
  - [x] 10.5 Optimize React re-renders with useMemo and useCallback _Requirements: 7.5_
  - [ ] 10.6 Implement frustum culling checks _Requirements: 7.4_
  - [x] 10.7 Avoid per-frame recalculations _Requirements: 7.5_

- [x] 11. Integration and Testing
  - [x] 11.1 Test straight bridge construction _Requirements: 1.1, 1.2_
  - [x] 11.2 Test curved bridge with road direction alignment _Requirements: 1.2, 2.3_
  - [x] 11.3 Test bridge crossing water bodies _Requirements: 2.2_
  - [x] 11.4 Test bridge near buildings with collision detection _Requirements: 2.5_
  - [x] 11.5 Test vehicle movement across bridge geometry _Requirements: 3.2, 3.3, 3.4_
  - [x] 11.6 Test multiple infrastructure placements _Requirements: 7.11_
  - [x] 11.7 Test construction workflow cancellation _Requirements: 5.11_
  - [x] 11.8 Test configuration parameter updates _Requirements: 5.8_
  - [x] 11.9 Test invalid placement rejection _Requirements: 2.8, 5.9_
  - [x] 11.10 Test memory cleanup on deletion _Requirements: 7.7_

- [ ] 12. Documentation and Preservation
  - [x] 12.1 Document modified files and integration points _Requirements: 6.1_
  - [ ] 12.2 Verify existing Malwa-Nagar simulator still works _Requirements: 6.9_
  - [ ] 12.3 Verify existing analytical dashboard preserved _Requirements: 6.8_
  - [x] 12.4 Verify no duplicate network or map data structures _Requirements: 6.6_
  - [x] 12.5 Add inline code documentation for algorithms _Requirements: 6.1_
  - [x] 12.6 Create user guide for infrastructure construction _Requirements: 5.1_

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5"] },
    { "id": 1, "tasks": ["2.1", "3.1", "4.1", "4.2", "4.3", "4.4", "4.5"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4", "3.2", "3.3", "3.4", "3.5", "3.6", "3.7"] },
    { "id": 3, "tasks": ["2.5", "2.6", "2.7", "2.8", "5.1", "5.2", "5.3", "5.4", "5.5", "5.6", "5.7", "5.8", "5.9"] },
    { "id": 4, "tasks": ["6.1", "6.2", "6.3", "6.4", "6.5", "6.6", "7.1", "7.2", "7.3", "7.4", "7.5"] },
    { "id": 5, "tasks": ["7.6", "7.7", "8.1", "8.2", "8.3", "8.4", "8.5", "8.6", "8.7"] },
    { "id": 6, "tasks": ["9.1", "9.2", "9.3", "9.4", "9.5", "9.6", "9.7", "9.8", "9.9"] },
    { "id": 7, "tasks": ["10.1", "10.2", "10.3", "10.4", "10.5", "10.6", "10.7"] },
    { "id": 8, "tasks": ["11.1", "11.2", "11.3", "11.4", "11.5", "11.6", "11.7", "11.8", "11.9", "11.10"] },
    { "id": 9, "tasks": ["12.1", "12.2", "12.3", "12.4", "12.5", "12.6"] }
  ]
}
```

## Notes

### Implementation Strategy

The implementation follows a bottom-up approach:
1. Define core data structures and types
2. Build state management and validation logic
3. Implement geometry generation algorithms
4. Integrate with existing rendering and traffic systems
5. Add UI layer
6. Optimize performance
7. Test and document

### Key Files to Create

New files:
- `src/lib/indore/constructionManager.ts` - State machine and orchestration
- `src/lib/indore/validation.ts` - Placement validation logic
- `src/lib/indore/geometryGenerator.ts` - Procedural geometry functions
- `src/lib/indore/trafficIntegration.ts` - Network graph updates
- `src/app/indore/InfrastructureConstructionPanel.tsx` - UI component

### Key Files to Modify

Existing files:
- `src/lib/indore/map.ts` - Integrate ConstructionManager
- `src/app/indore/Workspace.tsx` - Add construction panel
- `src/lib/indore/sim.ts` - Support vehicles on elevated infrastructure

### Testing Checkpoints

After wave 3: Core geometry generation working, can generate bridge previews
After wave 5: Traffic integration complete, vehicles can traverse bridges
After wave 6: UI complete, full construction workflow functional
After wave 8: Integration testing complete, all acceptance criteria validated

### Performance Targets

- Bridge generation: < 100ms
- Preview update: < 50ms  
- Frame rate with 5+ bridges: > 30 FPS
- Memory usage: < 16 GB with full city + multiple infrastructure

### Preservation Checklist

Verify before considering complete:
- Malwa-Nagar simulator works unchanged
- Existing map views and controls preserved
- Analytical dashboard displays correctly
- Traffic simulation baseline calculations unchanged
- No hardcoded coordinates or duplicated network graph
- All existing tests pass


## Verification notes

TypeScript and all 39 Vitest tests passed, including 16 construction tests. The Indore and Malwa-Nagar pages and Indore API returned HTTP 200. See `docs/indore-construction.md` for usage and file notes.

Open checks require an interactive browser. Verify camera and map controls, panel layout, distance detail and frustum culling, Malwa-Nagar interaction and the analytical dashboard. Measure full-city frame rate and memory with five or more spans, and record preview and generation timing on target hardware.
