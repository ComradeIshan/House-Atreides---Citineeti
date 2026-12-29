import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { useEffect, useRef, useState } from "react";
import type { Props } from "./World";
import { names, centers, paths, color, river, rain, type Pt } from "./plan";
import { Minus, Plus, Scan } from "lucide-react";
import Fallback from "./Fallback";
type Batch = {
  geo: T.BufferGeometry;
  matrices: T.Matrix4[];
  colors: T.Color[];
  ward: number[];
};
const clay = [
  "#e7c59d",
  "#dbc3a0",
  "#f4dfc4",
  "#c49474",
  "#eed1a4",
  "#e8dabd",
  "#c8c4b4",
];
const leaf = ["#698341", "#758d4f", "#93a756", "#587543", "#a8ad59"];
const roof = ["#be6842", "#ab5535", "#cf7950"];
const V = T.Vector3;
function model(hero: boolean) {
  const group = new T.Group();
  let seed = 25;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const pick = (a: string[]) => a[Math.floor(rand() * a.length)];
  const batch = (geo: T.BufferGeometry): Batch => ({
    geo,
    matrices: [],
    colors: [],
    ward: [],
  });
  const box = batch(new T.BoxGeometry()),
    round = batch(new T.CylinderGeometry(0.5, 0.5, 1, 12)),
    tree = batch(new T.DodecahedronGeometry(0.5)),
    spire = batch(new T.ConeGeometry(0.72, 1, 4).rotateY(Math.PI / 4));
  const o = new T.Object3D();
  function add(
    x: number,
    z: number,
    y: number,
    w: number,
    d: number,
    h: number,
    c: string,
    b = box,
    angle = 0,
    ward = -1,
  ) {
    o.position.set(x, y + h / 2, z);
    o.scale.set(w, h, d);
    o.rotation.y = angle;
    o.updateMatrix();
    b.matrices.push(o.matrix.clone());
    b.colors.push(new T.Color(c));
    b.ward.push(ward);
  }
  function line(a: Pt, b: Pt, y: number, w: number, h: number, c: string) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    add(
      a[0] + dx / 2,
      a[1] + dz / 2,
      y,
      w,
      Math.hypot(dx, dz) + 0.3,
      h,
      c,
      box,
      Math.atan2(dx, dz),
    );
  }
  function plant(x: number, z: number, k = 1) {
    const h = (8 + rand() * 9) * k;
    add(x, z, 0, 1.6, 1.6, h * 0.7, "#846043");
    add(
      x,
      z,
      h * 0.27,
      h * 0.68,
      h * 0.68,
      h * 0.85,
      pick(leaf),
      tree,
      rand() * 3,
    );
  }
  // Carved sandstone plinth and two embankments
  add(390, 360, -27, 600, 500, 16, "#b09876");
  add(390, 360, -12, 600, 500, 5, "#4a999c");
  for (let x = 92.5; x < 690; x += 5) {
    const z = river(x),
      b = z - 33,
      d = z + 33;
    add(x, (110 + b) / 2, -11, 5, b - 110, 11, "#d5ceaf");
    add(x, (610 + d) / 2, -11, 5, 610 - d, 11, "#d5ceaf");
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++)
        add(x, z + side * (27 + j * 2), -8, 5, 3, 3 + j * 1.6, "#cbb99a");
      if (rand() < 0.4) plant(x, z + side * 39, 0.68);
    }
    if (rand() < 0.65)
      add(x, z + rand() * 38 - 19, -5.9, rand() * 10 + 2, 0.64, 0.3, "#a3d4ce");
  }
  const waterways = new T.Mesh(
    new T.PlaneGeometry(600, 140, 100, 12).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({
      color: "#519fa5",
      roughness: 0.36,
      transparent: true,
      opacity: 0.78,
    }),
  );
  waterways.position.set(390, -6, 389);
  group.add(waterways);
  const lots: [number, number, number, number, number][] = [
    [106, 275, 122, 151, 4],
    [110, 216, 176, 211, 4],
    [268, 325, 179, 219, 4],
    [106, 215, 229, 318, 1],
    [110, 208, 327, 343, 1],
    [270, 311, 285, 347, 1],
    [358, 472, 180, 249, 0],
    [360, 469, 266, 329, 0],
    [373, 461, 354, 374, 0],
    [502, 556, 279, 334, 5],
    [586, 647, 228, 319, 5],
    [363, 474, 120, 152, 5],
    [576, 655, 127, 205, 5],
    [109, 218, 450, 505, 2],
    [115, 221, 535, 586, 2],
    [260, 339, 537, 590, 2],
    [382, 460, 543, 592, 3],
    [506, 558, 478, 578, 3],
    [590, 657, 474, 585, 5],
  ];
  function home(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    i: number,
  ) {
    const c = pick(clay),
      top = rand() < 0.24;
    add(x, z, 0, w, d, h, c, box, 0, i);
    add(x, z, h, w + 0.9, d + 0.9, 1.1, top ? pick(roof) : "#f5e5c9");
    if (top) add(x, z, h + 1, w, d, 5, pick(roof), spire);
    else {
      add(x, z, h + 1, w * 0.8, d * 0.82, 0.35, "#cbbba6");
      if (rand() < 0.58)
        add(x - w * 0.22, z, h + 1, 3.4, 3.4, 3, "#6d7471", round);
    }
    for (let y = 3; y < h - 1; y += 5) {
      for (let t = -0.24; t < 0.3; t += 0.47)
        add(x + t * w, z + d / 2, y, w * 0.22, 0.3, 2.5, "#65584c");
      add(x + w / 2, z, y, 0.3, d * 0.6, 2.2, "#726659");
    }
    if (i === 0)
      add(
        x,
        z + d / 2 + 1,
        4,
        w,
        3,
        0.8,
        pick(["#a24a32", "#41645e", "#bd8632"]),
      );
  }
  for (const [x1, x2, z1, z2, i] of lots) {
    add(
      (x1 + x2) / 2,
      (z1 + z2) / 2,
      0,
      x2 - x1 + 4,
      z2 - z1 + 4,
      0.28,
      i === 3 ? "#a7b573" : "#c6bda5",
    );
    const step = i === 1 ? 30 : i === 3 ? 27 : i === 2 ? 25 : i === 0 ? 13 : 16;
    const nx = Math.max(1, Math.floor((x2 - x1) / step)),
      nz = Math.max(1, Math.floor((z2 - z1) / step)),
      u = (x2 - x1) / nx,
      v = (z2 - z1) / nz;
    for (let a = 0; a < nx; a++)
      for (let b = 0; b < nz; b++) {
        const x = x1 + (a + 0.5) * u,
          z = z1 + (b + 0.5) * v;
        if (rand() < (i === 0 ? 0.05 : 0.17)) {
          plant(x, z);
          continue;
        }
        if (i === 1 || i === 2) {
          const h = i === 1 ? 14 : 9;
          add(x, z, 0, u - 4, v - 6, h, "#e5dcca", box, 0, i);
          add(
            x,
            z,
            h,
            u - 2,
            v - 4,
            4,
            i === 1 ? "#738891" : pick(roof),
            spire,
          );
          add(x, z + v / 2 - 3, 1, u * 0.58, 0.8, h * 0.67, "#585e59");
        } else
          home(
            x,
            z,
            u - 2 - rand() * 2,
            v - 3 - rand() * 2,
            (i === 5 ? 16 : i === 4 ? 6 : 12) + Math.floor(rand() * 4) * 4,
            i,
          );
      }
  }
  // Boiler stacks, grain elevators and loading platforms
  for (let j = 0; j < 3; j++) {
    const x = 126 + j * 15;
    add(x, 223, 0, 7, 7, 41, "#b4583e", round);
    for (let k = 0; k < 3; k++)
      add(x, 223, 26 + k * 5, 7.3, 7.3, 2, "#eee3ce", round);
  }
  for (let j = 0; j < 5; j++) {
    const x = 270 + j * 16;
    add(x, 488, 0, 14, 14, 23, "#bcbcb0", round);
    add(x, 488, 23, 14, 14, 3, "#73868a", round);
  }
  for (let j = 0; j < 14; j++)
    add(120 + j * 7, 514, 0, 6, 6, 5, pick(roof), spire);
  // Courtyard university
  add(426, 486, 0, 82, 57, 0.5, "#9cae64");
  for (const x of [394, 458]) home(x, 485, 14, 50, 14, 3);
  home(426, 466, 51, 16, 17, 3);
  for (let j = 0; j < 7; j++)
    add(405 + j * 7, 477, 0, 2.8, 3, 14, "#fff2db", round);
  add(426, 477, 14, 49, 9, 2, "#f5d9ac");
  for (let j = 0; j < 6; j++) plant(404 + 9 * j, 507, 0.7);
  // Bazaar gateway with chhatris
  for (const x of [396, 416, 436]) {
    const h = x === 416 ? 40 : 29;
    add(x, 256, 0, 18, 13, h, "#d68952");
    for (let k = 0; k < h; k += 7) {
      add(x, 256, k, 20, 15, 1, "#ffdc9c");
      for (let a = -1; a < 2; a++)
        add(x + a * 5, 262.7, k + 2, 2.8, 1, 4, "#634936");
    }
    add(x, 256, h, 16, 15, 10, "#ab4b29", spire);
    add(x, 256, h + 9, 1, 1, 5, "#cca253");
  }
  for (let x = 110; x < 660; x += 13) {
    plant(x, 601, 0.85);
    if (x > 380) plant(x, 113, 0.75);
  }
  for (let z = 125; z < 595; z += 14) {
    if (Math.abs(z - river(670)) > 42) {
      plant(671, z);
      plant(99, z, 0.85);
    }
  }
  // Streets, parapets, rail and dashed lane markings
  function road(ps: Pt[], width: number) {
    for (let i = 1; i < ps.length; i++) {
      const a = ps[i - 1],
        b = ps[i],
        d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      line(a, b, 0.3, width + 3, 0.52, "#eee1cb");
      line(a, b, 0.84, width, 0.4, "#777973");
      const at = (k: number): Pt => [
        a[0] + ((b[0] - a[0]) * k) / d,
        a[1] + ((b[1] - a[1]) * k) / d,
      ];
      for (let k = 1; k < d - 3; k += 9)
        line(at(k), at(k + 3), 1.26, 0.62, 0.09, "#f3e4b5");
      add(...a, 0.35, width, width, 0.87, "#777973", round);
    }
  }
  for (const ps of [
    [
      [99, 260],
      [230, 260],
    ],
    [
      [100, 520],
      [240, 520],
    ],
    [
      [480, 520],
      [666, 520],
    ],
    [
      [110, 165],
      [250, 165],
    ],
    [
      [480, 170],
      [480, 342],
    ],
    [
      [110, 220],
      [315, 220],
    ],
    [
      [349, 256],
      [390, 256],
    ],
    [
      [445, 256],
      [559, 256],
    ],
    [
      [577, 136],
      [577, 260],
    ],
  ] as Pt[][])
    road(ps, 6);
  const routes = Object.entries(paths).slice(0, -1);
  for (const [, ps] of routes) road(ps, 11);
  for (const x of [360, 480, 577]) {
    const z = river(x);
    for (let j = -1; j <= 1; j++) {
      add(x, z + j * 21, -8, 13, 4, 8, "#ae9777");
    }
    for (const dx of [-6, 6]) add(x + dx, z, 1, 1, 73, 1.45, "#dfc292");
  }
  for (let z = 113; z < 607; z += 5) add(615, z, 0, 12, 2, 0.9, "#876d54");
  for (const x of [612, 618]) add(x, 360, 0.85, 1, 498, 0.5, "#5c554d");
  for (let j = 0; j < 6; j++) {
    add(615, 330 + j * 19, 1.4, 9, 17, 6, "#9d4a34");
    add(615, 330 + j * 19, 7.4, 9, 17, 1, "#e1c69e");
  }
  // Shade avenues, parks and the station plaza
  for (const [x, z, w, d] of [
    [300, 233, 53, 18],
    [513, 241, 39, 49],
    [525, 421, 61, 34],
    [279, 560, 14, 45],
    [323, 302, 22, 52],
    [181, 363, 79, 12],
    [386, 571, 22, 41],
    [530, 183, 22, 16],
  ]) {
    add(x, z, 0.1, w, d, 0.25, "#a0b475");
    for (let i = 0; i < Math.floor((w * d) / 82); i++)
      plant(
        x + (rand() - 0.5) * w,
        z + (rand() - 0.5) * d,
        rand() * 0.6 + 0.65,
      );
  }
  for (let i = 0; i < 15; i++) {
    plant(349, 177 + i * 10, 0.76);
    plant(469, 177 + i * 10, 0.7);
    plant(587, 286 + i * 8, 0.68);
  }
  for (let i = 0; i < 9; i++) {
    plant(270 + i * 10, 532, 0.7);
    plant(501 + i * 9, 355, 0.72);
  }
  for (let j = 0; j < 8; j++) {
    add(627, 246 + j * 14, 0, 14, 13, 6, "#cd9169");
    add(627, 246 + j * 14, 6, 16, 14, 3, "#897565", spire);
  }
  for (const b of [box, tree, round, spire]) {
    const mesh = new T.InstancedMesh(
      b.geo,
      new T.MeshStandardMaterial({ roughness: 0.94, flatShading: true }),
      b.matrices.length,
    );
    b.matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, b.colors[i]);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return { group, box, waterways };
}
function start(el: HTMLDivElement, p: Props) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  el.prepend(renderer.domElement);
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  const sun = new T.DirectionalLight(0xffedd7, 2.45);
  sun.position.set(120, 570, 710);
  sun.target.position.set(390, 0, 360);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -475,
    right: 475,
    top: 475,
    bottom: -475,
    far: 1500,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.55;
  scene.add(sun, sun.target, new T.HemisphereLight(0xfff9ed, 0xbab6c8, 1.85));
  const { group, box, waterways } = model(!!p.hero);
  scene.add(group);
  const canvas = renderer.domElement;
  const reduced = canvas
    .getContext("webgl2")
    ?.getExtension("WEBGL_debug_renderer_info");
  if (
    reduced &&
    /swiftshader|llvmpipe/i.test(
      renderer.getContext().getParameter(reduced.UNMASKED_RENDERER_WEBGL),
    )
  ) {
    renderer.setPixelRatio(0.9);
    sun.shadow.mapSize.set(1024, 1024);
  }
  const controls = new OrbitControls(cam, renderer.domElement);
  controls.minZoom = 0.7;
  controls.maxZoom = 4;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = 1.32;
  controls.enableDamping = true;
  controls.enableZoom = !p.hero;
  controls.enablePan = !p.hero;
  let zoom = 1,
    target = new V(),
    flight = true,
    frame = 0,
    prev = "",
    s = p.snap;
  function camera(key: string, instant = false) {
    const pt =
      key === "W1"
        ? [414, 325]
        : key === "Site A"
          ? [250, 390]
          : key === "Site B"
            ? [610, 410]
            : centers[+key[1] - 1] || [390, 360];
    target.set(pt[0], 0, pt[1]);
    zoom = key === "City" ? 1 : 1.94;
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
  camera(p.camera, true);
  const ro = new ResizeObserver(() => {
    const w = el.clientWidth || 1,
      h = el.clientHeight || 1;
    renderer.setSize(w, h);
    const a = Math.max((p.hero ? 810 : 842) / w, (p.hero ? 522 : 567) / h) / 2;
    cam.left = -a * w;
    cam.right = a * w;
    cam.top = a * h;
    cam.bottom = -a * h;
    cam.updateProjectionMatrix();
  });
  ro.observe(el);
  const mesh = group.children[1] as T.InstancedMesh;
  const bridge = new T.Group(),
    blocked = new T.Group();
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
  const flood = block(scene, 250, 166, 0, 257, 90, 1, "#439ac5", 0.68);
  const wet = new Float32Array(900 * 3);
  for (let i = 0; i < wet.length; i += 3) {
    wet[i] = 100 + Math.random() * 580;
    wet[i + 1] = Math.random() * 200;
    wet[i + 2] = 112 + Math.random() * 492;
  }
  const drops = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.BufferAttribute(wet, 3),
    ),
    new T.PointsMaterial({ color: "#5a97c4", size: 2 }),
  );
  scene.add(drops);
  for (const z of [367, 390, 413])
    block(bridge, 253, z, -3, 18, 5, 10, "#c4ac8a");
  const moving = Object.entries(paths).map(([id, ps]) => {
    const a = id === "e_w3_w2",
      g = a ? bridge : scene;
    const curve = new T.CatmullRomCurve3(
      ps.map(([x, z]) => new V(x, a ? 3 : 1.65, z)),
      false,
      "catmullrom",
      0.14,
    );
    if (a) {
      const deck = new T.Mesh(
        new T.TubeGeometry(curve, 60, 10, 4, false),
        new T.MeshStandardMaterial({ color: "#657473" }),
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
        g.add(
          new T.Mesh(
            new T.TubeGeometry(rail, 48, 0.8, 5),
            new T.MeshStandardMaterial({ color: "#f8e2bd" }),
          ),
        );
      }
    }
    const track = new T.Mesh(
      new T.TubeGeometry(curve, 48, a ? 2.5 : 1, 5),
      new T.MeshBasicMaterial({ transparent: true, opacity: a ? 0.88 : 0.66 }),
    );
    g.add(track);
    if (a) {
      track.scale.y = 0.24;
      track.position.y = 2.65;
    }
    const cars = Array.from({ length: a ? 5 : 7 }, (_, j) => {
      const car = new T.Group();
      block(
        car,
        0,
        0,
        1.6,
        3,
        j % 3 ? 6 : 10,
        3,
        ["#faf2d8", "#b95e2e", "#e8ad42", "#416171"][j % 4],
      );
      block(car, 0, 2, 3, 2.9, 2.8, 1.3, "#dfe7db");
      g.add(car);
      return car;
    });
    return { id, curve, track, cars, progress: 0, a, speed: 0 };
  });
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
  s.agencyClashPolygons.slice(0, 2).forEach(({ polygonMeters: q }) => {
    const [x, z] = q[0],
      [u, v] = q[2];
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
  function update(props: Props) {
    s = props.snap;
    if (prev !== props.camera) {
      camera(props.camera);
      prev = props.camera;
    }
    bridge.visible = s.bridges.siteA !== "hidden";
    blocked.visible = s.bridges.siteB === "clash_rejected" || prev === "Site B";
    flood.visible = drops.visible = rain(s);
    const tint = s.wards.map((w) => new T.Color(color(w.choroplethIntensity)));
    box.ward.forEach((j, i) => {
      if (j < 0) return;
      const m = box.matrices[i].clone(),
        w = s.wards[j];
      m.elements[5] *=
        1 + 0.035 * (w.gdpGrowthScale - 1) + 0.015 * w.populationDensityNorm;
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(
        i,
        box.colors[i]
          .clone()
          .lerp(
            tint[j],
            p.hero ? 0 : s.activeLens === "traffic" ? 0.055 : 0.53,
          ),
      );
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    for (const m of moving) {
      const e = s.edges.find((e) => e.id === m.id);
      m.speed = e?.freightFlowSpeed ?? 0;
      m.track.visible = m.a || (!p.hero && s.activeLens === "traffic");
      m.track.material.color.set(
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
      m.cars.forEach((c) => (c.visible = !!e));
    }
    renderer.shadowMap.needsUpdate = true;
  }
  update(p);
  const labels = Array.from(el.querySelectorAll<HTMLElement>(".pin"));
  let last = performance.now();

  function draw(t: number) {
    frame = requestAnimationFrame(draw);
    if (document.hidden) return;
    const dt = Math.max(0, Math.min(0.1, (t - last) / 1000));
    last = t;
    if (flight) {
      const a = 1 - Math.exp(-dt * 5),
        diff = target.clone().sub(controls.target).multiplyScalar(a);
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
    for (const m of moving) {
      m.progress += dt * m.speed * 0.089;
      m.cars.forEach((car, j) => {
        if (!car.visible) return;
        const u = Math.max(0, (m.progress + j / m.cars.length) % 1),
          dir = m.curve.getTangentAt(u);
        car.position.copy(m.curve.getPointAt(u));
        car.position.y += m.a ? 0.35 : 0;
        car.rotation.y = Math.atan2(dir.x, dir.z);
        car.translateX(2.6);
      });
    }
    waterways.position.y = -6 + 0.34 * Math.sin(t * 0.002);
    const vertices = waterways.geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++)
      vertices.setY(
        i,
        0.56 *
          Math.sin(
            vertices.getX(i) * 0.2 + t * 0.0017 + vertices.getZ(i) * 0.16,
          ),
      );
    vertices.needsUpdate = true;
    waterways.geometry.computeVertexNormals();
    if (drops.visible) {
      for (let j = 1; j < wet.length; j += 3)
        wet[j] = (wet[j] + 200 - dt * 130) % 200;
      drops.geometry.attributes.position.needsUpdate = true;
      flood.position.y =
        2 + s.wards[4].floodWaterHeightM * 3 + Math.sin(t * 0.004);
    }
    labels.forEach((node, i) => {
      const [x, z] = [
          [414, 325],
          [192, 266],
          [214, 526],
          [445, 490],
          [239, 148],
          [570, 231],
          [250, 390],
          [610, 410],
        ][i],
        v = new V(x, i === 6 ? 16 : 36, z).project(cam);
      node.style.left = (v.x + 1) * 50 + "%";
      node.style.top = (1 - v.y) * 50 + "%";
      node.hidden =
        i === 6
          ? p.hero || !bridge.visible
          : i === 7
            ? !blocked.visible
            : p.hero || (cam.zoom > 1.4 && prev !== "W" + (i + 1));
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
          0.7,
          4,
        );
        cam.updateProjectionMatrix();
      }
    },
    dispose() {
      cancelAnimationFrame(frame);
      ro.disconnect();
      controls.dispose();
      scene.traverse((m) => {
        if (m instanceof T.Mesh || m instanceof T.Points) {
          m.geometry.dispose();
          m.material.dispose();
          if (m instanceof T.InstancedMesh) m.dispose();
        }
      });
      sun.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
export default function CityCanvas3D(p: Props) {
  const host = useRef<HTMLDivElement>(null),
    api = useRef<ReturnType<typeof start> | null>(null),
    [fail, F] = useState(false);
  useEffect(() => {
    try {
      api.current = start(host.current!, p);
    } catch {
      F(true);
    }
    return () => api.current?.dispose();
  }, []);
  useEffect(() => api.current?.update(p), [p.snap, p.camera]);
  if (fail) return <Fallback {...p} />;
  return (
    <div className="scene" ref={host}>
      {names.map((n, i) => (
        <span hidden key={n} className="pin">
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
