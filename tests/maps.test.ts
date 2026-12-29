import { describe, expect, it } from "vitest";
import { MAP_PROFILES, type MapId } from "../src/data/maps";
import { runSimulation } from "../src/lib/engine/simulate";
import {
  evaluateGuardrails,
  screenBridgeAlignment,
} from "../src/lib/engine/guardrails";
import { getTemporalPainPoints } from "../src/lib/engine/painPoints";
import { buildCityRenderSnapshot } from "../src/lib/render/snapshotAdapter";

const IDS: MapId[] = ["city", "coastal", "beach", "mountain"];

describe("Multi-map profiles, scattered wards, parameters, and guidelines", () => {
  it("gives every map distinct identity, economy, budget cap, and O&M guidelines", () => {
    const names = new Set(IDS.map((id) => MAP_PROFILES[id].name));
    const caps = new Set(IDS.map((id) => MAP_PROFILES[id].guidelines.budgetCapCr));
    const pops = new Set(IDS.map((id) => MAP_PROFILES[id].baseline.pop));
    const omFloors = new Set(IDS.map((id) => MAP_PROFILES[id].guidelines.omFloorRatio));

    expect(names.size).toBe(4);
    expect(caps.size).toBe(4);
    expect(pops.size).toBe(4);
    expect(omFloors.size).toBe(4);
  });

  it("simulates all 4 maps cleanly with finite numbers and optimal strategy passing Site A / blocking Site B", () => {
    for (const id of IDS) {
      const profile = MAP_PROFILES[id];
      const opt = runSimulation(profile.presets.optimal, {}, 10, id);
      const sq = runSimulation(profile.presets.statusQuo, {}, 10, id);
      expect(opt).toHaveLength(11);
      for (const s of opt) {
        for (const v of Object.values(s)) expect(Number.isFinite(v)).toBe(true);
      }
      expect(opt[10].GDP).toBeGreaterThan(sq[10].GDP);

      const siteA = screenBridgeAlignment("siteA", id);
      const siteB = screenBridgeAlignment("siteB", id);
      expect(siteA.preGadStatus).toBe("READY_FOR_GAD");
      expect(siteB.preGadStatus).toBe("BLOCKED_CLASH");
      expect(siteB.clashedAgencies.length).toBeGreaterThan(0);

      const optAudit = evaluateGuardrails(opt, profile.presets.optimal, id);
      expect(optAudit.rules[0].thresholdLabel).toContain(
        String(profile.guidelines.budgetCapCr),
      );
      expect(optAudit.rules[1].thresholdLabel).toContain(
        profile.guidelines.omFloorLabel,
      );

      const snap = buildCityRenderSnapshot(opt[5], profile.presets.optimal, "traffic", {}, id);
      expect(snap.wards).toHaveLength(6);
      expect(snap.bridges.siteA).toBe("active");

      const pains = getTemporalPainPoints(sq, profile.presets.statusQuo, 3, 3, id);
      expect(pains).toHaveLength(3);
    }
  });

  it("scatters ward centroids across the expanded map for coastal, beach, and mountain", () => {
    for (const id of ["coastal", "beach", "mountain"] as MapId[]) {
      const xs = MAP_PROFILES[id].wards.map((w) => w.centroid[0]);
      const zs = MAP_PROFILES[id].wards.map((w) => w.centroid[1]);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(600);
      expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(600);
    }
  });
});
