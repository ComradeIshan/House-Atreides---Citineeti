import { utility, type ConstructionState, type Suggestion } from './constructionTypes';
import {
  highlightSuggestion,
  disposeSuggestionHighlights,
} from './suggestionEngine';
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { WardId } from "../engine/types";
import { palette, street } from "./model";
import {
  createIndoreScene,
  DEFAULT_LAYERS,
  DEFAULT_VEHICLE_VISIBILITY,
  type LayerVisibility,
  type MapVisualMode,
  type VehicleVisibility,
} from "./scene";
import {
  IndoreSimulation,
  type DensityPreset,
  type SimSpeed,
  type SimStats,
} from "./sim";
import {
  computeCityEconomy,
  INDORE_WARDS,
  WARD_BY_ID,
  wardForPoint,
  type CityEconomyBundle,
  type HeatmapMode,
} from "./wards";
import type { City, Point } from "./geo";
import { snap, type Graph } from "./network";
import type { Result } from "./traffic";
import type { InfrastructureType } from "./infrastructure";

export type View = {
  construction?: ConstructionState;
  network?: Graph;
  points: number[];
  traffic?: Result;
  labels: boolean;
  picking: boolean;
  visualMode: MapVisualMode;
  layers: LayerVisibility;
  visibility: VehicleVisibility;
  heatmapMode: HeatmapMode;
  selectedWard: WardId | null;
  economy: CityEconomyBundle;
  cinematic: boolean;
  infraType: InfrastructureType | null;
};

export type SimControlState = {
  running: boolean;
  speed: SimSpeed;
  density: DensityPreset;
  pedestrianDensity: DensityPreset;
  signalsEnabled: boolean;
  pedestriansEnabled: boolean;
};

type BadgeRect = {
  id: WardId;
  x: number;
  y: number;
  w: number;
  h: number;
};

