import * as T from "three";
import type { Area } from "./geo";
import type { IndoreWardDef } from "./wards";

// Enhanced building detail generation for close-up realism

export type BuildingDetailLevel = "overview" | "medium" | "detailed" | "extreme";

export interface DetailedBuildingGeometry {
  roofDetails: T.Group;
  balconies: T.Group;
  windows: T.Group;
  entrance: T.Group;
  floorSlabs: T.Group;
}

function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function calculateBuildingCenter(rings: number[][][]): [number, number] {
  const pts = rings[0];
  let sumX = 0, sumZ = 0;
  for (const [x, z] of pts) {
    sumX += x;
    sumZ += z;
  }
  return [sumX / pts.length, sumZ / pts.length];
}

function calculateBuildingArea(rings: number[][][]): number {
  const pts = rings[0];
  let area = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    area += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
  }
  return Math.abs(area) / 2;
}

/**
 * Generate rooftop details based on building type and ward character
 */
export function createRooftopDetails(
  area: Area,
  wardDef: IndoreWardDef,
  detailLevel: BuildingDetailLevel,
): T.Group {
  const group = new T.Group();
  
  if (detailLevel === "overview") return group;
  
  const [centerX, centerZ] = calculateBuildingCenter(area.rings);
  const buildingArea = calculateBuildingArea(area.rings);
  const seed = Math.round(centerX * 1000 + centerZ * 1000);
  const rand = seededRandom(seed);
  const height = area.height;
  
  // Skip rooftop details for very small buildings
  if (buildingArea < 25 || height < 4) return group;
  
  const isResidential = wardDef.character === "residential" || wardDef.character === "riverside";
  const isCommercial = wardDef.character === "bazaar";
  const isIndustrial = wardDef.character === "industrial" || wardDef.character === "logistics";
  const isInstitutional = wardDef.character === "university";
  
  // Water tanks (very common on Indian rooftops)
  if (isResidential || isCommercial) {
    const tankCount = buildingArea > 100 ? (rand() > 0.5 ? 2 : 1) : 1;
    for (let i = 0; i < tankCount; i++) {
      const tankGeom = new T.CylinderGeometry(1.2, 1.4, 1.8, 8);
      const tankMat = new T.MeshStandardMaterial({
        color: rand() > 0.6 ? 0x2a3842 : 0xf8e8d0,
        roughness: 0.7,
        metalness: 0.1,
      });
      const tank = new T.Mesh(tankGeom, tankMat);
      
      const offsetX = (rand() - 0.5) * Math.min(10, Math.sqrt(buildingArea) * 0.3);
      const offsetZ = (rand() - 0.5) * Math.min(10, Math.sqrt(buildingArea) * 0.3);
      
      tank.position.set(centerX + offsetX, height + 1.3, centerZ + offsetZ);
      tank.castShadow = true;
      group.add(tank);
      
      // Tank stand
      if (detailLevel === "detailed" || detailLevel === "extreme") {
        const standGeom = new T.CylinderGeometry(0.15, 0.15, 1.2, 4);
        const standMat = new T.MeshStandardMaterial({
          color: 0x686868,
          roughness: 0.8,
        });
        for (let j = 0; j < 4; j++) {
          const angle = (j * Math.PI) / 2;
          const stand = new T.Mesh(standGeom, standMat);
          stand.position.set(
            centerX + offsetX + Math.cos(angle) * 1.1,
            height + 0.6,
            centerZ + offsetZ + Math.sin(angle) * 1.1
          );
          group.add(stand);
        }
      }
    }
  }
  
  // Staircase enclosures (common on flat roofs)
  if ((isResidential || isCommercial) && buildingArea > 60 && height > 8) {
    const stairWidth = 2.5;
    const stairDepth = 2.0;
    const stairHeight = 2.8;
    
    const stairGeom = new T.BoxGeometry(stairWidth, stairHeight, stairDepth);
    const stairMat = new T.MeshStandardMaterial({
      color: 0xd8d0c0,
      roughness: 0.85,
    });
    const staircase = new T.Mesh(stairGeom, stairMat);
    
    // Position near edge
    const edgeOffsetX = (rand() - 0.5) * Math.sqrt(buildingArea) * 0.4;
    const edgeOffsetZ = (rand() - 0.5) * Math.sqrt(buildingArea) * 0.4;
    
    staircase.position.set(
      centerX + edgeOffsetX,
      height + stairHeight / 2,
      centerZ + edgeOffsetZ
    );
    staircase.castShadow = true;
    group.add(staircase);
    
    // Door on staircase
    if (detailLevel === "detailed" || detailLevel === "extreme") {
      const doorGeom = new T.BoxGeometry(1, 2, 0.1);
      const doorMat = new T.MeshStandardMaterial({
        color: 0x4a3828,
        roughness: 0.6,
      });
      const door = new T.Mesh(doorGeom, doorMat);
      door.position.set(
        centerX + edgeOffsetX,
        height + 1,
        centerZ + edgeOffsetZ + stairDepth / 2 + 0.05
      );
      group.add(door);
    }
  }
  
  // Solar panels (increasingly common in India)
  if ((isResidential || isInstitutional || isCommercial) && buildingArea > 80 && rand() > 0.65) {
    const panelCount = Math.floor(rand() * 4) + 2;
    const panelGroup = new T.Group();
    
    const panelGeom = new T.BoxGeometry(1.6, 0.05, 1.0);
    const panelMat = new T.MeshStandardMaterial({
      color: 0x1a2838,
      roughness: 0.3,
      metalness: 0.7,
    });
    
    for (let i = 0; i < panelCount; i++) {
      const panel = new T.Mesh(panelGeom, panelMat);
      panel.rotation.x = -0.3; // Angled for sunlight
      panel.position.set(
        (i % 2) * 2 - 0.5,
        0.3,
        Math.floor(i / 2) * 1.2
      );
      panelGroup.add(panel);
    }
    
    panelGroup.position.set(centerX, height, centerZ);
    group.add(panelGroup);
  }
  
  // AC units (common on commercial and residential buildings)
  if ((isCommercial || isResidential) && height > 6 && buildingArea > 40) {
    const acCount = Math.min(Math.floor(buildingArea / 50), 6);
    for (let i = 0; i < acCount; i++) {
      const acGeom = new T.BoxGeometry(0.8, 0.5, 0.4);
      const acMat = new T.MeshStandardMaterial({
        color: 0xe8e8e8,
        roughness: 0.4,
        metalness: 0.3,
      });
      const ac = new T.Mesh(acGeom, acMat);
      
      ac.position.set(
        centerX + (rand() - 0.5) * Math.sqrt(buildingArea) * 0.5,
        height + 0.3,
        centerZ + (rand() - 0.5) * Math.sqrt(buildingArea) * 0.5
      );
      ac.castShadow = true;
      group.add(ac);
    }
  }
  
  // Industrial equipment (for industrial/logistics buildings)
  if (isIndustrial && buildingArea > 150) {
    // Ventilation shafts
    for (let i = 0; i < 3; i++) {
      const ventGeom = new T.CylinderGeometry(0.6, 0.6, 2.5, 8);
      const ventMat = new T.MeshStandardMaterial({
        color: 0x686868,
        roughness: 0.5,
        metalness: 0.4,
      });
      const vent = new T.Mesh(ventGeom, ventMat);
      vent.position.set(
        centerX + (rand() - 0.5) * Math.sqrt(buildingArea) * 0.4,
        height + 1.25,
        centerZ + (rand() - 0.5) * Math.sqrt(buildingArea) * 0.4
      );
      vent.castShadow = true;
      group.add(vent);
    }
  }
  
  // Parapets and railings (enhanced detail)
  if (detailLevel === "detailed" || detailLevel === "extreme") {
    const rings = area.rings.map((r) => (r.length > 1 ? r.slice(0, -1) : r));
    const outerRing = rings[0];
    
    if (outerRing && outerRing.length >= 3) {
      const parapetHeight = isResidential ? 1.0 : 0.6;
      const parapetThickness = 0.15;
      
      for (let i = 0; i < outerRing.length; i++) {
        const p1 = outerRing[i];
        const p2 = outerRing[(i + 1) % outerRing.length];
        
        const dx = p2[0] - p1[0];
        const dz = p2[1] - p1[1];
        const length = Math.sqrt(dx * dx + dz * dz);
        
        if (length < 0.5) continue;
        
        const parapetGeom = new T.BoxGeometry(length, parapetHeight, parapetThickness);
        const parapetMat = new T.MeshStandardMaterial({
          color: 0xc8c0b0,
          roughness: 0.9,
        });
        const parapet = new T.Mesh(parapetGeom, parapetMat);
        
        parapet.position.set(
          (p1[0] + p2[0]) / 2,
          height + parapetHeight / 2,
          (p1[1] + p2[1]) / 2
        );
        
        parapet.rotation.y = Math.atan2(dx, dz);
        group.add(parapet);
      }
    }
  }
  
  group.position.y = 0;
  return group;
}

