import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { useEffect, useRef, useState } from "react";
import type { Props } from "./World";
import { centers, paths, color, rain } from "./plan";
import { loadTheme, THEME_META, type ThemeBuildResult, type ThemeConfig, type ThemeId } from "./themes";
import { Minus, Plus, Scan } from "lucide-react";
import Fallback from "./Fallback";

const V = T.Vector3;

function disposeObjectTree(root: T.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof T.Mesh || obj instanceof T.Points || obj instanceof T.Line) {
      obj.geometry?.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => {
          m.dispose();
        });
      } else if (mat) {
        mat.dispose();
      }
      if (obj instanceof T.InstancedMesh) {
        obj.dispose();
      }
    }
  });
}

function start(el: HTMLDivElement, initialProps: Props) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  el.prepend(renderer.domElement);

  const scene = new T.Scene();
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 6000);
  const sun = new T.DirectionalLight(0xffedd7, 2.45);
  sun.position.set(120, 570, 710);
  sun.target.position.set(390, 0, 360);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -475,
    right: 475,
    top: 475,
    bottom: -475,
    near: 50,
    far: 2200,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.55;
  const hemi = new T.HemisphereLight(0xfff9ed, 0xbab6c8, 1.85);
  scene.add(sun, sun.target, hemi);

  const canvas = renderer.domElement;
  const debugExt = canvas
    .getContext("webgl2")
    ?.getExtension("WEBGL_debug_renderer_info");
  const isSoftwareGl =
    !!debugExt &&
    /swiftshader|llvmpipe/i.test(
      renderer.getContext().getParameter(debugExt.UNMASKED_RENDERER_WEBGL),
    );
  if (isSoftwareGl) {
    renderer.setPixelRatio(0.9);
    sun.shadow.mapSize.set(1024, 1024);
  }

  const controls = new OrbitControls(cam, renderer.domElement);
  controls.minZoom = 0.35;
  controls.maxZoom = 4.5;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = 1.32;
  controls.enableDamping = true;
  controls.enableZoom = !initialProps.hero;
  controls.enablePan = !initialProps.hero;
  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.autoRotate = !!initialProps.hero && !prefersReducedMotion;
  controls.autoRotateSpeed = 0.72;
  let resumeTimer = 0;

  let zoom = 1;
  const target = new V();
  let flight = true;
  let frame = 0;
  let disposed = false;
  let prevCamera = "";
  let currentProps = initialProps;
  let activeThemeId: ThemeId | null = null;
  let activeThemeCfg: ThemeConfig | null = null;
  let activeBuild: ThemeBuildResult | null = null;
  let loadToken = 0;

  // Shared dynamic overlay groups (bridge Site A, Site B clash, flood, rain, traffic)
  const bridge = new T.Group();
  const blocked = new T.Group();
  scene.add(bridge, blocked);

  function block(
    parent: T.Object3D,
    x: number,
    z: number,
    y: number,
    w: number,
    d: number,
    h: number,
    c: string,
    alpha = 1,
  ) {
    const m = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshStandardMaterial({
        color: c,
        transparent: alpha < 1,
        opacity: alpha,
      }),
    );
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  const floodMat = new T.MeshStandardMaterial({
    color: "#439ac5",
    transparent: true,
    opacity: 0.68,
    roughness: 0.3,
  });
  const flood = new T.Mesh(new T.BoxGeometry(257, 1, 90), floodMat);
  flood.position.set(250, 0, 166);
  scene.add(flood);

  const rainCount = 900;
  const wet = new Float32Array(rainCount * 3);
  let rainBounds: [number, number, number, number] = [100, 680, 112, 604];
  function seedRain(bounds: [number, number, number, number]) {
    rainBounds = bounds;
    const [x0, x1, z0, z1] = bounds;
    for (let i = 0; i < wet.length; i += 3) {
      wet[i] = x0 + Math.random() * (x1 - x0);
      wet[i + 1] = Math.random() * 200;
      wet[i + 2] = z0 + Math.random() * (z1 - z0);
    }
  }
  seedRain(rainBounds);
  const rainMat = new T.PointsMaterial({ color: "#5a97c4", size: 2 });
  const drops = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.BufferAttribute(wet, 3),
    ),
    rainMat,
  );
  scene.add(drops);

  // Bridge Site A piers, deck, rails & construction markers (shared across all themes)
  const pierMat = new T.MeshStandardMaterial({ color: "#c4ac8a" });
  for (const z of [367, 390, 413]) {
    const p = new T.Mesh(new T.BoxGeometry(18, 10, 5), pierMat);
    p.position.set(253, -3, z);
    bridge.add(p);
  }
  const bridgeDeckMat = new T.MeshStandardMaterial({ color: "#657473" });
  const bridgeRailMat = new T.MeshStandardMaterial({ color: "#f8e2bd" });
  const coneMat = new T.MeshStandardMaterial({ color: "#e58e26" });
  const constructionGroup = new T.Group();
  bridge.add(constructionGroup);
  for (let i = 0; i < 6; i++) {
    const c = new T.Mesh(new T.ConeGeometry(2.2, 5, 6), coneMat);
    c.position.set(250 + (i % 2 === 0 ? -5 : 5), 4.5, 368 + i * 9);
    constructionGroup.add(c);
  }
  const craneBase = new T.Mesh(
    new T.BoxGeometry(6, 22, 6),
    new T.MeshStandardMaterial({ color: "#e6a429" }),
  );
  craneBase.position.set(264, 10, 390);
  const craneBoom = new T.Mesh(
    new T.BoxGeometry(28, 2, 2.5),
    new T.MeshStandardMaterial({ color: "#e6a429" }),
  );
  craneBoom.position.set(254, 21, 390);
  constructionGroup.add(craneBase, craneBoom);

  // Shared cached geometries & materials for moving vehicles (avoids duplicate GPU allocations)
  const carCabGeo = new T.BoxGeometry(2.9, 1.3, 2.8);
  const carCabMat = new T.MeshStandardMaterial({ color: "#dfe7db" });
  const carBodyShortGeo = new T.BoxGeometry(3, 3, 6);
  const carBodyLongGeo = new T.BoxGeometry(3, 3, 10);
  const carPaletteMats = ["#faf2d8", "#b95e2e", "#e8ad42", "#416171"].map(
    (c) => new T.MeshStandardMaterial({ color: c }),
  );

  // Traffic flow lines & vehicles on fixed road graph paths
  const moving = Object.entries(paths).map(([id, ps]) => {
    const isBridgeA = id === "e_w3_w2";
    const g = isBridgeA ? bridge : scene;
    const curve = new T.CatmullRomCurve3(
      ps.map(([x, z]) => new V(x, isBridgeA ? 3 : 1.65, z)),
      false,
      "catmullrom",
      0.14,
    );
    if (isBridgeA) {
      const deck = new T.Mesh(
        new T.TubeGeometry(curve, 60, 10, 4, false),
        bridgeDeckMat,
      );
      deck.scale.y = 0.14;
      deck.position.y = 1.25;
      g.add(deck);
      for (const side of [-1, 1]) {
        const rail = new T.CatmullRomCurve3(
          ps.map(([x, z]) => new V(x + side * 7.5, 3, z)),
          false,
          "catmullrom",
          0.14,
        );
        g.add(new T.Mesh(new T.TubeGeometry(rail, 48, 0.8, 5), bridgeRailMat));
      }
    }
    const track = new T.Mesh(
      new T.TubeGeometry(curve, 48, isBridgeA ? 2.5 : 1, 5),
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: isBridgeA ? 0.88 : 0.66,
      }),
    );
    g.add(track);
    if (isBridgeA) {
      track.scale.y = 0.24;
      track.position.y = 2.65;
    }
    const cars = Array.from({ length: isBridgeA ? 5 : 7 }, (_, j) => {
      const car = new T.Group();
      const body = new T.Mesh(
        j % 3 ? carBodyShortGeo : carBodyLongGeo,
        carPaletteMats[j % 4],
      );
      body.position.set(0, 1.6, 0);
      const cab = new T.Mesh(carCabGeo, carCabMat);
      cab.position.set(0, 3, 2);
      car.add(body, cab);
      g.add(car);
      return car;
    });
    return { id, curve, track, cars, progress: 0, a: isBridgeA, speed: 0 };
  });

  // Site B clash indicator & agency ROW polygons (fixed coordinates)
  for (let i = 0; i < 26; i++) {
    const t = i / 26;
    block(
      blocked,
      597.3 + 12.7 * Math.sin(Math.PI * t),
      468 - t * 118,
      12,
      4,
      2,
      1,
      "#c5252a",
    );
  }
  initialProps.snap.agencyClashPolygons
    .slice(0, 2)
    .forEach(({ polygonMeters: q }) => {
      const [x, z] = q[0];
      const [u, v] = q[2];
      block(
        blocked,
        (x + u) / 2,
        (z + v) / 2,
        9,
        u - x,
        v - z,
        2,
        "#e42a31",
        0.38,
      );
    });

  function updateFrustum() {
    const w = el.clientWidth || 1;
    const h = el.clientHeight || 1;
    renderer.setSize(w, h);
    const expanded = !!currentProps.expanded;
    if (currentProps.hero && expanded) {
      // Tight symmetrical bounding fit for the 1200x1000 slab rotating 360°
      const fitW = 1600;
      const fitH = 880;
      const a = Math.max(fitW / w, fitH / h) / 2;
      cam.left = -a * w;
      cam.right = a * w;
      cam.top = a * h;
      cam.bottom = -a * h;
      cam.updateProjectionMatrix();
      return;
    }
    const baseW = currentProps.hero ? 810 : 842;
    const baseH = currentProps.hero ? 522 : 567;
    const scale = expanded ? 1.18 : 1;
    const a = Math.max((baseW * scale) / w, (baseH * scale) / h) / 2;
    cam.left = -a * w;
    cam.right = a * w;
    cam.top = a * h;
    cam.bottom = -a * h;
    cam.updateProjectionMatrix();
  }

  function camera(key: string, instant = false) {
    const meta = activeThemeCfg?.meta ?? THEME_META[currentProps.theme ?? "city"];
    // In hero mode, always orbit the exact geometric center (390, 360) for perfect left/right symmetry
    const pt =
      currentProps.hero && key === "City"
        ? ([390, 360] as [number, number])
        : (meta.cameraTargets[key] ??
            centers[+key[1] - 1] ??
            [390, 360]);
    target.set(pt[0], 0, pt[1]);
    zoom =
      key === "City"
        ? currentProps.expanded
          ? currentProps.hero
            ? 1.0
            : 0.68
          : 1
        : 1.94;
    flight = true;
    if (instant) {
      controls.target.copy(target);
      // Exact 45° symmetrical azimuth (x === z) on hero so both sides balance evenly
      const offset = currentProps.hero
        ? new V(690, 560, 690)
        : new V(490, 640, 770);
      cam.position.copy(target).add(offset);
      cam.zoom = zoom;
      cam.updateProjectionMatrix();
      controls.update();
    }
  }
  controls.addEventListener("start", () => {
    flight = false;
    if (currentProps.hero) {
      controls.autoRotate = false;
      if (resumeTimer) window.clearTimeout(resumeTimer);
    }
  });
  controls.addEventListener("end", () => {
    if (currentProps.hero && !prefersReducedMotion) {
      if (resumeTimer) window.clearTimeout(resumeTimer);
      resumeTimer = window.setTimeout(() => {
        if (!disposed) controls.autoRotate = true;
      }, 2200);
    }
  });
  camera(initialProps.camera, true);

  const ro = new ResizeObserver(updateFrustum);
  ro.observe(el);

  function applySnapshot(props: Props) {
    const s = props.snap;
    const isCameraChanged = prevCamera !== props.camera;
    if (isCameraChanged) {
      camera(props.camera);
      prevCamera = props.camera;
    }

    bridge.visible = s.bridges.siteA !== "hidden";
    constructionGroup.visible = s.bridges.siteA === "under_construction";
    blocked.visible =
      s.bridges.siteB === "clash_rejected" || prevCamera === "Site B";
    flood.visible = drops.visible = rain(s);

    if (activeBuild) {
      const tint = s.wards.map((w) => new T.Color(color(w.choroplethIntensity)));
      for (const { mesh, batch } of activeBuild.tintTargets) {
        let dirtyMatrix = false;
        let dirtyColor = false;
        batch.ward.forEach((j, i) => {
          if (j < 0) return;
          const m = batch.matrices[i].clone();
          const w = s.wards[j];
          m.elements[5] *=
            1 + 0.035 * (w.gdpGrowthScale - 1) + 0.015 * w.populationDensityNorm;
          mesh.setMatrixAt(i, m);
          mesh.setColorAt(
            i,
            batch.colors[i]
              .clone()
              .lerp(
                tint[j],
                props.hero ? 0 : s.activeLens === "traffic" ? 0.055 : 0.53,
              ),
          );
          dirtyMatrix = true;
          dirtyColor = true;
        });
        if (dirtyMatrix) mesh.instanceMatrix.needsUpdate = true;
        if (dirtyColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      activeBuild.onSnapshot?.(s, !!props.hero);
    }

    for (const m of moving) {
      const e = s.edges.find((e) => e.id === m.id);
      m.speed = e?.freightFlowSpeed ?? 0;
      m.track.visible = m.a || (!props.hero && s.activeLens === "traffic");
      (m.track.material as T.MeshBasicMaterial).color.set(
        m.a
          ? s.bridges.siteA === "active"
            ? "#3ae990"
            : "#ffbb3a"
          : e?.congestionLevel === "crimson"
            ? "#db4231"
            : e?.congestionLevel === "amber"
              ? "#e8ac4c"
              : "#36ad80",
      );
      m.cars.forEach((c) => {
        c.visible = !!e && (!m.a || s.bridges.siteA === "active");
      });
    }
    renderer.shadowMap.needsUpdate = true;
  }

  function applyThemePalette(cfg: ThemeConfig) {
    const pal = cfg.meta.palette;
    sun.color.setHex(pal.sunColor);
    sun.intensity = pal.sunIntensity;
    hemi.color.setHex(pal.hemiSky);
    hemi.groundColor.setHex(pal.hemiGround);
    hemi.intensity = pal.hemiIntensity;
    const ext = cfg.shadowExtent;
    Object.assign(sun.shadow.camera, {
      left: -ext,
      right: ext,
      top: ext,
      bottom: -ext,
    });
    sun.shadow.camera.updateProjectionMatrix();
    floodMat.color.set(pal.flood);
    rainMat.color.set(pal.rainColor);
    bridgeDeckMat.color.set(pal.bridgeDeck);
    bridgeRailMat.color.set(pal.bridgeRail);
    pierMat.color.set(pal.bridgePier);
  }

  async function ensureTheme(themeId: ThemeId, expanded: boolean) {
    const key = `${themeId}:${expanded ? "4x" : "1x"}`;
    if (activeThemeId === themeId && activeBuild && key === lastThemeKey) return;
    lastThemeKey = key;
    const token = ++loadToken;
    const cfg = await loadTheme(themeId);
    if (disposed || token !== loadToken) return;

    if (activeBuild) {
      scene.remove(activeBuild.group);
      disposeObjectTree(activeBuild.group);
      activeBuild = null;
    }

    activeThemeId = themeId;
    activeThemeCfg = cfg;
    applyThemePalette(cfg);
    activeBuild = cfg.build(!!currentProps.hero, expanded);
    scene.add(activeBuild.group);
    seedRain(activeBuild.rainBounds);
    const [fx, fz, fw, fd] = activeBuild.floodBox;
    flood.position.set(fx, 0, fz);
    flood.geometry.dispose();
    flood.geometry = new T.BoxGeometry(fw, 1, fd);
    updateFrustum();
    if (currentProps.hero) camera("City", true);
    applySnapshot(currentProps);
  }
  let lastThemeKey = "";

  function update(props: Props) {
    currentProps = props;
    const themeId = props.theme ?? "city";
    const expanded = !!props.expanded;
    if (`${themeId}:${expanded ? "4x" : "1x"}` !== lastThemeKey) {
      void ensureTheme(themeId, expanded);
    }
    applySnapshot(props);
  }

  update(initialProps);

  const labels = Array.from(el.querySelectorAll<HTMLElement>(".pin"));
  let last = performance.now();

  function draw(t: number) {
    frame = requestAnimationFrame(draw);
    if (document.hidden) return;
    const dt = Math.max(0, Math.min(0.1, (t - last) / 1000));
    last = t;

    if (flight) {
      const a = 1 - Math.exp(-dt * 5);
      const diff = target.clone().sub(controls.target).multiplyScalar(a);
      cam.position.add(diff);
      controls.target.add(diff);
      cam.zoom += (zoom - cam.zoom) * a;
      cam.updateProjectionMatrix();
      if (
        controls.target.distanceTo(target) < 0.02 &&
        Math.abs(cam.zoom - zoom) < 0.001
      )
        flight = false;
    }
    controls.update();
    cam.updateMatrixWorld();

    // LOD: keep architectural windows/trims crisp at overview zoom; hide only when zoomed far out
    if (activeBuild && activeBuild.detailObjects.length > 0) {
      const showDetail = cam.zoom >= (currentProps.expanded ? 0.36 : 0.7);
      for (const obj of activeBuild.detailObjects) {
        if (obj.visible !== showDetail) obj.visible = showDetail;
      }
    }

    for (const m of moving) {
      m.progress += dt * m.speed * 0.089;
      m.cars.forEach((car, j) => {
        if (!car.visible) return;
        const u = Math.max(0, (m.progress + j / m.cars.length) % 1);
        const dir = m.curve.getTangentAt(u);
        car.position.copy(m.curve.getPointAt(u));
        car.position.y += m.a ? 0.35 : 0;
        car.rotation.y = Math.atan2(dir.x, dir.z);
        car.translateX(2.6);
      });
    }

    if (activeBuild) {
      for (const wm of activeBuild.waterMeshes) {
        wm.mesh.position.y = wm.baseY + wm.bobAmp * Math.sin(t * wm.bobFreq);
        const vertices = wm.mesh.geometry.attributes.position;
        for (let i = 0; i < vertices.count; i++) {
          vertices.setY(
            i,
            wm.amp *
            Math.sin(
              vertices.getX(i) * 0.2 +
              t * wm.freq +
              vertices.getZ(i) * 0.16,
            ),
          );
        }
        vertices.needsUpdate = true;
        wm.mesh.geometry.computeVertexNormals();
      }
      activeBuild.animate?.(t, dt, currentProps.snap);
    }

    if (drops.visible) {
      for (let j = 1; j < wet.length; j += 3) {
        wet[j] = (wet[j] + 200 - dt * 130) % 200;
      }
      drops.geometry.attributes.position.needsUpdate = true;
      const baseFloodY = activeBuild ? activeBuild.floodBox[4] : 2;
      flood.position.y =
        baseFloodY +
        currentProps.snap.wards[4].floodWaterHeightM * 3 +
        Math.sin(t * 0.004);
    }

    const anchors =
      activeThemeCfg?.meta.labelAnchors ??
      THEME_META[currentProps.theme ?? "city"].labelAnchors;
    labels.forEach((node, i) => {
      const anchor = anchors[i];
      if (!anchor) return;
      const v = new V(anchor[0], i === 6 ? 16 : 36, anchor[1]).project(cam);
      node.style.left = (v.x + 1) * 50 + "%";
      node.style.top = (1 - v.y) * 50 + "%";
      node.hidden =
        i === 6
          ? !!currentProps.hero || !bridge.visible
          : i === 7
            ? !blocked.visible
            : !!currentProps.hero || (cam.zoom > 1.4 && prevCamera !== "W" + (i + 1));
    });

    renderer.render(scene, cam);
  }

  frame = requestAnimationFrame(draw);

  return {
    update,
    focus: (k: string) => {
      if (k === "reset") camera("City", true);
      else {
        flight = false;
        cam.zoom = T.MathUtils.clamp(
          cam.zoom * (k === "+" ? 1.23 : 0.81),
          controls.minZoom,
          controls.maxZoom,
        );
        cam.updateProjectionMatrix();
      }
    },
    dispose() {
      disposed = true;
      if (resumeTimer) window.clearTimeout(resumeTimer);
      cancelAnimationFrame(frame);
      ro.disconnect();
      controls.dispose();
      disposeObjectTree(scene);
      sun.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

export default function CityCanvas3D(p: Props) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<ReturnType<typeof start> | null>(null);
  const [fail, setFail] = useState(false);

  useEffect(() => {
    try {
      api.current = start(host.current!, p);
    } catch {
      setFail(true);
    }
    return () => api.current?.dispose();
  }, []);

  useEffect(() => {
    api.current?.update(p);
  }, [p.snap, p.camera, p.theme, p.expanded]);

  if (fail) return <Fallback {...p} />;

  const meta = THEME_META[p.theme ?? "city"];

  return (
    <div className="scene" ref={host}>
      {meta.wardNames.map((n, i) => (
        <span hidden key={i} className="pin">
          <b style={{ color: color(p.snap.wards[i].choroplethIntensity) }}>
            W{i + 1}
          </b>{" "}
          {n}
        </span>
      ))}
      <span hidden className="pin good">
        Site A · {p.snap.bridges.siteA === "active" ? "R=72.7m" : "In progress"}
      </span>
      <span hidden className="pin bad">
        Site B · ROW clash
      </span>
      {!p.hero && (
        <div className="zoom card">
          {[<Plus key="p" />, <Minus key="m" />, <Scan key="s" />].map(
            (v, i) => (
              <button
                key={i}
                aria-label={["Zoom in", "Zoom out", "Reset view"][i]}
                onClick={() => api.current?.focus(["+", "-", "reset"][i])}
              >
                {v}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
