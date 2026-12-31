import * as T from "three";
import {
  utility,
  elevated,
  type InfrastructureConfig,
  type InfrastructureConstructionType as Kind,
  type InfrastructureGeometry,
} from "./constructionTypes";

export function disposeGeometry(
  root: T.Group,
  pool?: Map<string, T.MeshStandardMaterial>,
) {
  root.removeFromParent();
  const materials = new Set<T.Material>();
  root.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      if (o instanceof T.InstancedMesh) o.dispose();
      materials.add(o.material);
    }
  });
  materials.forEach((m) => {
    if (pool && m.userData.poolKey) {
      if (--m.userData.owners > 0) return;
      pool.delete(m.userData.poolKey);
    }
    m.dispose();
  });
}

// Sweep a closed rectangular section in the horizontal normal frame.
// The top edge stays on the same 3D samples used for traffic.
export function generateBridgeGeometry(
  line: T.Vector3[],
  supports: T.Vector3[],
  c: InfrastructureConfig,
  type: Kind,
  preview?: boolean,
): InfrastructureGeometry {
  const root = new T.Group(),
    details = new T.Group();
  const piers: T.Mesh[] = [],
    guardrails: T.Mesh[] = [],
    ramps: T.Mesh[] = [];
  const underground = utility(type);
  const material = (color: number) => {
    const m = new T.MeshStandardMaterial({
      color: preview === undefined ? color : preview ? 0x16be70 : 0xed3939,
      side: T.DoubleSide,
      roughness: 0.84,
      depthTest: !underground,
      depthWrite: !underground,
      transparent: underground,
      opacity: underground ? 0.9 : 1,
    });
    m.userData.finalColor = color;
    return m;
  };
  const normals = line.map((p, i) => {
    const d = (line[i + 1] ?? p).clone().sub(line[i - 1] ?? p);
    return new T.Vector3(d.z, 0, -d.x).normalize();
  });
  function sweep(
    offset: number,
    width: number,
    high: number,
    low: number,
    mat: T.Material,
    from = 0,
    to = line.length - 1,
  ) {
    const pos: number[] = [],
      indices: number[] = [];
    for (let i = from; i <= to; i++) {
      const p = line[i],
        n = normals[i],
        k = pos.length / 3;
      for (const [s, y] of [
        [-1, high],
        [1, high],
        [1, low],
        [-1, low],
      ]) {
        const w = offset + (s * width) / 2;
        pos.push(p.x + n.x * w, p.y + y, p.z + n.z * w);
      }
      if (i > from)
        for (let j = 0; j < 4; j++) {
          const a = k + j,
            b = k + ((j + 1) % 4);
          indices.push(a - 4, b - 4, a, a, b - 4, b);
        }
    }
    const end = pos.length / 3 - 4;
    indices.push(
      0,
      1,
      2,
      0,
      2,
      3,
      end,
      end + 2,
      end + 1,
      end,
      end + 3,
      end + 2,
    );
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return new T.Mesh(geo, mat);
  }
  const surface = material(
    underground
      ? type === "pipeline"
        ? 0x148ad4
        : 0xae7326
      : { concrete: 0x848788, steel: 0x506575, asphalt: 0x45494d }[c.material],
  );
  let deck: T.Mesh;
  if (underground) {
    deck = new T.Mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(line),
        line.length,
        c.width / 2,
        8,
        false,
      ),
      surface,
    );
    deck.renderOrder = 100;
  } else if (elevated(type)) {
    const peak = Math.max(...line.map((p) => p.y));
    const a = line.findIndex((p) => p.y >= peak - 0.001),
      b =
        line.length -
        1 -
        line
          .slice()
          .reverse()
          .findIndex((p) => p.y >= peak - 0.001);
    deck = sweep(0, c.width, 0, -0.55, surface, a, b);
    ramps.push(
      sweep(0, c.width, 0, -0.55, surface, 0, a),
      sweep(0, c.width, 0, -0.55, surface, b),
    );
    root.add(...ramps);
  } else deck = sweep(0, c.width, 0, -0.58, surface);
  root.add(deck);
  if (supports.length) {
    const posts = new T.InstancedMesh(
      new T.CylinderGeometry(0.82, 1.05, 1, 10),
      material(0xb8b1a2),
      supports.length,
    );
    supports.forEach((p, i) => {
      const height = p.y - 0.45;
      posts.setMatrixAt(
        i,
        new T.Matrix4()
          .makeScale(1, height, 1)
          .setPosition(p.x, height / 2 - 0.08, p.z),
      );
    });
    piers.push(posts);
    root.add(posts);
  }
  if (c.includeGuardrails && !underground) {
    const rail = material(0xd8d3bf);
    // Leave shared approaches unobstructed where the deck meets existing traffic.
    const first = Math.max(
      0,
      line.findIndex((p) => p.y > line[0].y + 0.12),
    );
    const last =
      line.length -
      1 -
      Math.max(
        0,
        line
          .slice()
          .reverse()
          .findIndex((p) => p.y > line.at(-1)!.y + 0.12),
      );
    for (const side of [-1, 1]) {
      const mesh = sweep(
        side * (c.width / 2 - 0.1),
        0.18,
        0.9,
        0,
        rail,
        first,
        last,
      );
      guardrails.push(mesh);
      details.add(mesh);
    }
  }
  if (!underground && type !== "footbridge") {
    const paint = material(0xfaf1d3);
    for (let i = 1; i < c.lanes; i++)
      details.add(sweep((i - c.lanes / 2) * 3.5, 0.14, 0.025, 0.01, paint));
    for (const side of [-1, 1])
      details.add(sweep(side * (c.width / 2 - 0.32), 0.1, 0.025, 0.01, paint));
  }
  if (type === "footbridge") {
    const count = Math.ceil(c.elevation / 0.18);
    const stairs = new T.InstancedMesh(
      new T.BoxGeometry(1, 1, 1),
      surface,
      count * 2,
    );
    for (const side of [0, 1]) {
      const points = side ? line.slice().reverse() : line;
      for (let j = 0; j < count; j++) {
        const u = (j * c.elevation) / count;
        const k = Math.max(
          1,
          points.findIndex((p) => p.y > points[0].y + u),
        );
        const a = points[k - 1],
          b = points[k],
          t = (points[0].y + u - a.y) / (b.y - a.y || 1);
        const p = a.clone().lerp(b, t);
        const obj = new T.Object3D();
        obj.position.copy(p);
        obj.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
        obj.scale.set(c.width, 0.32, 0.48);
        obj.updateMatrix();
        stairs.setMatrixAt(side * count + j, obj.matrix);
      }
    }
    details.add(stairs);
  }
  root.add(details);
  const bounds = new T.Box3().setFromObject(root);
  return {
    root,
    deck,
    ramps,
    piers,
    supports,
    guardrails,
    markers: [details],
    bounds,
    centerline: line,
  };
}