/**
 * Generate balcony geometry for residential buildings
 */
export function createBalconies(
  area: Area,
  wardDef: IndoreWardDef,
  detailLevel: BuildingDetailLevel,
): T.Group {
  const group = new T.Group();
  
  if (detailLevel === "overview" || detailLevel === "medium") return group;
  
  const isResidential = wardDef.character === "residential" || wardDef.character === "riverside";
  const height = area.height;
  
  if (!isResidential || height < 8) return group;
  
  const rings = area.rings.map((r) => (r.length > 1 ? r.slice(0, -1) : r));
  const outerRing = rings[0];
  
  if (!outerRing || outerRing.length < 3) return group;
  
  const seed = Math.round(outerRing[0][0] * 1000 + outerRing[0][1] * 1000);
  const rand = seededRandom(seed);
  
  const floors = Math.floor(height / 3);
  const balconyDepth = 1.2;
  const balconyHeight = 0.15;
  const balconySpacing = 3.0;
  
  // Create balconies on suitable walls
  for (let i = 0; i < outerRing.length; i++) {
    const p1 = outerRing[i];
    const p2 = outerRing[(i + 1) % outerRing.length];
    
    const dx = p2[0] - p1[0];
    const dz = p2[1] - p1[1];
    const wallLength = Math.sqrt(dx * dx + dz * dz);
    
    if (wallLength < 4) continue;
    
    // Skip some walls randomly for variation
    if (rand() > 0.7) continue;
    
    const wallNormalX = -dz / wallLength;
    const wallNormalZ = dx / wallLength;
    
    // Add balconies on upper floors
    for (let floor = 2; floor < floors; floor++) {
      const floorY = floor * 3;
      
      // Multiple balconies along the wall
      const balconyCount = Math.floor(wallLength / 4);
      for (let b = 0; b < balconyCount; b++) {
        if (rand() > 0.8) continue; // Some missing for variation
        
        const t = (b + 0.5) / balconyCount;
        const balconyX = p1[0] + dx * t;
        const balconyZ = p1[1] + dz * t;
        
        // Balcony slab
        const slabGeom = new T.BoxGeometry(2.5, balconyHeight, balconyDepth);
        const slabMat = new T.MeshStandardMaterial({
          color: 0xd0c8b8,
          roughness: 0.85,
        });
        const slab = new T.Mesh(slabGeom, slabMat);
        slab.position.set(
          balconyX + wallNormalX * balconyDepth / 2,
          floorY,
          balconyZ + wallNormalZ * balconyDepth / 2
        );
        slab.rotation.y = Math.atan2(dx, dz);
        slab.castShadow = true;
        group.add(slab);
        
        // Balcony railing
        if (detailLevel === "extreme") {
          const railingGeom = new T.BoxGeometry(2.5, 1.0, 0.05);
          const railingMat = new T.MeshStandardMaterial({
            color: 0x4a4a4a,
            roughness: 0.6,
            metalness: 0.3,
          });
          const railing = new T.Mesh(railingGeom, railingMat);
          railing.position.set(
            balconyX + wallNormalX * balconyDepth,
            floorY + 0.5,
            balconyZ + wallNormalZ * balconyDepth
          );
          railing.rotation.y = Math.atan2(dx, dz);
          group.add(railing);
        }
      }
    }
  }
  
  return group;
}

