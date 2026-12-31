"use client";
import {
  useMemo,
  useReducer,
  createContext,
  useContext,
  ReactNode,
  useEffect,
} from "react";
import {
  runSimulation,
  PRESET_POLICIES as presets,
} from "@/lib/engine/simulate";
import { scenarios } from "./cockpit/analytics";
import { evaluateGuardrails } from "@/lib/engine/guardrails";
import { getTemporalPainPoints } from "@/lib/engine/painPoints";
import { buildCityRenderSnapshot } from "@/lib/render/snapshotAdapter";
import type {
  OperatingMode,
  PolicyVector,
  ShockEvent,
  ChoroplethLens,
} from "@/lib/engine/types";
import type { ThemeId } from "./world/themes/types";
export const money = (x: number) =>
  "₹" +
  x.toLocaleString("en-IN", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }) +
  " Cr";
export const disclaimer =
  "Synthetic city calibrated to Indore & national benchmarks — illustrative scenario, not an audited municipal forecast.";
export const base = runSimulation(presets.statusQuo),
  optimal = runSimulation(presets.optimal),
  capex = runSimulation(presets.capexOnly);
type Config = {
  mode: OperatingMode;
  policy: PolicyVector;
  year: number;
  lens: ChoroplethLens;
  camera: string;
  shock: ShockEvent;
  playing: boolean;
  drawer: string;
  theme: ThemeId;
};
const initial: Config = {
  mode: "sandbox",
  policy: presets.optimal,
  year: 5,
  lens: "traffic",
  camera: "City",
  shock: {},
  playing: false,
  drawer: "",
  theme: "city",
};
function useModel() {
  const [s, set] = useReducer(
    (s: Config, p: Partial<Config>) => ({ ...s, ...p }),
    initial,
  );
  const { year, policy, shock, lens, mode, playing } = s;
  const shocks = useMemo<Record<number, ShockEvent>>(
    () =>
      mode === "crisis" ? { 3: shock } : ({} as Record<number, ShockEvent>),
    [mode, shock],
  );
  const comparison = useMemo(
    () => scenarios(s.theme, policy, shocks),
    [s.theme, policy, shocks],
  );
  const history = comparison.activeHistory;
  const audit = useMemo(
    () => evaluateGuardrails(history, policy),
    [history, policy],
  );
  const pain = useMemo(
    () => getTemporalPainPoints(history, policy, year, 3),
    [history, policy, year],
  );
  const snap = useMemo(
    () => buildCityRenderSnapshot(history[year], policy, lens, shocks[year]),
    [history, policy, year, lens, shocks],
  );
  useEffect(() => {
    if (typeof window === "undefined") return;
    const t = new URLSearchParams(window.location.search).get("theme");
    if (t === "city" || t === "coastal" || t === "beach" || t === "mountain") {
      set({ theme: t });
    }
  }, []);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(
      () => set(year === 10 ? { playing: false } : { year: year + 1 }),
      1300,
    );
    return () => clearTimeout(t);
  }, [year, playing]);
  return {
    ...s,
    ...comparison,
    activeYear: year,
    set,
    history,
    shocks,
    audit,
    pain,
    snap,
    now: history[year],
    patch: (p: Partial<PolicyVector>) =>
      set({
        policy: { ...policy, ...p },
        mode: mode === "status_quo" ? "sandbox" : mode,
      }),
  };
}
const Context = createContext<ReturnType<typeof useModel> | null>(null);
export const useCity = () => useContext(Context)!;
export default function CityProvider({ children }: { children: ReactNode }) {
  return <Context.Provider value={useModel()}>{children}</Context.Provider>;
}
