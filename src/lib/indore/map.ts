import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { model, palette, street } from "./model";
import type { City, Point } from "./geo";
import { snap, type Graph } from "./network";
import type { Result } from "./traffic";

export type View = {
  points: number[];
  traffic?: Result;
  labels: boolean;
  picking: boolean;
};
export function createMap(
  host: HTMLDivElement,
  city: City,
  g: Graph,
  pick: (id: number) => void,
) {
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d")!;
  let renderer: T.WebGLRenderer | undefined;
  try {
    renderer = new T.WebGLRenderer({ antialias: true });
  } catch {
    /* Canvas fallback */
  }
  const world = renderer && model(city);
  if (renderer) host.append(renderer.domElement);
  host.append(canvas);
  const camera = new T.PerspectiveCamera(43, 1, 1, 120000);
  const controls = new OrbitControls(camera, canvas);
  controls.screenSpacePanning = false;
  controls.mouseButtons.LEFT = T.MOUSE.PAN;
  controls.mouseButtons.RIGHT = T.MOUSE.ROTATE;
  controls.touches.ONE = T.TOUCH.PAN;
  controls.touches.TWO = T.TOUCH.DOLLY_ROTATE;
  controls.minDistance = 80;
  controls.maxDistance = 80000;
  controls.maxPolarAngle = renderer ? 1.27 : 0.0001;
  const names = [
    "Gandhi Hall",
    "Gopal Mandir",
    "Central Mall",
    "Bada Ganapati Temple",
    "Indore Junction Platform 5/6",
    "Central Library",
    "Tata industry",
    "Rajwada Square",
    "Bhawarkuwa Road",
    "Kanh River",
    "Jawahar Marg",
    "Sapna Sangeeta Road",
    "Rajkumar Bridge",
    "Shastri Flyover",
    "Gandhi Pratima Square",
  ];
  const labels = new Map<string, Point>();
  for (const a of city.areas)
    if (a.name && names.includes(a.name)) labels.set(a.name, a.rings[0][0]);
  for (const w of city.ways)
    if (names.includes(w.t.name) && !labels.has(w.t.name))
      labels.set(w.t.name, w.path[Math.floor(w.path.length / 2)]);
  let w = 1,
    h = 1,
    frame = 0,
    state: View = { points: [], labels: true, picking: false };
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
  function draw() {
    frame = 0;
    camera.updateMatrixWorld();
    ctx.clearRect(0, 0, w, h);
    const range = controls.getDistance();
    if (renderer && world) {
      world.walls.visible = range < 5500;
      renderer.render(world.scene, camera);
    } else {
      ctx.fillStyle = "#d8dfd9";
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
    }
    ctx.lineCap = "round";
    if (state.traffic) {
      const { flow, vc } = state.traffic;
      for (let tier = 0; tier < 3; tier++) {
        ctx.beginPath();
        g.edges.forEach((e, i) => {
          if (!flow[i] || (vc[i] >= 1 ? 2 : vc[i] >= 0.7 ? 1 : 0) !== tier)
            return;
          const a = screen(g.points[e.from]),
            b = screen(g.points[e.to]);
          if (a.every(Number.isFinite) && b.every(Number.isFinite)) {
            ctx.moveTo(...a);
            ctx.lineTo(...b);
          }
        });
        ctx.lineWidth = tier + 2;
        ctx.strokeStyle = ["#168474", "#e09b21", "#d14d38"][tier];
        ctx.stroke();
      }
    }
    ctx.textAlign = "center";
    ctx.font = "600 12px Arial";
    const used: Point[] = [];
    if (state.labels)
      for (const [name, p] of labels) {
        const [x, y] = screen(p, 8);
        if (
          vector.z > 1 ||
          x < 45 ||
          x > w - 45 ||
          y < 18 ||
          y > h - 18 ||
          used.some(([u, v]) => Math.abs(u - x) < 150 && Math.abs(v - y) < 28)
        )
          continue;
        used.push([x, y]);
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#ffffffec";
        ctx.strokeText(name, x, y);
        ctx.fillStyle = "#243c42";
        ctx.fillText(name, x, y);
      }
    const path = state.points.map((i) => g.points[i]);
    if (path.length === 2) {
      line(path, "white", 8);
      line(path, "#5842bd", 5);
    }
    path.forEach((p, i) => {
      const [x, y] = screen(p);
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fillStyle = "#5842bd";
      ctx.fill();
      ctx.fillStyle = "white";
      ctx.fillText(i ? "B" : "A", x, y + 4);
    });
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  controls.addEventListener("change", schedule);
  function view(mode: "Plan" | "3D" | "Reset" | string) {
    const reset = mode === "Reset";
    const focus = labels.get(mode);
    if (reset) controls.target.set(0, 0, 0);
    if (focus) controls.target.set(focus[0], 0, focus[1]);
    const d = focus ? 750 : reset ? 3400 : controls.getDistance();
    camera.position
      .set(0, 1, mode === "Plan" || !renderer ? 0 : 0.77)
      .normalize()
      .multiplyScalar(d)
      .add(controls.target);
    controls.update();
    schedule();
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
    schedule();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  view("Reset");
  let down: Point = [0, 0];
  canvas.onpointerdown = (e) => {
    down = [e.clientX, e.clientY];
  };
  canvas.onclick = (e) => {
    if (
      !state.picking ||
      Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5
    )
      return;
    const ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2((e.offsetX / w) * 2 - 1, 1 - (e.offsetY / h) * 2),
      camera,
    );
    const hit = ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0)),
      new T.Vector3(),
    );
    pick(hit ? snap(g, [hit.x, hit.z]) : -1);
  };
  return {
    view,
    places: [...labels.keys()],
    fallback: !renderer,
    update(next: View) {
      state = next;
      canvas.style.cursor = state.picking ? "crosshair" : "grab";
      schedule();
    },
    dispose() {
      observer.disconnect();
      controls.dispose();
      cancelAnimationFrame(frame);
      world?.dispose();
      renderer?.dispose();
      host.replaceChildren();
    },
  };
}