/**
 * Generate window geometry with actual depth
 */
export function createWindowGeometry(
  area: Area,
  wardDef: IndoreWardDef,
  detailLevel: BuildingDetailLevel,
): T.Group {
  const group = new T.Group();
  
  if (detailLevel === "overview") return group;
  
  const height = area.height;
  if (height < 4) return group;
  
  const rings = area.rings.map((r) => (r.length > 1 ? r.slice(0, -1) : r));
  const outerRing = rings[0];
  
  if (!outerRing || outerRing.length < 3) return group;
  
  const seed = Math.round(outerRing[0][0] * 1000 + outerRing[0][1] * 1000);
  const rand = seededRandom(seed);
  
  const floors = Math.floor(height / 3);
  const windowWidth = 1.2;
  const windowHeight = 1.5;
  const windowDepth = 0.15;
  
  const windowGeom = new T.BoxGeometry(windowWidth, windowHeight, windowDepth);
  const windowMat = new T.MeshStandardMaterial({
    color: 0x2a3842,
    roughness: 0.1,
    metalness: 0.6,
    transparent: true,
    opacity: 0.7,
  });
  
  // Add windows to each wall
  for (let i = 0; i < outerRing.length; i++) {
    const p1 = outerRing[i];
    const p2 = outerRing[(i + 1) % outerRing.length];
    
    const dx = p2[0] - p1[0];
    const dz = p2[1] - p1[1];
    const wallLength = Math.sqrt(dx * dx + dz * dz);
    
    if (wallLength < 2) continue;
    
    const wallNormalX = -dz / wallLength;
    const wallNormalZ = dx / wallLength;
    
    // Windows on each floor
    for (let floor = 1; floor < floors; floor++) {
      const floorY = floor * 3 + 1.5;
      
      const windowCount = Math.floor(wallLength / 2.5);
      for (let w = 0; w < windowCount; w++) {
        if (rand() > 0.9) continue; // Occasional missing window
        
        const t = (w + 0.5) / windowCount;
        const windowX = p1[0] + dx * t;
        const windowZ = p1[1] + dz * t;
        
        const window = new T.Mesh(windowGeom, windowMat);
        window.position.set(
          windowX + wallNormalX * windowDepth / 2,
          floorY,
          windowZ + wallNormalZ * windowDepth / 2
        );
        window.rotation.y = Math.atan2(dx, dz);
        
        if (detailLevel === "detailed" || detailLevel === "extreme") {
          window.castShadow = true;
        }
        
        group.add(window);
      }
    }
  }
  
  return group;
}

