# Construction in Indore

Open **Indore → Build**. Select **Draw Bridge**, then select two different connected road vertices. Click within 100 m of each vertex. **Suggest a water crossing** searches the current extract and frames a candidate if one passes validation. The search is bounded and can be cancelled.

Green means the geometry passed the planning checks. Red indicates a conflict. Use **Move end point**, adjust the settings or cancel. A single lane runs from A to B. Wider links carry traffic both ways. Enter an optional rupee rate per metre for a length-based estimate. Confirm to add the work for this session. **Remove** deletes an individual work. Reloading clears the study.

**Streets** shows confirmed works with live traffic. **Baseline** hides them and restores the original graph. **Proposal** adds the traffic assignment overlay. Changing the active network restarts the live vehicle population with current controls. The comparison uses the same demand and terminals in both cases. Traffic is illustrative.

- Flyovers use the bridge profile and crossing clearance checks.
- Roads connect at the selected endpoints. A visual crossing creates no intermediate junction.
- Widening follows the shortest existing directed corridor by distance. Choose a larger total lane count than every segment currently has.
- Footbridges have stairs and carry no motor traffic. Pipeline and drainage previews use an underground view through the ground. Toggle this view after confirmation. These tools do not forecast pedestrian demand or hydraulic flow.

## Scope and files

The scene has a flat ground plane with mapped road levels. It supplies no surveyed terrain, utility depths or geotechnical data. Checks use sampled geometry, footprints, road widths and water features. They do not certify construction feasibility.

Added under `src/lib/indore/`

- `constructionTypes.ts` defines configuration, validation and proposal data.
- `constructionManager.ts` owns placement, suggestions, preview promotion, shared materials and removal.
- `validation.ts` computes Hermite alignment, grade, corridor selection, collision checks and support sites.
- `geometryGenerator.ts` sweeps decks, rails and markings and instances supports and stairs.
- `trafficIntegration.ts` builds proposal links and samples their surface for live vehicles.

Modified under `src/lib/indore/`

- `network.ts` exposes component calculation and optional edge geometry.
- `traffic.ts` exports the existing shortest-path helper for widening.
- `sim.ts` tracks distance, lane position and pitch on new links.
- `scene.ts` applies pitch to vehicle parts.
- `map.ts` manages the construction group, detail visibility, fallback and active network.

Added `src/app/indore/InfrastructureConstructionPanel.tsx` for controls and `tests/construction.test.ts` for placement, geometry, rendering, routing and cleanup tests. Updated `src/app/indore/Workspace.tsx` and `indore.module.css` for the Build tab and comparison. Updated `.kiro/specs/interactive-infrastructure-construction/tasks.md` for verified work. This guide is `docs/indore-construction.md`.