export function createMap(
  host: HTMLDivElement,
  city: City,
  g: Graph,
  pick: (id: number) => void,
  onStats?: (stats: SimStats) => void,
  onCinematicStop?: () => void,
  onSelectWard?: (wardId: WardId) => void,
) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  let renderer: T.WebGLRenderer | undefined;
  try {
    renderer = new T.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace;
  } catch {
    /* Canvas2D fallback */
  }

  let sim = new IndoreSimulation(g, city.ways, {
    density: "medium",
    pedestrianDensity: "medium",
    signalsEnabled: true,
    pedestriansEnabled: true,
  });

  const world = renderer ? createIndoreScene(city, sim) : undefined;
  const structures = new T.Group();
  const suggestionGroup = new T.Group();
  const suggestionMaterials = new Map<string, T.MeshStandardMaterial>();
  let renderedSuggestionKey = "";
  world?.scene.add(structures);
  world?.scene.add(suggestionGroup);
  if (renderer) host.append(renderer.domElement);
  host.append(canvas);

  const camera = new T.PerspectiveCamera(44, 1, 2, 120000);
  const controls = new OrbitControls(camera, canvas);
  controls.screenSpacePanning = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.65;
  controls.panSpeed = 0.9;
  controls.zoomSpeed = 1.05;
  controls.mouseButtons.LEFT = T.MOUSE.PAN;
  controls.mouseButtons.RIGHT = T.MOUSE.ROTATE;
  controls.touches.ONE = T.TOUCH.PAN;
  controls.touches.TWO = T.TOUCH.DOLLY_ROTATE;
  controls.minDistance = 55;
  controls.maxDistance = 12000;
  controls.maxPolarAngle = renderer ? 1.44 : 0.0001;
  controls.minPolarAngle = renderer ? 0.08 : 0.0001;

  const names = [
    // Major landmarks and institutions
    "Gandhi Hall",
    "Gopal Mandir",
    "Central Mall",
    "Bada Ganapati Temple",
    "Indore Junction Platform 5/6",
    "Central Library",
    "Tata industry",
    "Rajwada Square",
    
    // Major roads and infrastructure
    "Bhawarkuwa Road",
    "Kanh River",
    "Jawahar Marg",
    "Sapna Sangeeta Road",
    "Rajkumar Bridge",
    "Shastri Flyover",
    "Gandhi Pratima Square",
    "M.G.ROAD",
    "RNT Marg",
    
    // Additional landmarks
    "Neelkamal Fabric Mall",
    "Cinepixel",
    "SGSITS",
    "Saraswati River",
    "Dhar Road",
    "Annapurna Road",
  ];
  const labels = new Map<string, Point>();
  for (const a of city.areas)
    if (a.name && names.includes(a.name)) labels.set(a.name, a.rings[0][0]);
  for (const w of city.ways)
    if (names.includes(w.t.name) && !labels.has(w.t.name))
      labels.set(w.t.name, w.path[Math.floor(w.path.length / 2)]);

  let w = 1;
  let h = 1;
  let rafId = 0;
  let disposed = false;
  let lastTime = performance.now();
  let elapsed = 0;
  let lastStatsPush = 0;
  let badgeRects: BadgeRect[] = [];

  let state: View = {
    points: [],
    labels: true,
    picking: false,
    visualMode: "simulation",
    layers: { ...DEFAULT_LAYERS },
    visibility: { ...DEFAULT_VEHICLE_VISIBILITY },
    heatmapMode: "off",
    selectedWard: null,
    economy: computeCityEconomy(5, "optimal"),
    cinematic: false,
    infraType: null,
  };

  let camGoal: {
    target: T.Vector3;
    position: T.Vector3;
  } | null = null;
  let cinematicAngle = 0.6;

  controls.addEventListener("start", () => {
    camGoal = null;
    if (state.cinematic) {
      state = { ...state, cinematic: false };
      onCinematicStop?.();
    }
  });

  const vector = new T.Vector3();
  function screen(p: Point, y = 0): Point {
    vector.set(p[0], y, p[1]).project(camera);
    return [((1 + vector.x) * w) / 2, ((1 - vector.y) * h) / 2];
  }
  function line(path: Point[], color: string, width: number) {
    ctx.beginPath();
    path.forEach((p, i) => {
      const [x, y] = screen(p);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function roundedRect(x: number, y: number, rw: number, rh: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + rw - r, y);
    ctx.quadraticCurveTo(x + rw, y, x + rw, y + r);
    ctx.lineTo(x + rw, y + rh - r);
    ctx.quadraticCurveTo(x + rw, y + rh, x + rw - r, y + rh);
    ctx.lineTo(x + r, y + rh);
    ctx.quadraticCurveTo(x, y + rh, x, y + rh - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawOverlay() {
    camera.updateMatrixWorld();
    ctx.clearRect(0, 0, w, h);
    const range = controls.getDistance();

    if (!renderer || !world) {
      ctx.fillStyle = "#e8e3d6";
      ctx.fillRect(0, 0, w, h);
      for (const a of city.areas) {
        ctx.beginPath();
        for (const r of a.rings)
          r.forEach((p, i) => {
            const [x, y] = screen(p);
            if (i) ctx.lineTo(x, y);
            else ctx.moveTo(x, y);
          });
        ctx.fillStyle = "#" + palette[a.source].toString(16);
        ctx.fill("evenodd");
      }
      for (const way of city.ways)
        line(way.path, street(way.t), Math.max(1, (6 * h) / range));
      const plan = state.construction;
      if (plan) for (const item of [...plan.built, plan.preview]) {
        if (!item || !item.geometry.root.visible) continue;
        line(item.geometry.centerline.map(p => [p.x, p.z]), item === plan.preview ? (plan.validation?.valid ? "#168474" : "#d93829") : "#5842bd", 5);
      }
      for (const v of sim.vehicles) {
        if (!state.layers.vehicles || !state.visibility[v.kind]) continue;
        const [x, y] = screen([v.x, v.z], v.y);
        if (x < -10 || x > w + 10 || y < -10 || y > h + 10) continue;
        ctx.fillStyle = v.waiting
          ? "#d93829"
          : v.kind === "bus"
            ? "#235963"
            : v.kind === "truck"
              ? "#9e5d38"
              : v.kind === "auto"
                ? "#d8a81c"
                : "#2d383c";
        ctx.fillRect(x - 2, y - 2, v.kind === "bus" || v.kind === "truck" ? 6 : 4, 4);
      }
    }

    ctx.lineCap = "round";
    // Static bridge study V/C overlay (Baseline / Proposal)
    if (state.traffic) {
      const { flow, vc } = state.traffic;
      for (let tier = 0; tier < 3; tier++) {
        ctx.beginPath();
        sim.graph.edges.forEach((e, i) => {
          if (!flow[i] || (vc[i] >= 1 ? 2 : vc[i] >= 0.7 ? 1 : 0) !== tier)
            return;
          if (e.alignment) {
            e.alignment.forEach((p, j) => {
              const pt = screen([p.x, p.z], p.y + .1);
              if (j) ctx.lineTo(...pt);
              else ctx.moveTo(...pt);
            });
            return;
          }
          const a = screen(sim.graph.points[e.from], 0.8);
          const b = screen(sim.graph.points[e.to], 0.8);
          if (a.every(Number.isFinite) && b.every(Number.isFinite)) {
            ctx.moveTo(...a);
            ctx.lineTo(...b);
          }
        });
        ctx.lineWidth = tier + 2.5;
        ctx.strokeStyle = ["#168474", "#e09b21", "#d14d38"][tier];
        ctx.stroke();
      }
    }

    // Crisp floating pill-style Six-Ward badges (inspired by reference image)
    badgeRects = [];
    if (state.layers.wards || state.heatmapMode !== "off") {
      ctx.font = "600 11.5px Inter Variable, Arial, sans-serif";
      ctx.textBaseline = "middle";
      for (const wDef of INDORE_WARDS) {
        const [sx, sy] = screen(wDef.centroid, 46);
        if (vector.z > 1 || sx < 40 || sx > w - 40 || sy < 24 || sy > h - 24)
          continue;
        const isSel = state.selectedWard === wDef.id;
        const code = wDef.id;
        const title = wDef.shortName;
        const sub =
          state.heatmapMode === "land_projected" || state.heatmapMode === "land_current"
            ? ` ${state.economy.wards[wDef.id].landValueProjectedIndex.toFixed(0)}`
            : state.heatmapMode === "land_change"
              ? ` +${state.economy.wards[wDef.id].landValueChangePct.toFixed(0)}%`
              : "";
        const label = `${title}${sub}`;
        const codeW = 28;
        const textW = ctx.measureText(label).width;
        const bw = codeW + textW + 18;
        const bh = 25;
        const bx = sx - bw / 2;
        const by = sy - bh / 2;

        // Subtle drop shadow + pointer stem
        ctx.strokeStyle = isSel ? wDef.color : "rgba(40,52,48,0.45)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx, by + bh);
        ctx.lineTo(sx, by + bh + 12);
        ctx.stroke();

        ctx.fillStyle = isSel ? "#1d4536" : "rgba(255,254,249,0.95)";
        ctx.shadowColor = "rgba(32,42,38,0.18)";
        ctx.shadowBlur = 7;
        ctx.shadowOffsetY = 2;
        roundedRect(bx, by, bw, bh, 7);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        ctx.strokeStyle = isSel ? wDef.color : "rgba(210,204,190,0.9)";
        ctx.lineWidth = isSel ? 2 : 1;
        ctx.stroke();

        ctx.textAlign = "left";
        ctx.fillStyle = isSel ? "#ffffff" : wDef.color;
        ctx.font = "700 11px Inter Variable, Arial, sans-serif";
        ctx.fillText(code, bx + 8, sy + 0.5);

        ctx.fillStyle = isSel ? "#edf3ef" : "#243b38";
        ctx.font = "600 11.5px Inter Variable, Arial, sans-serif";
        ctx.fillText(label, bx + codeW + 6, sy + 0.5);

        badgeRects.push({ id: wDef.id, x: bx, y: by, w: bw, h: bh });
      }
      ctx.textBaseline = "alphabetic";
    }

    // Landmark labels (shown when closer or zoomed in so view stays clean)
    ctx.textAlign = "center";
    ctx.font = "600 11px Inter Variable, Arial, sans-serif";
    const used: Point[] = [];
    if (state.labels && range < 2800) {
      for (const [name, p] of labels) {
        const [x, y] = screen(p, 12);
        if (
          vector.z > 1 ||
          x < 48 ||
          x > w - 48 ||
          y < 18 ||
          y > h - 18 ||
          used.some(([u, v]) => Math.abs(u - x) < 145 && Math.abs(v - y) < 26) ||
          badgeRects.some(
            (b) => x > b.x - 30 && x < b.x + b.w + 30 && y > b.y - 14 && y < b.y + b.h + 18,
          )
        )
          continue;
        used.push([x, y]);
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(255,255,255,0.95)";
        ctx.strokeText(name, x, y);
        ctx.fillStyle = "#2a3836";
        ctx.fillText(name, x, y);
        ctx.fillStyle = "#20383a";
        ctx.fillText(name, x, y);
      }
    }

    const path = state.points.map((i) => g.points[i]);
    path.forEach((p, i) => {
      const [x, y] = screen(p, 4);
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fillStyle = state.construction?.validation?.valid === false ? "#d93829" : "#5842bd";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "white";
      ctx.stroke();
      ctx.fillStyle = "white";
      ctx.fillText(i ? "B" : "A", x, y + 4);
    });

    // Suggestion overlay lines and pill markers (works in both WebGL and 2D fallback)
    if (
      state.construction?.showingSuggestions &&
      state.construction.suggestions.length > 0
    ) {
      ctx.save();
      ctx.font = "700 10px Inter Variable, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const sug of state.construction.suggestions) {
        const pa = g.points[sug.startVertex];
        const pb = g.points[sug.endVertex];
        if (!pa || !pb) continue;
        const sa = screen(pa, 6);
        const sb = screen(pb, 6);
        if (
          !sa.every(Number.isFinite) ||
          !sb.every(Number.isFinite) ||
          vector.z > 1
        )
          continue;
        const color =
          sug.priority === "high"
            ? "#d93829"
            : sug.priority === "medium"
              ? "#d97b0d"
              : "#168474";
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(sa[0], sa[1]);
        ctx.lineTo(sb[0], sb[1]);
        ctx.stroke();
        ctx.setLineDash([]);

        const mx = (sa[0] + sb[0]) * 0.5;
        const my = (sa[1] + sb[1]) * 0.5;
        if (mx < 30 || mx > w - 30 || my < 20 || my > h - 20) continue;
        const tag = sug.type.replace("_", " ").toUpperCase();
        const tw = ctx.measureText(tag).width + 12;
        roundedRect(mx - tw / 2, my - 9, tw, 18, 9);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillText(tag, mx, my + 0.5);
      }
      ctx.restore();
    }
  }

  function animate(now: number) {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;

    sim.step(dt);

    if (camGoal) {
      const k = 1 - Math.exp(-dt * 4.2);
      controls.target.lerp(camGoal.target, k);
      camera.position.lerp(camGoal.position, k);
      if (
        controls.target.distanceTo(camGoal.target) < 1.5 &&
        camera.position.distanceTo(camGoal.position) < 2.5
      ) {
        camGoal = null;
      }
    } else if (state.cinematic && renderer) {
      cinematicAngle += dt * 0.08;
      const r = 1750 + Math.sin(cinematicAngle * 0.6) * 240;
      const hCam = 720 + Math.cos(cinematicAngle * 0.45) * 110;
      controls.target.set(
        Math.sin(cinematicAngle * 0.35) * 180,
        0,
        Math.cos(cinematicAngle * 0.35) * 140,
      );
      camera.position.set(
        controls.target.x + Math.sin(cinematicAngle) * r,
        hCam,
        controls.target.z + Math.cos(cinematicAngle) * r,
      );
    }

    controls.update();

    if (renderer && world) {
      const dist = controls.getDistance();
      world.setSunShadowTarget(controls.target.x, controls.target.z);
      world.sync(
        sim,
        state.visualMode,
        state.layers,
        state.visibility,
        state.heatmapMode,
        state.selectedWard,
        state.economy,
        dist,
        elapsed,
        state.infraType ?? null,
      );
      for (const item of state.construction?.built ?? []) {
        item.geometry.markers[0].visible = item.geometry.bounds.distanceToPoint(camera.position) < 950;
      }
      renderer.render(world.scene, camera);
    }
    drawOverlay();

    if (onStats && now - lastStatsPush > 260) {
      lastStatsPush = now;
      onStats(sim.getStats());
    }
  }

  function view(mode: "Plan" | "3D" | "Street" | "Reset" | string) {
    const reset = mode === "Reset";
    const isStreet = mode === "Street";
    const focus = labels.get(mode);
    const target = reset
      ? new T.Vector3(0, 0, 0)
      : focus
        ? new T.Vector3(focus[0], 0, focus[1])
        : controls.target.clone();

    // Optimized to show full square platform like themed map dioramas
    const dist = focus
      ? 280
      : isStreet
        ? 160
        : reset
          ? 2200  // Further back to see entire square platform with borders
          : Math.min(2600, controls.getDistance());

    // Better elevated angle to show square diorama clearly
    const elev =
      mode === "Plan" || !renderer
        ? new T.Vector3(0, 1, 0.02)
        : isStreet
          ? new T.Vector3(0.40, 0.48, 0.80)
          : focus
            ? new T.Vector3(0.28, 0.60, 0.78)
            : new T.Vector3(0.35, 0.72, 0.60);  // Elevated angled view like reference images

    const position = elev.normalize().multiplyScalar(dist).add(target);
    if (elapsed < 0.05 && reset) {
      controls.target.copy(target);
      camera.position.copy(position);
      controls.update();
      camGoal = null;
    } else {
      camGoal = { target, position };
    }
  }

  function focusWard(wardId: WardId) {
    const wDef = WARD_BY_ID[wardId];
    if (!wDef) return;
    const target = new T.Vector3(wDef.centroid[0], 0, wDef.centroid[1]);
    const dist = 1050;
    const elev = new T.Vector3(0.26, 0.62, 0.74).normalize();
    camGoal = { target, position: elev.multiplyScalar(dist).add(target) };
  }

  function resize() {
    w = host.clientWidth || 1;
    h = host.clientHeight || 1;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const ratio = Math.min(devicePixelRatio, 1.5);
    renderer?.setPixelRatio(ratio);
    renderer?.setSize(w, h, false);
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  view("Reset");

  let down: Point = [0, 0];
  canvas.onpointerdown = (e) => {
    down = [e.clientX, e.clientY];
  };
  canvas.onpointermove = (e) => {
    if (state.picking) {
      canvas.style.cursor = "crosshair";
      return;
    }
    const overBadge = badgeRects.some(
      (b) => e.offsetX >= b.x && e.offsetX <= b.x + b.w && e.offsetY >= b.y && e.offsetY <= b.y + b.h,
    );
    canvas.style.cursor = overBadge ? "pointer" : "grab";
  };
  canvas.onclick = (e) => {
    if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;

    // 1. Check pill ward badges first when not drawing a bridge
    if (!state.picking) {
      for (const b of badgeRects) {
        if (
          e.offsetX >= b.x &&
          e.offsetX <= b.x + b.w &&
          e.offsetY >= b.y &&
          e.offsetY <= b.y + b.h
        ) {
          onSelectWard?.(b.id);
          focusWard(b.id);
          return;
        }
      }
    }

    const ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2((e.offsetX / w) * 2 - 1, 1 - (e.offsetY / h) * 2),
      camera,
    );
    const hit = ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0)),
      new T.Vector3(),
    );
    if (!hit) return;

    if (state.picking) {
      pick(snap(g, [hit.x, hit.z]));
    } else if (state.layers.wards || state.heatmapMode !== "off") {
      onSelectWard?.(wardForPoint(hit.x, hit.z));
    }
  };

  onStats?.(sim.getStats());
  rafId = requestAnimationFrame(animate);

  return {
    view,
    focusWard,
    focusStructure(bounds: T.Box3) {
      const target = bounds.getCenter(new T.Vector3());
      const size = bounds.getSize(new T.Vector3());
      const distance = Math.max(120, size.length() * 1.6 / Math.min(1, camera.aspect));
      const position = new T.Vector3(0.3, 0.85, 0.6).normalize().multiplyScalar(distance).add(target);
      camGoal = { target, position };
    },
    focusSuggestion(suggestion: Suggestion) {
      const pa = g.points[suggestion.startVertex];
      const pb = g.points[suggestion.endVertex];
      if (!pa || !pb) return;
      const bounds = new T.Box3(
        new T.Vector3(Math.min(pa[0], pb[0]), 0, Math.min(pa[1], pb[1])),
        new T.Vector3(Math.max(pa[0], pb[0]), 12, Math.max(pa[1], pb[1])),
      );
      const target = bounds.getCenter(new T.Vector3());
      const size = bounds.getSize(new T.Vector3());
      const distance = Math.max(180, size.length() * 1.8 / Math.min(1, camera.aspect));
      const position = new T.Vector3(0.3, 0.85, 0.6).normalize().multiplyScalar(distance).add(target);
      camGoal = { target, position };
    },
    places: [...labels.keys()],
    fallback: !renderer,
    get sim() { return sim; },
    applySimControls(ctrl: SimControlState) {
      sim.running = ctrl.running;
      sim.speedMultiplier = ctrl.speed;
      sim.signalsEnabled = ctrl.signalsEnabled;
      sim.pedestriansEnabled = ctrl.pedestriansEnabled;
      sim.setDensity(ctrl.density);
      sim.setPedestrianDensity(ctrl.pedestrianDensity);
      onStats?.(sim.getStats());
    },
    resetSim() {
      sim.reset();
      onStats?.(sim.getStats());
    },
    update(next: View) {
      const network = next.network ?? g;
      if (network !== sim.graph) {
        const { density, pedestrianDensity, signalsEnabled, pedestriansEnabled } = sim;
        const replacement = new IndoreSimulation(network, city.ways, { density, pedestrianDensity, signalsEnabled, pedestriansEnabled });
        replacement.running = sim.running;
        replacement.speedMultiplier = sim.speedMultiplier;
        sim = replacement;
        onStats?.(sim.getStats());
      }
      if (next.construction !== state.construction || next.network !== state.network) {
        structures.clear();
        const plan = next.construction;
        if (plan) for (const item of [...plan.built, plan.preview]) {
          if (!item) continue;
          const root = item.geometry.root;
          root.visible = item === plan.preview || (!!next.network && (!utility(item.type) || plan.underground));
          structures.add(root);
        }
        const nextSugKey =
          plan?.showingSuggestions && plan.suggestions.length > 0
            ? plan.suggestions.map((item) => item.id).join("|")
            : "";
        if (nextSugKey !== renderedSuggestionKey) {
          while (suggestionGroup.children.length > 0) {
            const child = suggestionGroup.children[0] as T.Group;
            disposeSuggestionHighlights(child, suggestionMaterials, true);
          }
          renderedSuggestionKey = nextSugKey;
          if (world && plan?.showingSuggestions && plan.suggestions.length > 0) {
            for (const sug of plan.suggestions) {
              suggestionGroup.add(
                highlightSuggestion(null, sug, g, suggestionMaterials),
              );
            }
          }
        }
      }
      state = next;
      canvas.style.cursor = state.picking ? "crosshair" : "grab";
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      controls.dispose();
      cancelAnimationFrame(rafId);
      while (suggestionGroup.children.length > 0) {
        const child = suggestionGroup.children[0] as T.Group;
        disposeSuggestionHighlights(child, suggestionMaterials, true);
      }
      suggestionMaterials.forEach((m) => m.dispose());
      suggestionMaterials.clear();
      structures.clear();
      world?.dispose();
      renderer?.dispose();
      host.replaceChildren();
    },
  };
}