/**
 * Generate building entrance details
 */
export function createEntranceDetails(
  area: Area,
  wardDef: IndoreWardDef,
  detailLevel: BuildingDetailLevel,
): T.Group {
  const group = new T.Group();
  
  if (detailLevel === "overview" || detailLevel === "medium") return group;
  
  const rings = area.rings.map((r) => (r.length > 1 ? r.slice(0, -1) : r));
  const outerRing = rings[0];
  
  if (!outerRing || outerRing.length < 3) return group;
  
  // Find longest wall for main entrance
  let maxLength = 0;
  let entranceWall = 0;
  
  for (let i = 0; i < outerRing.length; i++) {
    const p1 = outerRing[i];
    const p2 = outerRing[(i + 1) % outerRing.length];
    const dx = p2[0] - p1[0];
    const dz = p2[1] - p1[1];
    const length = Math.sqrt(dx * dx + dz * dz);
    
    if (length > maxLength) {
      maxLength = length;
      entranceWall = i;
    }
  }
  
  if (maxLength < 3) return group;
  
  const p1 = outerRing[entranceWall];
  const p2 = outerRing[(entranceWall + 1) % outerRing.length];
  const dx = p2[0] - p1[0];
  const dz = p2[1] - p1[1];
  const wallLength = Math.sqrt(dx * dx + dz * dz);
  
  const wallNormalX = -dz / wallLength;
  const wallNormalZ = dx / wallLength;
  
  // Door position (center of wall)
  const doorX = (p1[0] + p2[0]) / 2;
  const doorZ = (p1[1] + p2[1]) / 2;
  
  // Main door
  const doorGeom = new T.BoxGeometry(1.5, 2.2, 0.15);
  const doorMat = new T.MeshStandardMaterial({
    color: wardDef.character === "bazaar" ? 0x2a3842 : 0x4a3828,
    roughness: 0.5,
    metalness: 0.1,
  });
  const door = new T.Mesh(doorGeom, doorMat);
  door.position.set(
    doorX + wallNormalX * 0.1,
    1.1,
    doorZ + wallNormalZ * 0.1
  );
  door.rotation.y = Math.atan2(dx, dz);
  door.castShadow = true;
  group.add(door);
  
  // Entrance steps
  if (detailLevel === "extreme") {
    const stepGeom = new T.BoxGeometry(2.5, 0.15, 0.8);
    const stepMat = new T.MeshStandardMaterial({
      color: 0xa8a098,
      roughness: 0.9,
    });
    
    for (let s = 0; s < 3; s++) {
      const step = new T.Mesh(stepGeom, stepMat);
      step.position.set(
        doorX + wallNormalX * (0.4 + s * 0.3),
        0.075 + s * 0.15,
        doorZ + wallNormalZ * (0.4 + s * 0.3)
      );
      step.rotation.y = Math.atan2(dx, dz);
      group.add(step);
    }
    
    // Canopy for commercial buildings
    if (wardDef.character === "bazaar" || wardDef.character === "industrial") {
      const canopyGeom = new T.BoxGeometry(3, 0.1, 1.5);
      const canopyMat = new T.MeshStandardMaterial({
        color: 0xc8c0b0,
        roughness: 0.7,
      });
      const canopy = new T.Mesh(canopyGeom, canopyMat);
      canopy.position.set(
        doorX + wallNormalX * 0.75,
        2.8,
        doorZ + wallNormalZ * 0.75
      );
      canopy.rotation.y = Math.atan2(dx, dz);
      canopy.castShadow = true;
      group.add(canopy);
    }
  }
  
  return group;
}

