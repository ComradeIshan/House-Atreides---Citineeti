import { getMapProfile, type MapId } from "../../data/maps";
import type {
  CityState,
  PolicyVector,
  RobustnessSummary,
  ShockEvent,
} from "./types";

export const clamp = (x: number, lo: number, hi: number): number =>
  Math.max(lo, Math.min(hi, x));

export const safeLogistic = (x: number, k = 1.0): number =>
  1 / (1 + Math.exp(-clamp(k * x, -30, 30)));

/** Kahneman & Tversky (1992) Cumulative Prospect Theory Value
Function */
export const ktValue = (delta: number, alpha = 0.88, lambda = 2.25): number =>
  delta >= 0 ? Math.pow(delta, alpha) : -lambda * Math.pow(-delta, alpha);

export const PRESET_POLICIES: Record<
  "statusQuo" | "capexOnly" | "optimal",
  PolicyVector
> = {
  statusQuo: {
    bridgeSite: "none",
    bridgeW3W2: false,
    widenW2Exit: false,
    youthCounselingCr: 0,
    opexRatio: 0.085,
    floodDrainCr: 0,
    extraCapexCr: 28,
    taxComplianceBoost: 0,
    popGrowth: 0.018,
    capGrantShare: 0,
  },
  capexOnly: {
    bridgeSite: "siteA",
    bridgeW3W2: true,
    widenW2Exit: false,
    youthCounselingCr: 0,
    opexRatio: 0.062,
    floodDrainCr: 0,
    extraCapexCr: 58,
    taxComplianceBoost: 0,
    popGrowth: 0.018,
    capGrantShare: 0,
  },
  optimal: {
    bridgeSite: "siteA",
    bridgeW3W2: true,
    widenW2Exit: true,
    youthCounselingCr: 12,
    opexRatio: 0.125,
    floodDrainCr: 14,
    extraCapexCr: 18,
    taxComplianceBoost: 0.12,
    popGrowth: 0.018,
    capGrantShare: 0.5,
  },
};

export function getPresetPolicies(mapId: MapId = "city") {
  return getMapProfile(mapId).presets;
}

