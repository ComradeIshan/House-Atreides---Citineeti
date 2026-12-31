# Indore bridge study

Open **Indore** from **/world** or visit **/indore**. Select **Draw bridge**, then click two roads. Each click snaps to the nearest vertex within 100 m on the largest mutually reachable road component. Use **Apply assumptions** to recalculate. Switch between Streets, Baseline and Proposal to inspect the alignment.

## Source and gaps

The supplied data/indore/raw/indore.geojson is an overpass-turbo export, timestamp 2026-12-29T14:56:57Z. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. No separate download time or query boundary was supplied. Feature bounds in longitude and latitude span (75.7711865, 22.5683307) to (75.9061225, 23.0960219). Long features extend beyond building coverage.

The 25,037 building features span (75.8357964, 22.7013484) to (75.8733044, 22.7281734). Bhawarkuwa Road is present. Obtain continuous road and footprint data with locality boundaries for Vijay Nagar, Bhawarkua and IT Park before treating this as full corridor coverage. Review defaults, labels and demand locations and rebuild after updating the source.

- Local metric scale is centred on 75.854 E, 22.715 N. Lengths are horizontal. Accuracy declines away from the centre.
- One recorded 20 m height takes priority over its floor count. Six other buildings use 3 m per storey. All others use a 6 m display default. Road widths, layer offsets and waterway widths are schematic. Terrain is flat.
- Original road tags and paths are retained. Connectivity uses shared vertices at matching levels, allowing transitions at coincident ground and elevated way ends. The export lacks original node references and signal points. Verify junctions, turn restrictions and access with a complete network extract.

## Interpreting results

The initial 12,000 trips/h are an assumption split equally over 72 directed pairs between nine road vertices near a fixed 3 by 3 grid. Both cases use those same pairs. Six equal batches follow shortest times using CitiNeeti's BPR delay at full asset health. Mean time uses final flow-weighted costs. This static assignment does not model queues, signal phasing, induced demand or equilibrium.

Recorded speed and lane tags take priority. Missing speeds use 40 km/h on primary and secondary roads and links, 15 on service roads and 25 elsewhere. Missing lanes default to one on one-way roads, four on two-way main roads and two otherwise. Capacity assumes 900 trips/h per lane split across directions with at least one lane per direction. Bridge lanes and per-lane capacity apply separately in each direction.

Overlay colours show the higher directional volume/capacity ratio on loaded segments. Overload counts directional kilometres at or above capacity. Link changes report the largest increase and decrease on existing directed segments. No municipal counts, OD surveys or calibration were supplied. A straight bidirectional link assumes unrestricted access at its endpoints. It conveys no engineering, land acquisition, safety or clearance finding.

## Files

- Modified src/app/world/page.tsx adds the Indore link.
- Added src/app/indore/page.tsx, Workspace.tsx and indore.module.css provide the route, controls, comparison and layout.
- Added src/app/api/indore/route.ts prepares a static payload at build time.
- Added src/lib/indore/geo.ts handles parsing, projection and height attribution. network.ts builds the directed graph and snaps points. scenario.ts defines terminals and the separate bridge graph. traffic.ts assigns trips.
- Added src/lib/indore/model.ts batches roofs, walls and roads. map.ts handles camera controls, labels, overlays, disposal and the 2D fallback.
- Added tests/indore.test.ts covers scale, heights, graph connectivity, scenario routing and Three.js geometry. This note is docs/indore-implementation.md.
