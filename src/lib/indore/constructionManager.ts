import { Mesh, type MeshStandardMaterial } from "three";
import type { Graph } from "./network";
import { distance, type City } from "./geo";
import {
  defaults,
  utility,
  type ConstructionState,
  type InfrastructureConfig,
  type InfrastructureConstructionType as Kind,
} from "./constructionTypes";
import { validatePlacement, calculateSplineLength } from "./validation";
import { generateBridgeGeometry, disposeGeometry } from "./geometryGenerator";
import { SuggestionEngine } from "./suggestionEngine";
import type { Result } from "./traffic";

export class ConstructionManager {
  private state: ConstructionState = {
    mode: null,
    phase: "idle",
    startPoint: null,
    endPoint: null,
    config: defaults("bridge"),
    validation: null,
    preview: null,
    built: [],
    underground: false,
    suggestions: [],
    showingSuggestions: false,
  };
  private sequence = 0;
  private materials = new Map<string, MeshStandardMaterial>();
  private release(root: import("three").Group) {
    disposeGeometry(root, this.materials);
  }
  private listeners = new Set<() => void>();
  constructor(
    private graph: Graph,
    private city: City,
  ) {}
  getState = () => this.state;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private set(change: Partial<ConstructionState>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((fn) => fn());
  }
  startConstruction(mode: Kind) {
    this.cancelConstruction();
    this.set({ mode, phase: "selecting_start", config: defaults(mode) });
  }
  onMapClick(id: number) {
    const { phase } = this.state;
    if (phase !== "selecting_start" && phase !== "selecting_end") return;
    if (!this.graph.core.includes(id)) {
      this.set({
        validation: {
          valid: false,
          errors: [
            {
              code: "SNAP",
              message: "Select a connected road within 100 m.",
              severity: "error",
            },
          ],
          warnings: [],
        },
      });
      return;
    }
    if (phase === "selecting_start")
      this.set({ phase: "selecting_end", startPoint: id, validation: null });
    else this.review(id, this.state.config);
  }
  reselectEnd() {
    if (this.state.startPoint === null) return;
    if (this.state.preview) disposeGeometry(this.state.preview.geometry.root);
    this.set({
      endPoint: null,
      phase: "selecting_end",
      preview: null,
      validation: null,
    });
  }
  // Search around mapped waterways on demand. Yield between short batches so
  // camera interaction and cancellation remain available during the search.
  async suggestCrossing() {
    const before = this.state;
    if (before.phase !== "selecting_start" || before.mode !== "bridge")
      return false;
    const g = this.graph;
    const core = new Set(g.core);
    const banks = new Set<number>();
    for (const e of g.edges)
      if (
        core.has(e.from) &&
        /primary|secondary|tertiary/.test(e.way.t.highway)
      )
        banks.add(e.from);
    const water = this.city.ways
      .filter((w) => w.t.waterway)
      .flatMap((w) => w.path);
    const checked = new Set<number>();
    let tick = performance.now();
    const areas = [];
    for (const center of water) {
      const near = g.core.filter((id) => distance(center, g.points[id]) < 190);
      areas.push({ center, near });
      if (performance.now() - tick > 12) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (this.state !== before) return false;
        tick = performance.now();
      }
    }
    search: for (const { center, near } of areas.sort(
      (a, b) => a.near.length - b.near.length,
    )) {
      for (const a of near) {
        if (!banks.has(a)) continue;
        const p = g.points[a];
        for (const b of near) {
          const q = g.points[b],
            key = a * g.points.length + b;
          if (
            checked.has(key) ||
            distance(p, q) < 180 ||
            distance([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], center) > 55
          )
            continue;
          checked.add(key);
          if (performance.now() - tick > 12) {
            await new Promise((resolve) => setTimeout(resolve, 0));
            if (this.state !== before) return false;
            tick = performance.now();
          }
          const check = validatePlacement(
            g,
            this.city,
            a,
            b,
            before.config,
            "bridge",
            before.built,
          );
          if (check.validation.valid && check.water) {
            this.onMapClick(a);
            this.onMapClick(b);
            return true;
          }
          if (checked.size >= 2000) break search;
        }
      }
    }
    if (this.state === before)
      this.set({
        validation: {
          valid: false,
          errors: [
            {
              code: "SEARCH",
              message:
                "No clear crossing in this sample. Select endpoints manually.",
              severity: "error",
            },
          ],
          warnings: [],
        },
      });
    return false;
  }
  updateConfig(change: Partial<InfrastructureConfig>) {
    const { endPoint, config, mode } = this.state;
    if (endPoint === null || !mode) return;
    const c = { ...config, ...change };
    if (!utility(mode) && mode !== "footbridge") c.width = c.lanes * 3.5;
    this.review(endPoint, c);
  }
  private review(endPoint: number, config: InfrastructureConfig) {
    const { startPoint, mode, preview, built } = this.state;
    if (startPoint === null || !mode) return;
    if (preview) disposeGeometry(preview.geometry.root);
    const { validation, line, piers, widened } = validatePlacement(
      this.graph,
      this.city,
      startPoint,
      endPoint,
      config,
      mode,
      built,
    );
    const length = calculateSplineLength(line);
    const geometry =
      line.length > 1 && length > 0
        ? generateBridgeGeometry(line, piers, config, mode, validation.valid)
        : null;
    this.set({
      phase: "previewing",
      config,
      endPoint,
      validation,
      preview: geometry
        ? {
            geometry,
            config,
            length,
            start: startPoint,
            end: endPoint,
            widened,
            id: "construction-" + this.sequence,
            type: mode,
            cost: null,
          }
        : null,
    });
  }
  confirmConstruction(unitRate = 0) {
    const { preview, validation, built, underground } = this.state;
    if (!preview || !validation?.valid) return false;
    // Promote the validated mesh in place. Its buffers stay resident on the GPU.
    const replaced = new Set<MeshStandardMaterial>(),
      used = new Set<MeshStandardMaterial>();
    preview.geometry.root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const mat = o.material as MeshStandardMaterial;
      const key = mat.userData.finalColor + ":" + mat.depthTest;
      const shared = this.materials.get(key);
      if (shared && shared !== mat) {
        if (!replaced.has(mat)) {
          mat.dispose();
          replaced.add(mat);
        }
        o.material = shared;
      } else {
        mat.color.setHex(mat.userData.finalColor);
        mat.userData.poolKey = key;
        this.materials.set(key, mat);
      }
      used.add(o.material);
    });
    for (const mat of used)
      mat.userData.owners = (mat.userData.owners ?? 0) + 1;
    this.sequence++;
    this.set({
      startPoint: null,
      endPoint: null,
      phase: "idle",
      mode: null,
      preview: null,
      validation: null,
      built: [
        ...built,
        {
          ...preview,
          cost:
            unitRate > 0 && Number.isFinite(unitRate)
              ? unitRate * preview.length
              : null,
        },
      ],
      underground: utility(preview.type) || underground,
    });
    return true;
  }
  cancelConstruction() {
    if (this.state.preview) disposeGeometry(this.state.preview.geometry.root);
    this.set({
      startPoint: null,
      endPoint: null,
      phase: "idle",
      mode: null,
      preview: null,
      validation: null,
    });
  }
  remove(id: string) {
    const { built } = this.state;
    const item = built.find((p) => p.id === id);
    if (!item) return;
    this.release(item.geometry.root);
    this.set({ built: built.filter((p) => p !== item) });
    this.updateConfig({});
  }
  toggleUnderground() {
    this.set({ underground: !this.state.underground });
  }
  generateSuggestions(traffic: Result) {
    const engine = new SuggestionEngine(this.graph, this.city);
    const suggestions = engine.suggest(traffic);
    this.set({ suggestions, showingSuggestions: suggestions.length > 0 });
    return suggestions;
  }
  toggleSuggestions() {
    this.set({ showingSuggestions: !this.state.showingSuggestions });
  }
  clearSuggestions() {
    this.set({ suggestions: [], showingSuggestions: false });
  }
  applySuggestion(suggestion: import("./constructionTypes").Suggestion) {
    this.cancelConstruction();
    const config = defaults(suggestion.type);
    if (suggestion.widenedLanes) {
      config.lanes = suggestion.widenedLanes;
      config.width = config.lanes * 3.5;
    }
    this.set({
      mode: suggestion.type,
      phase: "selecting_end",
      startPoint: suggestion.startVertex,
      config,
      validation: null,
    });
    this.review(suggestion.endVertex, config);
  }
  dispose() {
    this.cancelConstruction();
    this.state.built.forEach((p) => this.release(p.geometry.root));
    this.set({ built: [] });
  }
}
