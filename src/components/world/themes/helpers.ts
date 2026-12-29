import * as T from "three";
import type { Pt } from "../plan";
import type { Batch } from "./types";

export function makeSeededRand(initialSeed: number) {
  let seed = initialSeed >>> 0;
  return () => {
    seed = Math.imul(seed, 16807) >>> 0;
    return seed / 4294967296;
  };
}

export function createBatch(
  geo: T.BufferGeometry,
  opts: Pick<Batch, "roughness" | "metalness" | "flatShading" | "isDetail"> = {},
): Batch {
  return {
    geo,
    matrices: [],
    colors: [],
    ward: [],
    ...opts,
  };
}

export function createBuilder(seed: number) {
  const rand = makeSeededRand(seed);
  const pick = <A,>(a: A[]): A => a[Math.floor(rand() * a.length)];
  const o = new T.Object3D();

  const box = createBatch(new T.BoxGeometry());
  const round = createBatch(new T.CylinderGeometry(0.5, 0.5, 1, 12));
  const tree = createBatch(new T.DodecahedronGeometry(0.5));
  const spire = createBatch(
    new T.ConeGeometry(0.72, 1, 4).rotateY(Math.PI / 4),
  );
  const detailBox = createBatch(new T.BoxGeometry(), { isDetail: true });
  const detailRound = createBatch(new T.CylinderGeometry(0.5, 0.5, 1, 10), {
    isDetail: true,
  });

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
    rotX = 0,
    rotZ = 0,
  ) {
    o.position.set(x, y + h / 2, z);
    o.scale.set(w, h, d);
    o.rotation.set(rotX, angle, rotZ);
    o.updateMatrix();
    b.matrices.push(o.matrix.clone());
    b.colors.push(new T.Color(c));
    b.ward.push(ward);
  }

  function line(
    a: Pt,
    b: Pt,
    y: number,
    w: number,
    h: number,
    c: string,
    targetBatch = box,
  ) {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    add(
      a[0] + dx / 2,
      a[1] + dz / 2,
      y,
      w,
      Math.hypot(dx, dz) + 0.3,
      h,
      c,
      targetBatch,
      Math.atan2(dx, dz),
    );
  }

  function road(ps: Pt[], width: number, curbColor = "#eee1cb", asphaltColor = "#777973", dashColor = "#f3e4b5") {
    for (let i = 1; i < ps.length; i++) {
      const a = ps[i - 1];
      const b = ps[i];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d < 0.01) continue;
      line(a, b, 0.3, width + 3, 0.52, curbColor);
      line(a, b, 0.84, width, 0.4, asphaltColor);
      const at = (k: number): Pt => [
        a[0] + ((b[0] - a[0]) * k) / d,
        a[1] + ((b[1] - a[1]) * k) / d,
      ];
      for (let k = 1; k < d - 3; k += 9)
        line(at(k), at(k + 3), 1.26, 0.62, 0.09, dashColor);
      add(a[0], a[1], 0.35, width, width, 0.87, asphaltColor, round);
    }
  }

  function flushBatches(
    group: T.Group,
    batches: Batch[],
    detailObjects: T.Object3D[],
  ) {
    const meshes: Array<{ mesh: T.InstancedMesh; batch: Batch }> = [];
    for (const b of batches) {
      if (b.matrices.length === 0) {
        b.geo.dispose();
        continue;
      }
      const mat = new T.MeshStandardMaterial({
        roughness: b.roughness ?? 0.94,
        metalness: b.metalness ?? 0,
        flatShading: b.flatShading ?? true,
      });
      const mesh = new T.InstancedMesh(b.geo, mat, b.matrices.length);
      b.matrices.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, b.colors[i]);
      });
      mesh.castShadow = !b.isDetail;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      group.add(mesh);
      if (b.isDetail) detailObjects.push(mesh);
      meshes.push({ mesh, batch: b });
    }
    return meshes;
  }

  return {
    rand,
    pick,
    box,
    round,
    tree,
    spire,
    detailBox,
    detailRound,
    add,
    line,
    road,
    flushBatches,
  };
}
