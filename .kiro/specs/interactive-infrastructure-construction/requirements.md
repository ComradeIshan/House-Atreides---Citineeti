# Requirements Document

## Introduction

This document specifies the requirements for an interactive 3D infrastructure construction system for the CitiNeeti Indore digital twin. The system enables urban planners and municipal officials to design, visualize, and validate bridges, flyovers, roads, pipelines, drainage networks, and pedestrian footbridges with realistic 3D geometry and functional traffic simulation integration.

The system builds upon the existing CitiNeeti architecture, preserving the current map visualization, network graph, traffic simulation, and Malwa-Nagar simulator while adding new construction capabilities.

## Glossary

- **Infrastructure**: Physical urban structures including bridges, flyovers, roads, pipelines, drainage systems, and pedestrian footbridges
- **Construction Mode**: An interactive state where the user is actively placing new infrastructure by selecting points on the map
- **Snap Point**: A validated connection point on the existing road network where infrastructure can connect
- **Preview**: Visual feedback showing proposed infrastructure geometry before final confirmation
- **Validation**: Automated checking of infrastructure placement feasibility based on geometric, terrain, and collision constraints
- **Procedural Geometry**: 3D mesh generated algorithmically at runtime using parametric equations and splines
- **Network Graph**: The road connectivity data structure that enables traffic routing and simulation
- **Deck**: The road surface of an elevated bridge or flyover
- **Pier**: A support column that elevates bridge infrastructure above ground level
- **Spline**: A smooth parametric curve defined by control points, used for road alignment
- **Ramp**: An inclined transition connecting ground-level roads to elevated infrastructure

## Requirements

### Requirement 1: Building Density Optimization for Construction

**User Story**: As an urban planner, I need adequate clearance around roads so that infrastructure construction is not unnecessarily constrained by building placement.

#### Acceptance Criteria

1.1 WHERE ward-level demonstration is needed, THEN the system SHALL select one suitable ward and moderately reduce building density

1.2 WHEN buildings are positioned alongside roads, THEN the system SHALL increase setback distance to provide sufficient clearance for infrastructure

1.3 THE system SHALL retain the city's realistic geographical characteristics while reducing construction constraints

### Requirement 2: Infrastructure Suggestion Engine

**User Story**: As a transportation analyst, I need automated suggestions for infrastructure placement so that I can quickly identify where bridges, flyovers, or other improvements would have the most impact.

#### Acceptance Criteria

2.1 THE Build panel SHALL include a **Suggest** button

2.2 WHEN the Suggest button is clicked, THEN the system SHALL identify congestion points, connectivity gaps, and infrastructure bottlenecks

2.3 THE system SHALL recommend suitable locations for bridges, flyovers, pipelines, footbridges, drainage, and road widening

2.4 WHERE suggestions are made, THEN the system SHALL visually highlight suggested locations on the map

2.5 WHERE suggestions are made, THEN the system SHALL display brief explanations of expected benefits

2.6 WHERE real-world traffic data is unavailable, THEN the system SHALL use lightweight, rule-based heuristics

### Requirement 3: Bridge Traffic Integration

**User Story**: As a transportation analyst, I need vehicles to dynamically reroute through newly constructed bridges so that I can evaluate traffic flow improvements.

#### Acceptance Criteria

3.1 WHEN a bridge is confirmed, THEN the system SHALL integrate it into the existing traffic routing network

3.2 WHEN vehicles approach the bridge, THEN they SHALL dynamically reroute to include the bridge in their path calculations

3.3 WHEN vehicles travel on bridges, THEN they SHALL enter, move across, and exit smoothly following the 3D geometry

3.4 THE system SHALL prevent vehicles from floating, clipping through, or traveling underneath bridges incorrectly

3.5 WHEN new infrastructure is added, THEN baseline and proposal traffic scenarios SHALL remain independently calculated

### Requirement 4: Right Panel UI Redesign

**User Story**: As a government official, I need the right panel to display information clearly and attractively so that I can quickly understand traffic metrics without being overwhelmed by data density.

#### Acceptance Criteria

4.1 THE right panel SHALL use metric cards with clear visual hierarchy

4.2 THE right panel SHALL use proper spacing between sections

4.3 WHERE data is complex, THEN the panel SHALL use collapsible sections to reduce initial visual density

4.4 THE panel SHALL use meaningful colors to distinguish metric categories

4.5 THE panel SHALL NOT remove essential traffic data or simulation metrics

4.6 THE panel SHALL maintain readability at standard screen resolutions

### Requirement 5: 3D Bridge Construction

**User Story**: As an urban planner, I need to design bridges with realistic 3D geometry so that I can visualize how the bridge will integrate with the existing city landscape.

#### Acceptance Criteria

5.1 WHEN the user confirms bridge construction, THEN the system SHALL generate a 3D bridge with deck, ramps, piers, guardrails, and lane markings

5.2 WHEN bridge geometry is generated, THEN the system SHALL create smooth curved alignment based on road directions at endpoints

5.3 WHEN bridge piers are placed, THEN piers SHALL NOT obstruct existing ground-level roads

5.4 WHERE the bridge configuration includes guardrails, THEN guardrails SHALL appear along both deck edges

5.5 WHEN the bridge is constructed, THEN road width SHALL match the selected lane configuration

### Requirement 6: Multiple Infrastructure Types

**User Story**: As an infrastructure planner, I need to construct different types of urban infrastructure so that I can plan comprehensive improvements to the city's transportation and utility networks.

#### Acceptance Criteria

4.1 THE system SHALL support construction of bridges for elevated road connectivity

4.2 THE system SHALL support construction of flyovers for grade-separated traffic improvement at intersections

4.3 THE system SHALL support construction of new roads to extend the network or create new connections

4.4 THE system SHALL support construction of underground pipelines for water or sewage networks

4.5 THE system SHALL support construction of drainage networks for stormwater management

### Requirement 6: Multiple Infrastructure Types

**User Story**: As an infrastructure planner, I need to construct different types of urban infrastructure so that I can plan comprehensive improvements.

#### Acceptance Criteria

6.1 THE system SHALL support bridges, flyovers, roads, pipelines, drainage networks, pedestrian footbridges, and road widening

6.2 WHEN constructing each type, THEN type-specific configuration parameters SHALL be available

6.3 WHERE underground infrastructure is constructed, THEN an underground view toggle SHALL be provided

### Requirement 7: Performance Optimization

**User Story**: As an end user, I need the system to operate smoothly on standard hardware so that construction interactions remain responsive.

#### Acceptance Criteria

7.1 THE system SHALL generate lightweight procedural 3D meshes without loading external model files

7.2 WHERE geometries are repeated, THEN the system SHALL use instancing and shared materials

7.3 THE system SHALL avoid unnecessary per-frame computations and React re-renders

7.4 WHEN infrastructure is removed, THEN the system SHALL dispose of unused meshes and materials

7.5 THE system SHALL preserve smooth camera movement and responsive interaction

7.6 THE application SHALL remain practical on systems with 8–16 GB of RAM
