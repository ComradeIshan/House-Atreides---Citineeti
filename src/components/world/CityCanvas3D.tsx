import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { useEffect, useRef, useState } from "react";
import type { Props } from "./World";
import { color, rain } from "./plan";
import { loadTheme, THEME_META, type ThemeBuildResult, type ThemeConfig, type ThemeId } from "./themes";
import { getMapProfile, type MapId } from "@/data/maps";
import { Minus, Plus, Scan } from "lucide-react";
import Fallback from "./Fallback";

const V = T.Vector3;

function disposeObjectTree(root: T.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof T.Mesh || obj instanceof T.Points || obj instanceof T.Line) {
      obj.geometry?.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
      if (obj instanceof T.InstancedMesh) obj.dispose();
    }
  });
}

type MovingRoute = {
  id: string;
  curve: T.CatmullRomCurve3;
  track: T.Mesh;
  cars: T.Group[];
  progress: number;
  a: boolean;
  speed: number;
};

function start(el: HTMLDivElement, initialProps: Props) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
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
    far: 2400,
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
  if (
    debugExt &&
    /swiftshader|llvmpipe/i.test(
      renderer.getContext().getParameter(debugExt.UNMASKED_RENDERER_WEBGL),
    )
  ) {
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
  let lastThemeKey = "";

  // Dynamic overlay root rebuilt cleanly whenever the map profile changes
  const overlayRoot = new T.Group();
  scene.add(overlayRoot);
  let bridge = new T.Group();
  let constructionGroup = new T.Group();
  let blocked = new T.Group();
  let moving: MovingRoute[] = [];

  const floodMat = new T.MeshStandardMaterial({
    color: "#439ac5",
    transparent: true,
    opacity: 0.68,
    roughness: 0.3,
  });
  const flood = new T.Mesh(new T.BoxGeometry(257, 1, 90), floodMat);
  scene.add(flood);

  const rainCount = 900;
  const wet = new Float32Array(rainCount * 3);
  function seedRain(bounds: [number, number, number, number]) {
    const [x0, x1, z0, z1] = bounds;
    for (let i = 0; i < wet.length; i += 3) {
      wet[i] = x0 + Math.random() * (x1 - x0);
      wet[i + 1] = Math.random() * 200;
      wet[i + 2] = z0 + Math.random() * (z1 - z0);
    }
  }
  seedRain([-180, 960, -120, 840]);
  const rainMat = new T.PointsMaterial({ color: "#5a97c4", size: 2 });
  const drops = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.BufferAttribute(wet, 3),
    ),
    rainMat,
  );
  scene.add(drops);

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

  function rebuildMapOverlays(themeId: ThemeId) {
    while (overlayRoot.children.length > 0) {
      const child = overlayRoot.children[0];
      overlayRoot.remove(child);
      disposeObjectTree(child);
    }

    const profile = getMapProfile(themeId as MapId);
    const pal = THEME_META[themeId].palette;

    bridge = new T.Group();
    constructionGroup = new T.Group();
    blocked = new T.Group();
    overlayRoot.add(bridge, blocked);
    bridge.add(constructionGroup);

    // Bridge Site A piers & construction markers centered on map's real Site A centerline!
    const aPts = profile.bridgeOptions.siteA.centerlineMeters;
    const midA = aPts[1];
    for (const pt of aPts) {
      block(bridge, pt[0], pt[1], -3, 18, 5, 10, pal.bridgePier);
    }
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const cz = aPts[0][1] + (aPts[2][1] - aPts[0][1]) * t;
      const c = new T.Mesh(
        new T.ConeGeometry(2.4, 5.5, 6),
        new T.MeshStandardMaterial({ color: "#e58e26" }),
      );
      c.position.set(midA[0] + (i % 2 === 0 ? -5.5 : 5.5), 4.8, cz);
      constructionGroup.add(c);
    }
    block(constructionGroup, midA[0] + 15, midA[1], 10, 6, 6, 22, "#e6a429");
    block(constructionGroup, midA[0] + 4, midA[1], 21, 28, 2.5, 2, "#e6a429");

    // Traffic flow lines & moving vehicles on THIS map's scattered road graph!
    moving = Object.entries(profile.visualPaths).map(([id, ps]) => {
      const isBridgeA = id === "e_w3_w2";
      const g = isBridgeA ? bridge : overlayRoot;
      const curve = new T.CatmullRomCurve3(
        ps.map(([x, z]) => new V(x, isBridgeA ? 3.2 : 2.1, z)),
        false,
        "catmullrom",
        0.14,
      );
      if (isBridgeA) {
        const deck = new T.Mesh(
          new T.TubeGeometry(curve, 60, 10, 4, false),
          new T.MeshStandardMaterial({ color: pal.bridgeDeck }),
        );
        deck.scale.y = 0.14;
        deck.position.y = 1.25;
        g.add(deck);
        for (const side of [-1, 1]) {
          const rail = new T.CatmullRomCurve3(
            ps.map(([x, z]) => new V(x + side * 7.5, 3.2, z)),
            false,
            "catmullrom",
            0.14,
          );
          g.add(
            new T.Mesh(
              new T.TubeGeometry(rail, 48, 0.8, 5),
              new T.MeshStandardMaterial({ color: pal.bridgeRail }),
            ),
          );
        }
      }
      const track = new T.Mesh(
        new T.TubeGeometry(curve, 48, isBridgeA ? 2.8 : 1.7, 5),
        new T.MeshBasicMaterial({
          transparent: true,
          opacity: isBridgeA ? 0.92 : 0.72,
        }),
      );
      g.add(track);
      if (isBridgeA) {
        track.scale.y = 0.24;
        track.position.y = 2.8;
      }
      const cars = Array.from({ length: isBridgeA ? 5 : 6 }, (_, j) => {
        const car = new T.Group();
        block(
          car,
          0,
          0,
          1.6,
          3.2,
          j % 3 ? 6.4 : 10.2,
          3.2,
          ["#faf2d8", "#b95e2e", "#e8ad42", "#416171"][j % 4],
        );
        block(car, 0, 2, 3.2, 3.0, 2.9, 1.3, "#dfe7db");
        g.add(car);
        return car;
      });
      return { id, curve, track, cars, progress: 0, a: isBridgeA, speed: 0 };
    });

    // Site B clash highlight & agency polygons matching THIS map!
    const bPts = profile.bridgeOptions.siteB.centerlineMeters;
    const bCurve = new T.CatmullRomCurve3(
      bPts.map(([x, z]) => new V(x, 12, z)),
      false,
      "catmullrom",
      0.5,
    );
    for (let i = 0; i < 24; i++) {
      const p = bCurve.getPointAt(i / 23);
      block(blocked, p.x, p.z, 12, 4.5, 2.5, 1.4, "#c5252a");
    }
    profile.agencyZones.slice(0, 2).forEach(({ polygonMeters: q }) => {
      const [x, z] = q[0];
      const [u, v] = q[2];
      block(blocked, (x + u) / 2, (z + v) / 2, 9, u - x, v - z, 2.2, "#e42a31", 0.42);
    });

    // Flood overlay box moved straight to THIS map's low-lying W5!
    const [fx, fz, fw, fd] = profile.floodBox;
    flood.position.set(fx, 0, fz);
    flood.geometry.dispose();
    flood.geometry = new T.BoxGeometry(fw, 1, fd);
  }

  function updateFrustum() {
    const w = el.clientWidth || 1;
    const h = el.clientHeight || 1;
    renderer.setSize(w, h);
    const expanded = !!currentProps.expanded;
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
    const themeId = currentProps.theme ?? "city";
    const profile = getMapProfile(themeId as MapId);
    const idx = key.startsWith("W") ? +key[1] - 1 : -1;
    const pt =
      key === "Site A"
        ? profile.labelAnchors[6]
        : key === "Site B"
          ? profile.labelAnchors[7]
          : idx >= 0
            ? profile.labelAnchors[idx]
            : [390, 360];
    target.set(pt[0], 0, pt[1]);
    zoom = key === "City" ? (currentProps.expanded ? 0.68 : 1) : 1.78;
    flight = true;
    if (instant) {
      controls.target.copy(target);
      cam.position.copy(target).add(new V(490, 640, 770));
      cam.zoom = zoom;
      cam.updateProjectionMatrix();
      controls.update();
    }
  }
  controls.addEventListener("start", () => (flight = false));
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
    blocked.visible = s.bridges.siteB === "clash_rejected" || prevCamera === "Site B";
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
    rebuildMapOverlays(themeId);
    activeBuild = cfg.build(!!currentProps.hero, expanded);
    scene.add(activeBuild.group);
    seedRain(expanded ? [-180, 960, -120, 840] : activeBuild.rainBounds);
    updateFrustum();
    applySnapshot(currentProps);
  }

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

    if (activeBuild && activeBuild.detailObjects.length > 0) {
      const showDetail = cam.zoom >= (currentProps.expanded ? 0.36 : 0.7);
      for (const obj of activeBuild.detailObjects) {
        if (obj.visible !== showDetail) obj.visible = showDetail;
      }
    }

    for (const m of moving) {
      m.progress += dt * m.speed * 0.072;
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

    const profile = getMapProfile((currentProps.theme ?? "city") as MapId);
    if (drops.visible) {
      for (let j = 1; j < wet.length; j += 3) wet[j] = (wet[j] + 200 - dt * 130) % 200;
      drops.geometry.attributes.position.needsUpdate = true;
      const baseFloodY = profile.floodBox[4];
      flood.position.y =
        baseFloodY +
        currentProps.snap.wards[4].floodWaterHeightM * 3 +
        Math.sin(t * 0.004);
    }

    const anchors = profile.labelAnchors;
    labels.forEach((node, i) => {
      const anchor = anchors[i];
      if (!anchor) return;
      const v = new V(anchor[0], i === 6 ? 16 : 38, anchor[1]).project(cam);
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

  const themeId = p.theme ?? "city";
  const profile = getMapProfile(themeId as MapId);
  const meta = THEME_META[themeId];
  const siteALabel = p.snap.bridges.siteA === "active" ? "Clear span" : "In progress";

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
        Site A · {themeId === "city" ? (p.snap.bridges.siteA === "active" ? "R=72.7m" : "In progress") : siteALabel}
      </span>
      <span hidden className="pin bad">
        Site B · {profile.guidelines.rowAgencyNote}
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
