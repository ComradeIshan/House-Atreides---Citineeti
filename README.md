# CitiNeeti

Malwa-Nagar is a synthetic city calibrated to Indore and national benchmarks. This is an illustrative policy scenario. It has no connection to live government records and provides no engineering clearance or funding guarantee.

## Run and verify

Use Node.js 22.13+ or 24 LTS and npm. From the directory containing package.json, run

```sh
npm ci
npx tsc --noEmit
npx vitest run
npm run build
npm start
```

Open http://localhost:3000 or go directly to /world. For development use npm run dev. The application needs no account, database, secret, remote font or map service. For an audit the browser calls the local Next.js server. Static file hosting alone cannot handle this route.

With the production server running, use a second terminal to run the API checks.

```sh
node scripts/smoke.mjs http://localhost:3000
```

For Vercel, use the folder containing package.json as the project root, the Next.js preset and the default output directory. Use npm ci and npm run build. Leave environment variables blank for deterministic operation. If sharing publicly, check that deployment protection is disabled on the intended production domain. The application has no authentication middleware. Repeat the smoke command with the deployed origin. A serverless instance can evict the in-memory cache between requests.

## Walkthrough

- Open the English or Hindi overview. Enter the world and take the four-part guided tour, or skip to Year 5. The technical cockpit uses English.
- Compare status quo, CapEx only and optimal. Expand the baseline social ROI list and individual guardrails. Choose Site B to expose the railway and metro conflicts. Choose A and switch off exit widening to reproduce freight spillover.
- Drag the timeline, play the decade and change risk lenses. The dashed reference in each chart follows the unchanged status quo. Use camera shortcuts, mouse orbit and wheel zoom. Reset restores the overview. A simplified Canvas2D plan replaces WebGL when unavailable.
- Crisis opens Year 3. Combine a flood of severity 0.85, a 30% industrial job loss and a 25% population influx. The shock lasts one year and consequences propagate through the remaining horizon.
- Select a citizen priority to diagnose it. Audit the current plan, apply the recommended bundle or test alternative annual road spending. Free text supplies context to an optional model. Only structured policy and shock controls feed the equations.
- Scroll to the ledger for fixed benchmark comparisons and a live scenario row. Calculator amounts are illustrative, independent possibilities. Adjust strategic grants in the cockpit to change the model. The 18-run robustness grid tests its own scenarios.

## Model and interpretation

The blueprint supplies the six wards, 16 directed baseline edges, bridge and agency geometry, equations, policy excerpts and seven invariant cases. The engine, network and retrieval modules have no UI dependencies. CityProvider derives state locally and sends only CityRenderSnapshot to the viewport, plus presentation settings. The stylized streets and buildings are original procedural geometry. Use the supplied metric centerlines and polygons in the guardrail module for alignment checks. The view is schematic.

Three reconciliations are important for reproducibility.

1. The blueprint's total outflow includes interest. Its D_fisc series also adds a debt-service stress premium. An unmodified G3 using peak D_fisc gives 16.14% for optimal, contradicting Section 7's five-pass requirement. This implementation retains D_fisc in simulation, sentiment and robustness. G3 and the audit use peak positive net borrowing divided by revenue, with the supplied initial ratio in Year 0. The optimal cash peak is 12.56% against the unchanged 15% limit. This interpretation differs from the printed G3 formula. Both values have explicit regression checks.
2. The PDF prints nine entries. The requested eight policy chunks are searchable. The portal interoperability note is stored separately in src/data/portal.json. A 2.4 lakh city cannot qualify for the 10–40 lakh wastewater grant.
3. PDF line wraps were repaired, the snapshot's density property maps to popDensityNorm, and the compiler accepts the requested 16th FC identifier. The seven printed test cases retain their numerical assertions. For Site B the economic kernel models hypothetical delayed redesign, while the original proposed geometry remains blocked in the viewport.

## CodeSolstice Round 2 disclosures

- Open source. Next.js, React, Tailwind CSS, Recharts, Three.js including OrbitControls, Zod, Vitest and Prettier use MIT licenses. TypeScript uses Apache-2.0. Lucide uses ISC with inherited MIT portions. Inter and Noto Sans Devanagari are bundled through Fontsource under OFL-1.1. See package-lock.json and dependency license files for versions and notices. The project uses Three.js directly. No external city builder code, copied scene assets or commercial basemap tiles are included. The user supplied the architecture, PRD and visual references, including Courier City, Mapbox and Cityweft.
- Runtime AI. Only src/app/api/audit/route.ts can invoke a model. It recomputes facts and verdict, retrieves population-filtered context, and caches by SHA-256 in a bounded process-local Map. Optional server-only LLM_API_URL and LLM_API_KEY enable an OpenAI-compatible chat endpoint. LLM_MODEL overrides the default model. When enabled, proposal context and relevant policy notes are sent to that provider. Do not include personal or confidential material. Zod checks the schema and the compiler rejects unknown {{factId}} placeholders, forbidden numerals, listed English number words and verdict mismatches. The deterministic fallback handles missing configuration, invalid drafts, timeouts and upstream errors. These checks constrain quantities and verdicts. They cannot establish the truth of every qualitative statement.
- Development AI. OpenAI Codex assisted with extracting and adapting the supplied TypeScript, implementing the UI, city geometry, server, tests and documentation. Vitest checks calibration, routing, spillover, geometry, flood sensitivity, triage, population filtering, guardrails, token compilation and snapshot behavior. These are software regression checks, not independent municipal or statutory validation.
