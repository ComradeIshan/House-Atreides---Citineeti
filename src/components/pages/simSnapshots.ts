import { PRESET_POLICIES, runSimulation } from "@/lib/engine/simulate";
import { evaluateGuardrails } from "@/lib/engine/guardrails";
import { getTemporalPainPoints } from "@/lib/engine/painPoints";
import { buildCityRenderSnapshot } from "@/lib/render/snapshotAdapter";
import type {
  ChoroplethLens,
  PolicyVector,
  ShockEvent,
} from "@/lib/engine/types";

export const SIM_PRESETS = PRESET_POLICIES;

export function buildRealSceneBundle(
  policy: PolicyVector,
  year: number,
  lens: ChoroplethLens,
  shock: ShockEvent = {},
) {
  const shocks: Record<number, ShockEvent> =
    Object.keys(shock).length > 0 ? { [year]: shock, 3: shock } : {};
  const history = runSimulation(policy, shocks, 10);
  const clampedYear = Math.max(0, Math.min(10, Math.round(year)));
  const state = history[clampedYear];
  const audit = evaluateGuardrails(history, policy);
  const pain = getTemporalPainPoints(history, policy, clampedYear, 3);
  const snap = buildCityRenderSnapshot(state, policy, lens, shock);
  return { history, state, audit, pain, snap };
}

export const formatCr = (x: number) =>
  `₹${x.toLocaleString("en-IN", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} Cr`;