export function runSimulation(
  policy: PolicyVector,
  shocks: Record<number, ShockEvent> = {},
  years = 10,
  mapId: MapId = "city",
): CityState[] {
  const profile = getMapProfile(mapId);
  const eco = profile.economy;
  const gGuide = profile.guidelines;
  const history: CityState[] = [{ ...profile.baseline }];
  const costMult = Math.max(0.5, (policy.costInflationMult ?? 1.0) * eco.costFactor);
  const hasBridge = policy.bridgeW3W2 || policy.bridgeSite !== "none";
  const isSiteB = policy.bridgeSite === "siteB";

  for (let t = 1; t <= years; t++) {
    const prev = history[t - 1];
    const shock = shocks[t] ?? {};
    const fRaw = clamp(shock.floodW5 ?? 0, 0, 1);
    const jShock = clamp(shock.factoryW2 ?? 0, 0, 0.3);
    const mShock = clamp(shock.migrationW6 ?? 0, 0, 0.25);

    const bridgeOpenYear = isSiteB ? 4 : 3;
    const bridgeActive = hasBridge && t >= bridgeOpenYear;
    const widenActive = policy.widenW2Exit && t >= 2;
    const drainActive = policy.floodDrainCr > 0 && t >= 2;
    const effFlood = fRaw * (drainActive ? eco.drainMitigation : 1.0) * eco.floodDamageMult;

    const realBridgeSpend = hasBridge && (t === 1 || t === 2) ? eco.bridgeCostPerYr : 0.0;
    const siteBRedesignSurcharge = isSiteB && t === 3 ? eco.siteBRsurcharge : 0.0;
    const realWidenSpend = policy.widenW2Exit && t === 1 ? eco.widenCost : 0.0;
    const realDrainSpend = t === 1 || t === 2 ? Math.max(0, policy.floodDrainCr) : 0.0;
    const realExtraCapex = Math.max(0, policy.extraCapexCr);

    const realCapEx = realBridgeSpend + realWidenSpend + realDrainSpend + realExtraCapex;
    const CapEx = realCapEx * costMult + siteBRedesignSurcharge;
    const capGrant =
      clamp(policy.capGrantShare, 0, 0.75) *
      (realBridgeSpend + realWidenSpend + realDrainSpend) *
      costMult;

    const assetBase = prev.assetBase + 0.85 * realCapEx;
    const reqOpex = gGuide.omFloorRatio * assetBase;
    const OpEx = Math.max(0, policy.opexRatio) * assetBase;
    const shortfallRatio = Math.max(0, (reqOpex - OpEx) / Math.max(reqOpex, 1));
    const backlog = Math.max(0, 0.9 * prev.backlog + Math.max(0, reqOpex - OpEx));

    const emergencyRepair = prev.H_infra < 50 ? 0.3 * (50 - prev.H_infra) : 0;
    const cliffPenalty = 20 * Math.pow(shortfallRatio, 1.65) + 0.025 * backlog;
    const maintRecovery =
      OpEx > 0.85 * reqOpex
        ? 5.2 * (1 - Math.exp(-Math.max(0, OpEx - 0.85 * reqOpex) / 14))
        : 0;

    const H_infra = clamp(
      prev.H_infra -
        2.0 -
        cliffPenalty +
        maintRecovery -
        12 * effFlood +
        (realCapEx > 45 && prev.H_infra < 80 ? 0.8 : 0),
      15,
      95,
    );

    const siteBFlowPen = isSiteB && bridgeActive ? 1.18 : 1.0;
    const w2ExitPen = bridgeActive && !widenActive ? 1.18 : widenActive ? 0.91 : 1.0;
    const healthDrag = 1 + 0.65 * Math.pow(Math.max(0, eco.baseAssetHealth - H_infra) / eco.baseAssetHealth, 1.5);
    const popDrag = 1 + 0.45 * Math.max(0, prev.pop / eco.popScaleRef - 1);

    const T_comm = clamp(
      (bridgeActive ? eco.baseCommuteMin * 0.75 * siteBFlowPen : eco.baseCommuteMin) *
        w2ExitPen *
        healthDrag *
        popDrag +
        5 * effFlood,
      16,
      68,
    );

    const C_freight = bridgeActive
      ? clamp(
          eco.baseFreightIndex * 0.576 * siteBFlowPen * (widenActive ? 0.96 : 1.14) * healthDrag +
            12 * effFlood,
          44,
          210,
        )
      : clamp(eco.baseFreightIndex * healthDrag * popDrag + 16 * effFlood, 64, 210);

    const rho_cap = clamp(
      profile.baseline.rho_cap *
        popDrag *
        (bridgeActive && widenActive ? 0.86 : bridgeActive ? 1.03 : 1.0) *
        (1 + 0.32 * Math.max(0, (70 - H_infra) / 70)),
      0.45,
      1.38,
    );

    const kRef = profile.baseline.K_skill;
    const kGain =
      0.085 *
      (1 - Math.exp(-Math.max(0, policy.youthCounselingCr) / 12)) *
      (1 - prev.K_skill);
    const K_skill = clamp(
      prev.K_skill + kGain - 0.01 * (jShock === 0 ? 1 : 2.2),
      0.25,
      0.92,
    );
    const uTarget = clamp(
      eco.baseYouthUr - 0.21 * (K_skill - kRef) - 0.35 * (prev.g - 0.048) + 0.55 * jShock,
      0.052,
      0.34,
    );
    const U_youth = clamp(prev.U_youth + 0.45 * (uTarget - prev.U_youth), 0.05, 0.35);

    const spoilageLift = (bridgeActive ? (isSiteB ? 0.011 : 0.016) : 0) * (widenActive ? 1.0 : 0.62);
    const g = clamp(
      eco.baseGrowth +
        spoilageLift +
        0.00055 * realCapEx * (H_infra / eco.baseAssetHealth) +
        0.028 * (K_skill - kRef) -
        0.045 * Math.pow(Math.max(0, 68 - H_infra) / 68, 1.45) -
        0.012 * Math.max(0, (T_comm - (eco.baseCommuteMin + 0.6)) / 15) -
        0.11 * jShock -
        0.045 * effFlood,
      -0.08,
      0.11,
    );
    const GDP = prev.GDP * (1 + g);
    const Y_ind = Math.max(
      400,
      prev.Y_ind *
        (1 + clamp(g + 0.01 * (K_skill - kRef) - 0.18 * jShock + (bridgeActive ? 0.012 : 0), -0.22, 0.125)),
    );

    const compliance = clamp(
      0.76 + clamp(policy.taxComplianceBoost, 0, 0.25) - 0.25 * Math.max(0, (50 - prev.CSI) / 50),
      0.48,
      0.96,
    );
    const R_mun =
      eco.baseRevenueOwn * Math.pow(GDP / eco.gdpScaleRef, 1.18) * (compliance / 0.76) +
      eco.baseRevenueGrant * Math.pow(1.035, t) +
      capGrant;
    const estabExp = eco.baseEstabExp * Math.pow(1.035, t);
    const totalOutflow =
      estabExp +
      CapEx +
      OpEx +
      Math.max(0, policy.youthCounselingCr) +
      emergencyRepair +
      0.075 * prev.debt;
    const fiscalGap = totalOutflow - R_mun;
    const debt = Math.max(
      eco.baseDebtMin,
      prev.debt + Math.max(0, fiscalGap) - Math.max(0, -0.35 * fiscalGap),
    );
    const D_fisc = clamp(
      (Math.max(0, fiscalGap) + 0.075 * debt) / Math.max(R_mun, 1),
      0.01,
      0.55,
    );

    const baseCsi = profile.baseline.CSI;
    const baseDfisc = profile.baseline.D_fisc;
    const utility =
      18 * ktValue(-(T_comm - eco.baseCommuteMin) / eco.baseCommuteMin) +
      24 * ktValue(-(U_youth - eco.baseYouthUr) / eco.baseYouthUr) +
      20 * ktValue((H_infra - eco.baseAssetHealth) / eco.baseAssetHealth) +
      12 * ktValue(-(D_fisc - baseDfisc) / 0.15) +
      28 * ktValue(-0.95 * effFlood);

    const CSI = clamp(prev.CSI + 0.48 * (clamp(baseCsi + utility, 12, 95) - prev.CSI), 10, 95);
    const M_risk = clamp(
      0.16 +
        0.75 * U_youth +
        0.3 * Math.max(0, (60 - CSI) / 60) +
        0.25 * safeLogistic((48 - CSI) / 6) -
        0.08 * (K_skill - kRef),
      0.05,
      0.95,
    );
    const pop = Math.max(
      50000,
      prev.pop *
        (1 +
          clamp(policy.popGrowth, -0.02, 0.06) +
          0.006 * ((CSI - 55) / 25) -
          0.01 * Math.max(0, M_risk - 0.45) +
          mShock),
    );
    history.push({
      year: t,
      pop,
      GDP,
      g,
      Y_ind,
      U_youth,
      K_skill,
      T_comm,
      C_freight,
      rho_cap,
      H_infra,
      R_mun,
      CapEx,
      OpEx,
      D_fisc,
      CSI,
      M_risk,
      assetBase,
      debt,
      backlog,
    });
  }

  return history;
}