/**
 * Generate visible floor slabs for architectural depth
 */
export function createFloorSlabs(
  area: Area,
  detailLevel: BuildingDetailLevel,
): T.Group {
  const group = new T.Group();
  
  if (detailLevel !== "detailed" && detailLevel !== "extreme") return group;
  
  const height = area.height;
  if (height < 8) return group;
  
  const rings = area.rings.map((r) => (r.length > 1 ? r.slice(0, -1) : r));
  const outerRing = rings[0];
  
  if (!outerRing || outerRing.length < 3) return group;
  
  const floors = Math.floor(height / 3);
  
  // Add slight horizontal extrusions at floor levels
  for (let floor = 1; floor < floors; floor++) {
    const floorY = floor * 3;
    
    for (let i = 0; i < outerRing.length; i++) {
      const p1 = outerRing[i];
      const p2 = outerRing[(i + 1) % outerRing.length];
      
      const dx = p2[0] - p1[0];
      const dz = p2[1] - p1[1];
      const length = Math.sqrt(dx * dx + dz * dz);
      
      if (length < 0.5) continue;
      
      const slabGeom = new T.BoxGeometry(length, 0.25, 0.3);
      const slabMat = new T.MeshStandardMaterial({
        color: 0xb8b0a0,
        roughness: 0.9,
      });
      const slab = new T.Mesh(slabGeom, slabMat);
      
      slab.position.set(
        (p1[0] + p2[0]) / 2,
        floorY,
        (p1[1] + p2[1]) / 2
      );
      
      slab.rotation.y = Math.atan2(dx, dz);
      group.add(slab);
    }
  }
  
  return group;
}

/**
 * Determine detail level based on camera distance
 */
export function getDetailLevelForDistance(distance: number): BuildingDetailLevel {
  if (distance > 2000) return "overview";
  if (distance > 800) return "medium";
  if (distance > 300) return "detailed";
  return "extreme";
}
