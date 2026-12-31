# Requirements Document: Road Continuity and Performance Optimization

## Introduction

The Indore 3D digital twin currently renders roads as individual rectangular segments using the `addQuad` function in `scene.ts`. Each road segment from the OpenStreetMap way data is drawn independently, resulting in visible gaps, misalignments, and seams at segment boundaries, intersections, and curves. This document specifies requirements to eliminate these discontinuities while maintaining or improving rendering performance.

## Glossary

- **Road Segment**: A single straight section between two consecutive waypoints in an OSM way path
- **Road Way**: A complete polyline path representing a continuous road (e.g., "M.G.ROAD")
- **Junction Node**: A point where three or more road segments meet
- **Intersection**: The geometric area where multiple roads cross
- **Half-Width (hw)**: The distance from road centerline to edge, calculated as `max(2.6, lanes × 1.65)` meters
- **addQuad**: The current function that creates a rectangular mesh for a road segment
- **Elevation (h)**: The Y-coordinate height of a road surface, affected by bridges/tunnels
- **Left Normal (ln)**: The perpendicular vector pointing to the left side of the road direction

## Requirements

### Requirement 1: Eliminate Visible Gaps Between Connected Road Segments

**User Story**: As a city planner viewing the 3D map, I want all connected road segments to form continuous visual roads without gaps, so I can accurately assess road networks and infrastructure placement.

#### Acceptance Criteria

1.1 WHEN two consecutive segments of the same road way are rendered, THEN there SHALL be no visible gap between the end of segment i and the start of segment i+1

1.2 WHEN the camera is positioned at any distance from 55m to 12,000m from a road, THEN no unintended gaps SHALL be visible between connected segments

1.3 WHEN two road segments meet at a junction node with identical elevations, THEN their edges SHALL align without offset or seam

1.4 WHEN a road way contains more than 10 segments, THEN all consecutive segments SHALL maintain continuous geometry throughout the entire way

1.5 WHEN roads with different widths connect at a junction, THEN the transition SHALL be smooth with proper tapering geometry

### Requirement 2: Handle Intersection Geometry Correctly

**User Story**: As a simulation engineer, I need intersections to render smoothly without Z-fighting or gaps, so traffic routing visualization remains clear and accurate.

#### Acceptance Criteria

2.1 WHEN three or more roads meet at a junction node, THEN the intersection area SHALL be covered by continuous geometry without holes

2.2 WHEN roads of different widths intersect, THEN the geometry SHALL transition smoothly without abrupt discontinuities

2.3 WHEN a road curves through multiple segments, THEN the outer and inner edges SHALL form smooth arcs without visible faceting

2.4 WHEN roads intersect at different elevations (bridge over road), THEN each elevation level SHALL maintain continuous geometry independently

2.5 WHEN intersection node caps are rendered (existing cylinder geometry), THEN they SHALL blend seamlessly with connecting road segments

### Requirement 3: Preserve Geographical and Functional Accuracy

**User Story**: As a GIS specialist, I need the visual road improvements to maintain real-world coordinates and network topology, so traffic simulation and infrastructure placement remain accurate.

#### Acceptance Criteria

3.1 THE system SHALL preserve all existing road centerline coordinates from OSM data

3.2 THE system SHALL maintain existing road width calculations based on lane count and road type

3.3 THE system SHALL preserve elevation values for bridges, tunnels, and ground-level roads

3.4 THE system SHALL maintain existing road network topology (from/to node connections)

3.5 THE system SHALL NOT artificially connect roads that are intentionally disconnected in OSM data

3.6 WHEN a road has level=1 (bridge) or level=-1 (tunnel), THE system SHALL maintain vertical separation without crossover

### Requirement 4: Optimize Rendering Performance

**User Story**: As a user exploring the full Indore map, I want smooth camera movement and fast rendering, so I can navigate the 3D environment without lag or stuttering.

#### Acceptance Criteria

4.1 THE system SHALL reduce total draw calls by at least 15% compared to the current per-segment approach

4.2 THE system SHALL maintain frame rate at 60 FPS on a mid-range laptop (Intel i5 8th gen, integrated graphics) when viewing the full map from elevation 2200m

4.3 THE system SHALL NOT increase peak RAM consumption by more than 5% compared to current implementation under equivalent viewing conditions

4.4 THE system SHALL batch road segments of the same material into merged geometries where practical

4.5 THE system SHALL reuse THREE.js BufferGeometry and Material instances across similar road types

4.6 WHEN the camera distance exceeds 2000m, THE system SHALL apply level-of-detail optimizations if needed to maintain 60 FPS

### Requirement 5: Maintain Compatibility with Existing Systems

**User Story**: As a developer, I need the road continuity fix to work seamlessly with existing features, so traffic simulation, infrastructure construction, and UI overlays continue functioning correctly.

#### Acceptance Criteria

5.1 THE system SHALL maintain compatibility with the existing traffic simulation (`IndoreSimulation` class)

5.2 THE system SHALL preserve the bridge construction system's ability to snap to road network nodes

5.3 THE system SHALL maintain the infrastructure construction validation that checks road clearances

5.4 THE system SHALL NOT modify the `network.ts` graph structure (nodes, edges, core component)

5.5 THE system SHALL preserve the Canvas2D fallback overlay that draws roads in 2D mode

5.6 THE system SHALL maintain the existing road marking overlay system (lane dividers, crosswalks, edge lines)

5.7 WHEN sidewalks are rendered alongside roads, THEY SHALL align with the new continuous road geometry

### Requirement 6: Handle Edge Cases and Special Road Types

**User Story**: As a comprehensive city simulator, the system must correctly handle all road types and geometric edge cases present in the Indore OSM data.

#### Acceptance Criteria

6.1 WHEN a road is marked as `railway=yes`, THE system SHALL render it with continuous rail geometry

6.2 WHEN a road is marked as `highway=footway` or `highway=path`, THE system SHALL render narrower continuous paths

6.3 WHEN a road is marked as `waterway=river`, THE system SHALL render continuous river geometry

6.4 WHEN a road way contains only 2 points (single segment), THE system SHALL render it correctly without special logic

6.5 WHEN a road segment length is less than 0.2 meters, THE system SHALL skip or merge it to avoid degenerate geometry

6.6 WHEN a one-way road reverses direction (`oneway=-1`), THE system SHALL maintain geometric continuity

6.7 WHEN a roundabout junction is rendered, THE system SHALL create smooth circular geometry without angular facets

### Requirement 7: Measurable Performance Benchmarks

**User Story**: As a QA engineer, I need quantifiable performance metrics to verify the optimization meets requirements.

#### Acceptance Criteria

7.1 THE system SHALL log the total number of draw calls for road rendering in development console

7.2 THE system SHALL measure and report frame time (ms per frame) during camera orbit animation

7.3 THE system SHALL measure initial scene load time from OSM data ingestion to first render

7.4 THE system SHALL provide a comparison of vertex count before and after the continuity fix

7.5 THE system SHALL track peak GPU memory usage (via browser dev tools) during full map view

7.6 WHEN the fix is deployed, THE system SHALL demonstrate frame time reduction of at least 10% during camera panning at distance 1500m

## Out of Scope

- Modifying building geometry or rendering
- Changing traffic behavior, routing algorithms, or vehicle spawning
- Altering UI components, control panels, or overlays
- Modifying lighting, shadows, or environmental effects (sky, ground, borders)
- Changing infrastructure construction placement logic
- Redesigning the existing architecture beyond the road rendering pipeline
- Adding new road types not present in current OSM data
- Implementing dynamic road deformation or animated surfaces