/** 18-Run Robustness Stress Grid: 3 Cost Inflation x 3 Pop Growth x 2 Flood/Shock */
export function runRobustnessGrid(
  policy: PolicyVector,
  mapId: MapId = "city",
): RobustnessSummary {
  const costMultipliers = [1.0, 1.2, 1.4];
  const popGrowthShifts = [-0.01, 0.0, 0.01];
  const floodStates = [0.0, 0.85];
  const maxDebtCap = getMapProfile(mapId).discretionaryBudgetCapCr;

  let wins = 0;
  let minGdp = Infinity;
  let maxGdp = -Infinity;
  let minDebt = Infinity;
  let maxDebt = -Infinity;
  let minCsi = Infinity;
  let maxPeakDeficit = 0;

  for (const mult of costMultipliers) {
    for (const dp of popGrowthShifts) {
      for (const fl of floodStates) {
        const shocks: Record<number, ShockEvent> = fl > 0 ? { 3: { floodW5: fl } } : {};
        const hist = runSimulation(
          {
            ...policy,
            popGrowth: policy.popGrowth + dp,
            costInflationMult: mult,
          },
          shocks,
          10,
          mapId,
        );
        const y10 = hist[10];
        const peakDef = Math.max(...hist.map((s) => s.D_fisc));

        minGdp = Math.min(minGdp, y10.GDP);
        maxGdp = Math.max(maxGdp, y10.GDP);
        minDebt = Math.min(minDebt, y10.debt);
        maxDebt = Math.max(maxDebt, y10.debt);
        minCsi = Math.min(minCsi, y10.CSI);
        maxPeakDeficit = Math.max(maxPeakDeficit, peakDef);

        if (y10.CSI >= 65 && y10.H_infra >= 70 && y10.debt <= maxDebtCap) {
          wins += 1;
        }
      }
    }
  }

  const totalRuns = costMultipliers.length * popGrowthShifts.length * floodStates.length;
  return {
    totalRuns,
    wins,
    winRatePct: Number(((wins / totalRuns) * 100).toFixed(1)),
    minYear10GdpCr: Number(minGdp.toFixed(1)),
    maxYear10GdpCr: Number(maxGdp.toFixed(1)),
    minYear10DebtCr: Number(minDebt.toFixed(1)),
    maxYear10DebtCr: Number(maxDebt.toFixed(1)),
    minYear10Csi: Number(minCsi.toFixed(1)),
    maxPeakDeficitPct: Number((maxPeakDeficit * 100).toFixed(1)),
  };
}
