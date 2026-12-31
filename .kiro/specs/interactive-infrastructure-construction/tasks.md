# Implementation Plan

## Overview

This plan implements interactive 3D infrastructure construction for CitiNeeti Indore with intelligent suggestions, optimized building density, enhanced traffic integration, and redesigned UI. The implementation builds on existing components and preserves all current functionality.

## Tasks

- [x] 1. Building Density Optimization
  - [x] 1.1 Select demonstration ward for density reduction _Requirements: 1.1_
  - [x] 1.2 Reduce building density by 25-30% in selected ward _Requirements: 1.1_
  - [x] 1.3 Increase road setback distance to 8-12 meters _Requirements: 1.2_
  - [x] 1.4 Verify geographical characteristics preserved _Requirements: 1.3_

- [x] 2. Infrastructure Suggestion Engine
  - [x] 2.1 Create SuggestionEngine class _Requirements: 2.1, 2.2_
  - [x] 2.2 Implement congestion identification (V/C ratio) _Requirements: 2.2_
  - [x] 2.3 Implement connectivity gap detection _Requirements: 2.2_
  - [x] 2.4 Implement water crossing suggestions _Requirements: 2.3_
  - [x] 2.5 Implement flyover suggestions _Requirements: 2.3_
  - [x] 2.6 Add visual highlights for suggestions _Requirements: 2.4_
  - [x] 2.7 Add benefit explanations _Requirements: 2.5_
  - [x] 2.8 Add Suggest button to Build panel _Requirements: 2.1_
  - [x] 2.9 Implement suggestion ranking heuristics _Requirements: 2.6_

- [x] 3. Bridge Traffic Integration
  - [x] 3.1 Update network graph with bridge edges _Requirements: 3.1_
  - [x] 3.2 Implement dynamic vehicle rerouting _Requirements: 3.2_
  - [x] 3.3 Update vehicle elevation tracking _Requirements: 3.3_
  - [x] 3.4 Add vehicle-bridge collision prevention _Requirements: 3.4_
  - [x] 3.5 Maintain baseline/proposal separation _Requirements: 3.5_

- [x] 4. Right Panel UI Redesign
  - [x] 4.1 Create MetricCard component _Requirements: 4.1_
  - [x] 4.2 Implement spacing standards _Requirements: 4.2_
  - [x] 4.3 Add collapsible sections _Requirements: 4.3_
  - [x] 4.4 Apply color coding _Requirements: 4.4_
  - [x] 4.5 Restructure traffic assumptions _Requirements: 4.5, 4.6_
  - [x] 4.6 Restructure comparison table _Requirements: 4.5, 4.6_

- [x] 5. Core Types and State
  - [x] 5.1 Update ConstructionState with suggestions _Requirements: 2.1_
  - [x] 5.2 Create Suggestion interfaces _Requirements: 2.3_
  - [x] 5.3 Create MetricCard interface _Requirements: 4.1_

- [x] 6. Bridge Geometry
  - [x] 6.1 Implement generateBridgeGeometry _Requirements: 5.1, 5.2_
  - [x] 6.2 Generate smooth spline centerline _Requirements: 5.2_
  - [x] 6.3 Create deck as tube along spline _Requirements: 5.1_
  - [x] 6.4 Position piers with collision avoidance _Requirements: 5.3_
  - [x] 6.5 Generate guardrails _Requirements: 5.4_
  - [x] 6.6 Calculate deck width _Requirements: 5.5_

- [x] 7. Additional Infrastructure
  - [x] 7.1 Implement flyover geometry _Requirements: 6.1_
  - [x] 7.2 Implement road geometry _Requirements: 6.1_
  - [x] 7.3 Implement pipeline geometry _Requirements: 6.1_
  - [x] 7.4 Implement drainage geometry _Requirements: 6.1_
  - [x] 7.5 Add underground view toggle _Requirements: 6.3_

- [x] 8. Rendering Integration
  - [x] 8.1 Integrate with createMap _Requirements: 7.5_
  - [x] 8.2 Add preview with green/red _Requirements: 5.1_
  - [x] 8.3 Add confirmed infrastructure _Requirements: 5.1_
  - [x] 8.4 Implement suggestion highlights _Requirements: 2.4_

- [x] 9. Performance
  - [x] 9.1 Use geometry instancing _Requirements: 7.2_
  - [x] 9.2 Share materials _Requirements: 7.2_
  - [x] 9.3 Implement disposal _Requirements: 7.4_
  - [x] 9.4 Optimize React renders _Requirements: 7.3_

- [x] 10. Testing
  - [x] 10.1 Test building density reduction _Requirements: 1.1_
  - [x] 10.2 Test suggestion engine _Requirements: 2.2_
  - [x] 10.3 Test bridge with traffic rerouting _Requirements: 3.2_
  - [x] 10.4 Test vehicle elevation _Requirements: 3.3_
  - [x] 10.5 Test metric card UI _Requirements: 4.1_
  - [ ] 10.6 Verify frame rate _Requirements: 7.5_

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "5.1", "5.2", "5.3"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5", "6.1", "6.2", "6.3"] },
    { "id": 2, "tasks": ["2.6", "2.7", "2.8", "2.9", "3.1", "3.2", "6.4", "6.5", "6.6"] },
    { "id": 3, "tasks": ["3.3", "3.4", "3.5", "4.1", "4.2", "4.3", "7.1", "7.2", "7.3", "7.4"] },
    { "id": 4, "tasks": ["4.4", "4.5", "4.6", "7.5", "8.1", "8.2", "8.3", "8.4"] },
    { "id": 5, "tasks": ["9.1", "9.2", "9.3", "9.4"] },
    { "id": 6, "tasks": ["10.1", "10.2", "10.3", "10.4", "10.5", "10.6"] }
  ]
}
```

## Notes

### Key Files

**New:**
- `src/lib/indore/suggestionEngine.ts`
- `src/components/MetricCard.tsx`

**Modified:**
- `src/lib/indore/geo.ts` - Reduce building density in selected ward
- `src/lib/indore/constructionManager.ts` - Add suggestion support
- `src/app/indore/InfrastructureConstructionPanel.tsx` - Add Suggest button
- `src/app/indore/Workspace.tsx` - Integrate metric cards

### Implementation Priority

1. Building density (wave 0) enables easier construction testing
2. Suggestion engine (waves 1-2) provides intelligent placement
3. Traffic integration (wave 3) makes bridges functional
4. UI redesign (waves 3-4) improves usability
5. Performance (wave 5) ensures smooth operation
6. Testing (wave 6) validates all features
