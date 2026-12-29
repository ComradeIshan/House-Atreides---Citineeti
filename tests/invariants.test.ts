import { describe, expect, it } from "vitest";
import {
  buildDeterministicFallbackMemo,
  compileZeroHallucinationMemo,
} from "../src/lib/ai/validate";
import {
  computeWardBenefitGini,
  evaluateGuardrails,
  screenBridgeAlignment,
} from "../src/lib/engine/guardrails";
import { getTemporalPainPoints } from "../src/lib/engine/painPoints";
import {
  PRESET_POLICIES,
  runRobustnessGrid,
  runSimulation,
} from "../src/lib/engine/simulate";
import { rankInterventions } from "../src/lib/engine/triageRanker";
import { assignTrafficNetwork } from "../src/lib/network/assign";
import { retrievePolicyChunks } from "../src/lib/rag/ragRetriever";

describe("CitiNeeti Deterministic Math, Network, Geometry & AI Invariants", () => {
  it("1. Guarantees zero NaN/Infinity and domain bounds under catastrophic stress inputs", () => {
    const extremePolicy = {
      bridgeSite: "siteB" as const,
      bridgeW3W2: true,
      widenW2Exit: false,
      youthCounselingCr: 0,
      opexRatio: 0,
      floodDrainCr: 0,
      extraCapexCr: 200,
      taxComplianceBoost: 0,
      popGrowth: 0.05,
      capGrantShare: 0,
    };
    const extremeShocks = {
      3: { floodW5: 1.0, factoryW2: 0.3, migrationW6: 0.25 },
      6: { floodW5: 1.0, factoryW2: 0.3, migrationW6: 0.25 },
    };

    const hist = runSimulation(extremePolicy, extremeShocks, 10);
    expect(hist).toHaveLength(11);
    for (const s of hist) {
      for (const val of Object.values(s)) {
        expect(Number.isFinite(val)).toBe(true);
      }
      expect(s.pop).toBeGreaterThan(0);
      expect(s.GDP).toBeGreaterThan(0);
      expect(s.H_infra).toBeGreaterThanOrEqual(15);
      expect(s.H_infra).toBeLessThanOrEqual(95);
      expect(s.CSI).toBeGreaterThanOrEqual(10);
      expect(s.CSI).toBeLessThanOrEqual(95);
      expect(s.U_youth).toBeGreaterThanOrEqual(0.05);
      expect(s.U_youth).toBeLessThanOrEqual(0.35);
      expect(s.D_fisc).toBeGreaterThanOrEqual(0.01);
      expect(s.D_fisc).toBeLessThanOrEqual(0.55);
    }
  });

  it("2. Reproduces the Year 5 Maintenance Debt Cliff and Optimal trajectory dominance", () => {
    const sq = runSimulation(PRESET_POLICIES.statusQuo);
    const capex = runSimulation(PRESET_POLICIES.capexOnly);
    const opt = runSimulation(PRESET_POLICIES.optimal);

    // Status-Quo Y10
    expect(sq[10].GDP).toBeCloseTo(8476.1, 0);
    expect(sq[10].CSI).toBeCloseTo(13.2, 0);

    // CapEx-Only Year 2 mirage -> Year 10 Debt Cliff
    expect(capex[2].g * 100).toBeCloseTo(6.56, 1);
    expect(capex[10].debt).toBeCloseTo(418.9, 0);
    expect(capex[10].H_infra).toBe(15);
    expect(capex[10].backlog).toBeGreaterThan(250);

    // CitiNeeti Optimal Y10 dominance
    expect(opt[10].GDP).toBeCloseTo(13141.1, 0);
    expect(opt[10].debt).toBe(20);
    expect(opt[10].U_youth * 100).toBeCloseTo(11.97, 1);
    expect(opt[10].CSI).toBeCloseTo(79.2, 0);
    expect(opt[10].backlog).toBe(0);
    expect(capex[10].debt - opt[10].debt).toBeCloseTo(398.9, 0);
  });

  it("3. Reproduces calibrated BPR spillover (142% V/C) and W2 Junction Widening restoration (99% V/C)", () => {
    const base = assignTrafficNetwork({
      bridgeSite: "none",
      bridgeOperational: false,
      widenW2Exit: false,
      assetHealth: 72,
    });
    const bridgeOnly = assignTrafficNetwork({
      bridgeSite: "siteA",
      bridgeOperational: true,
      widenW2Exit: false,
      assetHealth: 72,
    });
    const widened = assignTrafficNetwork({
      bridgeSite: "siteA",
      bridgeOperational: true,
      widenW2Exit: true,
      assetHealth: 72,
    });

    expect(base.w3ToW2Min).toBeCloseTo(52.62, 1);
    expect(base.w2ToW1NominalVc).toBeCloseTo(1.08, 2);

    expect(bridgeOnly.w3ToW2Min).toBeCloseTo(8.5, 1);
    expect(bridgeOnly.w2ToW1NominalVc).toBeCloseTo(1.42, 2);

    expect(widened.w3ToW2Min).toBeCloseTo(8.5, 1);
    expect(widened.w2ToW1NominalVc).toBeCloseTo(0.99, 2);
    expect(widened.w2ToW1Min).toBeCloseTo(21.21, 1);
  });

  it("4. Enforces IRC:86-2018 curve radii and Railways/Metro ROW polygon clashes for Site A vs Site B", () => {
    const siteA = screenBridgeAlignment("siteA");
    const siteB = screenBridgeAlignment("siteB");

    expect(siteA.ircCompliant).toBe(true);
    expect(siteA.curveRadiusM).toBeGreaterThanOrEqual(70);
    expect(siteA.clashedAgencies).toHaveLength(0);
    expect(siteA.preGadStatus).toBe("READY_FOR_GAD");

    expect(siteB.ircCompliant).toBe(false);
    expect(siteB.curveRadiusM).toBeLessThan(30);
    expect(siteB.bendAngleDeg).toBeCloseTo(118.9, 0);
    expect(siteB.clashedAgencies).toContain("Indian Railways ROW");
    expect(siteB.clashedAgencies).toContain("Metro Pillar Safety Buffer");
    expect(siteB.preGadStatus).toBe("BLOCKED_CLASH");
  });

  it("5. Verifies Mode 3 Flood Resilience (-87% peak GDP drawdown) and 18-Run Robustness Win Rate", () => {
    const sqBase = runSimulation(PRESET_POLICIES.statusQuo);
    const sqFlood = runSimulation(PRESET_POLICIES.statusQuo, {
      3: {
        floodW5: 0.85,
      },
    });
    const optBase = runSimulation(PRESET_POLICIES.optimal);
    const optFlood = runSimulation(PRESET_POLICIES.optimal, {
      3: {
        floodW5: 0.85,
      },
    });

    const maxDrawdown = (b: typeof sqBase, s: typeof sqFlood) =>
      Math.max(
        ...b
          .slice(1)
          .map((st, idx) => ((st.GDP - s[idx + 1].GDP) / st.GDP) * 100),
      );

    expect(maxDrawdown(sqBase, sqFlood)).toBeCloseTo(10.0, 1);
    expect(maxDrawdown(optBase, optFlood)).toBeCloseTo(1.3, 1);

    expect(runRobustnessGrid(PRESET_POLICIES.statusQuo).wins).toBe(0);

    expect(runRobustnessGrid(PRESET_POLICIES.capexOnly).wins).toBe(0);

    expect(runRobustnessGrid(PRESET_POLICIES.optimal).wins).toBe(18);
  });

  it("6. Confirms Mode 1 Priority Triage order, 5-Rule Optimal PASS, Temporal Pain-Point shift & RAG tier filtering", () => {
    const ranked = rankInterventions();
    expect(ranked[0].id).toBe("opex_floor");
    expect(ranked[1].id).toBe("gis_tax");

    expect(computeWardBenefitGini(PRESET_POLICIES.optimal)).toBeLessThanOrEqual(
      0.34,
    );
    const optAudit = evaluateGuardrails(
      runSimulation(PRESET_POLICIES.optimal),
      PRESET_POLICIES.optimal,
    );
    expect(optAudit.overallPass).toBe(true);

    // Pain-point temporal shift: Optimal resolves flood/detour so
    //W6 Peri-Urban Strain rises to #1 by Year 10
    const optHist = runSimulation(PRESET_POLICIES.optimal);
    expect(
      getTemporalPainPoints(optHist, PRESET_POLICIES.optimal, 10)[0].id,
    ).toBe("W6_PERI_URBAN_STRAIN");
    // RAG population-tier filter excludes 10-40 lakh wastewater
    //grant for 2.4 lakh Malwa-Nagar
    const rag = retrievePolicyChunks({
      cityPopulationLakhs: 2.4,
      triggerTags: ["W5_MONSOON_EXPOSURE"],
    });
    expect(
      rag.eligibleChunks.some((c) => c.id === "fc16-wastewater-special"),
    ).toBe(false);
    expect(
      rag.excludedIneligibleNotes.some((n) =>
        n.includes("fc16-wastewater-special"),
      ),
    ).toBe(true);
  });

  it("7. Enforces Zero-Hallucination {{factId}} Compiler by rejecting raw digits and verifying fallback compilation", () => {
    const facts = {
      "city.popLakhs": "2.4 lakh",
      "scenario.y10GdpCr": "₹13,141.1 Cr",
      "scenario.y10DebtCr": "₹20.0 Cr",
      "scenario.y10Csi": "79.2/100",
      "scenario.y10Hinfra": "85.6/100",
      "scenario.y10BacklogCr": "₹0.0 Cr",
      "scenario.y10YouthUr": "11.97%",
      "scenario.y10Kskill": "0.587",
      "scenario.y10Freight": "65.3",
      "scenario.y10RevenueCr": "₹260.6 Cr/yr",
      "scenario.peakDeficitPct": "12.1%",
      "delta.gdpVsStatusQuoCr": "+₹4,665.0 Cr",
      "network.w3ToW2Min": "8.50 min",
      "network.w2ExitVc": "99% V/C",
      "guardrail.opexObserved": "12.5%",
      "guardrail.preGadStatus": "READY_FOR_GAD",
      "rag.eligibleSchemes": "MoHUA UCF, AMRUT 2.0",
      "rag.excludedSummary": "10–40 lakh metro-only wastewater grants excluded",
    };
    const hallucinated = {
      verdict: "APPROVE_OPTIMAL",
      executiveSummary:
        "GDP rises to 15000 Cr while debt drops to {{scenario.y10DebtCr}}.",
      secondOrderBlindSpots: ["No spillover observed across W2 exit arterial."],
      companionReforms: [
        "Maintain preventive upkeep under IRC:130-2020 across assets.",
      ],
      schemeEligibilityNotes: [
        "Eligible for municipal bond incentives under AMRUT 2.0.",
      ],
      citizenArchetypeReactions: {
        w3MandiTrader: "Bridge corridor cuts travel friction.",
        w4Graduate: "Apprenticeship placements improved outcomes.",
        w5DailyWageWorker: "Drainage protected riverside dwellings.",
      },
    };

    const rejected = compileZeroHallucinationMemo(
      hallucinated,
      facts,
      "APPROVE_OPTIMAL",
    );
    expect(rejected.valid).toBe(false);
    expect(rejected.errors.some((e) => e.includes("forbidden raw digit"))).toBe(
      true,
    );

    const fallback = buildDeterministicFallbackMemo(facts, "APPROVE_OPTIMAL");
    expect(fallback.executiveSummary).toContain("₹13,141.1 Cr");
    expect(fallback.executiveSummary).not.toContain("{{");
  });
});
