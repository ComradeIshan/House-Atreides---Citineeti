"use client";
import {
  useMemo,
  useReducer,
  createContext,
  useContext,
  ReactNode,
  useEffect,
} from "react";
import { getMapProfile, type MapId } from "@/data/maps";
import {
  runSimulation,
  PRESET_POLICIES as presets,
} from "@/lib/engine/simulate";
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
  const [s, rawSet] = useReducer(
    (prev: Config, p: Partial<Config>): Config => {
      const next = { ...prev, ...p };
      // When switching map theme without explicitly passing policy, switch cleanly to that map's calibrated preset!
      if (p.theme && p.theme !== prev.theme && !p.policy) {
        const nextProfile = getMapProfile(p.theme as MapId);
        const presetKey =
          prev.mode === "status_quo" ? "statusQuo" : "optimal";
        next.policy = { ...nextProfile.presets[presetKey] };
        next.camera = "City";
      }
      return next;
    },
    initial,
  );

  const { year, policy, shock, lens, mode, playing, theme } = s;
  const mapId = theme as MapId;
  const profile = useMemo(() => getMapProfile(mapId), [mapId]);
  const mapBase = useMemo(
    () => runSimulation(profile.presets.statusQuo, {}, 10, mapId),
    [profile, mapId],
  );
  const mapOptimal = useMemo(
    () => runSimulation(profile.presets.optimal, {}, 10, mapId),
    [profile, mapId],
  );
  const mapCapex = useMemo(
    () => runSimulation(profile.presets.capexOnly, {}, 10, mapId),
    [profile, mapId],
  );

  const shocks = useMemo<Record<number, ShockEvent>>(
    () =>
      mode === "crisis" ? { 3: shock } : ({} as Record<number, ShockEvent>),
    [mode, shock],
  );
  const history = useMemo(
    () => runSimulation(policy, shocks, 10, mapId),
    [policy, shocks, mapId],
  );
  const audit = useMemo(
    () => evaluateGuardrails(history, policy, mapId),
    [history, policy, mapId],
  );
  const pain = useMemo(
    () => getTemporalPainPoints(history, policy, year, 3, mapId),
    [history, policy, year, mapId],
  );
  const snap = useMemo(
    () =>
      buildCityRenderSnapshot(history[year], policy, lens, shocks[year], mapId),
    [history, policy, year, lens, shocks, mapId],
  );

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(
      () => rawSet(year === 10 ? { playing: false } : { year: year + 1 }),
      1300,
    );
    return () => clearTimeout(t);
  }, [year, playing]);

  return {
    ...s,
    set: rawSet,
    mapId,
    profile,
    mapBase,
    mapOptimal,
    mapCapex,
    history,
    shocks,
    audit,
    pain,
    snap,
    now: history[year],
    patch: (p: Partial<PolicyVector>) =>
      rawSet({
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
