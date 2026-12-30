import * as T from "three";

export interface TunnelPortalPalette {
  stone: string;
  trim: string;
  roof: string;
  interior: string;
}

export interface ClippedTrainHandle {
  update: (tSec: number) => void;
}

const PORTAL_DEPTH = 22;

/**
 * Adds two covered architectural railway tunnel portals strictly INSIDE
 * the square map plinth along x = 615 at [railStart, railEnd], and returns
 * a per-frame updater that smoothly clips & hides train cars before they
 * ever approach either portal back wall or exit the map boundary.
 */
export function buildClippedRailway(
  parent: T.Group,
  x: number,
  railStart: number,
  railEnd: number,
  cars: T.Object3D[],
  carLen: number,
  carSpacing: number,
  speed: number,
  palette: TunnelPortalPalette,
): ClippedTrainHandle {
  const portalMat = new T.MeshStandardMaterial({
    color: palette.stone,
    roughness: 0.85,
  });
  const trimMat = new T.MeshStandardMaterial({
    color: palette.trim,
    roughness: 0.72,
  });
  const roofMat = new T.MeshStandardMaterial({
    color: palette.roof,
    roughness: 0.65,
  });
  const interiorMat = new T.MeshStandardMaterial({
    color: palette.interior,
    roughness: 0.98,
  });

  const makePortal = (zEdge: number, inwardDir: 1 | -1) => {
    const portal = new T.Group();
    const zCenter = zEdge + inwardDir * (PORTAL_DEPTH / 2);

    // Side masonry walls
    const wallGeo = new T.BoxGeometry(3.4, 13.5, PORTAL_DEPTH);
    for (const side of [-1, 1]) {
      const wall = new T.Mesh(wallGeo, portalMat);
      wall.position.set(side * 7.6, 6.75, 0);
      wall.castShadow = true;
      wall.receiveShadow = true;
      portal.add(wall);
    }

    // Top lintel slab & overhanging terracotta/emerald depot roof
    const lintel = new T.Mesh(
      new T.BoxGeometry(19.2, 3.2, PORTAL_DEPTH + 1),
      trimMat,
    );
    lintel.position.set(0, 13.8, 0);
    lintel.castShadow = true;
    portal.add(lintel);

    const roof = new T.Mesh(
      new T.BoxGeometry(22.4, 2.1, PORTAL_DEPTH + 2.4),
      roofMat,
    );
    roof.position.set(0, 16.0, 0);
    roof.castShadow = true;
    portal.add(roof);

    // Subtle coping cap on the outer plinth edge so nothing peeks behind
    const backCap = new T.Mesh(
      new T.BoxGeometry(18.6, 13.5, 2.2),
      portalMat,
    );
    backCap.position.set(0, 6.75, -inwardDir * (PORTAL_DEPTH / 2 - 1.1));
    portal.add(backCap);

    // Dark recessed tunnel mouth interior plane
    const cavity = new T.Mesh(
      new T.BoxGeometry(11.8, 11.4, PORTAL_DEPTH - 2.6),
      interiorMat,
    );
    cavity.position.set(0, 5.7, inwardDir * 0.4);
    portal.add(cavity);

    portal.position.set(x, 0, zCenter);
    parent.add(portal);
  };

  makePortal(railStart, 1);
  makePortal(railEnd, -1);

  const trainGroup = new T.Group();
  trainGroup.position.set(x, 0, 0);
  cars.forEach((car) => trainGroup.add(car));
  parent.add(trainGroup);

  // Strict visible corridor between inner portal mouths (with safe margin)
  const visibleMin = railStart + PORTAL_DEPTH - 3;
  const visibleMax = railEnd - PORTAL_DEPTH + 3;
  const totalTrainLen = cars.length * carSpacing;
  const cycleSpan = visibleMax - visibleMin + totalTrainLen + 80;
  const halfCar = carLen * 0.5;

  return {
    update(tSec: number) {
      const headZ = visibleMin - totalTrainLen + ((tSec * speed) % cycleSpan);
      for (let j = 0; j < cars.length; j++) {
        const car = cars[j];
        const centerZ = headZ + j * carSpacing;
        const carStart = centerZ - halfCar;
        const carEnd = centerZ + halfCar;

        // Completely outside the tunnel-to-tunnel span: hide cleanly
        if (carEnd <= visibleMin || carStart >= visibleMax) {
          car.visible = false;
          continue;
        }

        // Clip smoothly at portal mouths so zero geometry pokes behind either depot
        const clippedStart = Math.max(carStart, visibleMin);
        const clippedEnd = Math.min(carEnd, visibleMax);
        const clippedLen = clippedEnd - clippedStart;
        if (clippedLen <= 0.6) {
          car.visible = false;
          continue;
        }

        car.visible = true;
        car.position.z = (clippedStart + clippedEnd) * 0.5;
        car.scale.z = clippedLen / carLen;
      }
    },
  };
}
