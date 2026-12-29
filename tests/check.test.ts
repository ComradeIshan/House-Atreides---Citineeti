import { it, expect } from "vitest";
import {
  runSimulation,
  PRESET_POLICIES as P,
} from "../src/lib/engine/simulate";
import {
  peakCashDeficit,
  evaluateGuardrails,
  irc86MinRadiusMeters,
} from "../src/lib/engine/guardrails";
import { buildCityRenderSnapshot } from "../src/lib/render/snapshotAdapter";
import { getTemporalPainPoints } from "../src/lib/engine/painPoints";
it("separates borrowing from interest-loaded stress, with unchanged ceiling", () => {
  const h = runSimulation(P.optimal);
  expect(peakCashDeficit(h)).toBeCloseTo(0.12556, 5);
  expect(h[1].D_fisc).toBeCloseTo(0.16145, 5);
  expect(
    evaluateGuardrails(runSimulation(P.capexOnly), P.capexOnly).rules[2].status,
  ).toBe("FAIL");
  expect(irc86MinRadiusMeters(40, 7)).toBe(60);
  expect(irc86MinRadiusMeters(40, 4)).toBe(70);
});
it("exposes active flood, construction phases and blocked corridors", () => {
  const p = P.optimal,
    h = runSimulation(p);
  expect(buildCityRenderSnapshot(h[1], p, "traffic").bridges.siteA).toBe(
    "under_construction",
  );
  expect(buildCityRenderSnapshot(h[3], p, "traffic").bridges.siteA).toBe(
    "active",
  );
  expect(
    buildCityRenderSnapshot(h[3], p, "flood", { floodW5: 0.85 }).wards[4]
      .floodWaterHeightM,
  ).toBeGreaterThan(0.25);
  expect(
    buildCityRenderSnapshot(
      h[4],
      { ...p, bridgeSite: "siteB" },
      "traffic",
    ).agencyClashPolygons.filter((z) => z.activeClash),
  ).toHaveLength(2);
});
it("times kernel and derived state", () => {
  const update = (i: number) => {
    const p = { ...P.optimal, extraCapexCr: i % 65 },
      h = runSimulation(p);
    evaluateGuardrails(h, p);
    getTemporalPainPoints(h, p, i % 11);
    buildCityRenderSnapshot(h[i % 11], p, "traffic");
  };
  for (let i = 0; i < 100; i++) update(i);
  const start = performance.now();
  for (let i = 0; i < 1000; i++) update(i);
  console.log("mean ms/update", (performance.now() - start) / 1000);
});
