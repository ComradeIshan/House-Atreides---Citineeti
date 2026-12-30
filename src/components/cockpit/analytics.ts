import { PRESET_POLICIES, runSimulation } from "@/lib/engine/simulate";
import type { PolicyVector, ShockEvent, CityState } from "@/lib/engine/types";
import type { ThemeId } from "../world/themes/types";

export function scenarios(
  theme: ThemeId,
  policy: PolicyVector,
  shocks: Record<number, ShockEvent>,
) {
  // Themes share the same calibration. Compare policies under identical shocks.
  const activeHistory = runSimulation(policy, shocks);
  const statusQuoHistory = runSimulation(PRESET_POLICIES.statusQuo, shocks);
  const capexOnlyHistory = runSimulation(PRESET_POLICIES.capexOnly, shocks);
  const optimalHistory = runSimulation(PRESET_POLICIES.optimal, shocks);
  // Same peak GDP drawdown test as the engine invariants, holding other shocks fixed.
  const event = shocks[3];
  const intensity = event ? (event.floodW5 ?? 0) : 0.85;
  function loss(plan: PolicyVector) {
    const dry = runSimulation(plan, { ...shocks, 3: { ...event, floodW5: 0 } });
    const wet = runSimulation(plan, {
      ...shocks,
      3: { ...event, floodW5: intensity },
    });
    return Math.max(...dry.map((r, i) => (r.GDP - wet[i].GDP) / r.GDP));
  }
  const baselineLoss = loss(PRESET_POLICIES.statusQuo);
  const floodChange = baselineLoss ? loss(policy) / baselineLoss - 1 : null;
  return {
    theme,
    activeHistory,
    statusQuoHistory,
    capexOnlyHistory,
    optimalHistory,
    floodChange,
  };
}

export function signed(n: number) {
  const value = Number(n.toFixed(1));
  return (value > 0 ? "+" : "") + value.toFixed(1);
}
export function percent(value: number, start: number) {
  return start ? signed((value / start - 1) * 100) + "%" : "—";
}

export function allocation(history: CityState[], p: PolicyVector) {
  const first = history[1];
  const maintenance = Math.max(0, first.OpEx - history[0].OpEx);
  const drainage = p.floodDrainCr;
  const roads = first.CapEx - drainage;
  const rate = Math.min(0.75, Math.max(0, p.capGrantShare));
  const grants = (first.CapEx - p.extraCapexCr) * rate;
  const gross = maintenance + first.CapEx + p.youthCounselingCr;
  // Attribute each funded rupee once. Extra road spending is not grant eligible.
  const amounts = [
    maintenance,
    roads - (roads - p.extraCapexCr) * rate,
    drainage * (1 - rate),
    p.youthCounselingCr,
    grants,
  ];
  // Largest remainders keep the printed tenths at exactly 100%.
  const units = amounts.map((n) => (gross ? (n / gross) * 1000 : 0));
  const tenths = units.map(Math.floor);
  const order = units
    .map((u, i) => ({ i, remainder: u - tenths[i] }))
    .sort((a, b) => b.remainder - a.remainder);
  if (gross)
    for (const { i } of order.slice(
      0,
      1000 - tenths.reduce((a, b) => a + b, 0),
    ))
      tenths[i]++;
  return {
    gross,
    grants,
    parts: amounts.map((amount, i) => ({
      amount,
      share: units[i] / 10,
      label: (tenths[i] / 10).toFixed(1) + "%",
    })),
  };
}
