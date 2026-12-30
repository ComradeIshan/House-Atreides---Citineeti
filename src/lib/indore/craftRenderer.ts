/**
 * Craft-style renderer for Indore map
 * Applies the beautiful themed map aesthetics to real geographical data
 */

import * as T from "three";
import type { Area, City } from "./geo";
import type { IndoreWardDef } from "./wards";
import { WARD_BY_ID, wardForPoint } from "./wards";

// Seeded random for deterministic variation
function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Create detailed buildings with craft-style aesthetics
export function createCraftBuildings(city: City): T.Group {
  const group = new T.Group();
  
  // Collect all buildings
  const buildings = city.areas.filter(a => a.height > 0);
  
  for (const building of buildings) {
    const craftBuilding = createCraftBuilding(building);
    if (craftBuilding) {
      group.add(craftBuilding);
    }
  }
  
  return group;
}

function createCraftBuilding(area: Area): T.Group | null {
  const rings = area.rings.map((r) => (r.length > 1 ? r.slice(0, -1) : r));
  if (!rings[0] || rings[0].length < 3) return null;
  
  const group = new T.Group();
  const outerRing = rings[0];
  
  // Calculate center and dimensions
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of outerRing) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const height = area.height;
  
  if (width < 1 || depth < 1) return null;
  
  // Get ward info for styling
  const wardId = wardForPoint(centerX, centerZ);
  const wardDef = WARD_BY_ID[wardId];
  const seed = Math.round(centerX * 1000 + centerZ * 1000);
  const rand = seededRandom(seed);
  
  // Determine building style based on ward and source
  const isRecorded = area.source === "recorded";
  const isLevels = area.source === "levels";
  const isResidential = wardDef.character === "residential" || wardDef.character === "riverside";
  const isCommercial = wardDef.character === "bazaar";
  const isIndustrial = wardDef.character === "industrial" || wardDef.character === "logistics";
  
  // Choose colors based on ward
  let wallColor: number, roofColor: number;
  
  if (isRecorded) {
    wallColor = 0x5a8690;
    roofColor = 0x586878;
  } else if (isLevels) {
    wallColor = 0xe0c89c;
    roofColor = 0xb86040;
  } else if (isResidential) {
    const walls = [0xe8e0d0, 0xe0d4c0, 0xe4d8c8, 0xd8ccb8, 0xdcc8b0];
    const roofs = [0xc06038, 0xd8c0a0, 0xb05830, 0xcc7848, 0xd0b898];
    wallColor = walls[seed % walls.length];
    roofColor = roofs[(seed >>> 3) % roofs.length];
  } else if (isCommercial) {
    const walls = [0xe8d4b8, 0xdcc6a8, 0xf0e0c8, 0xd8c0a0, 0xe0ceb0];
    const roofs = [0xc86038, 0xb85830, 0xd06840, 0xa84828, 0xcc6440];
    wallColor = walls[seed % walls.length];
    roofColor = roofs[(seed >>> 3) % roofs.length];
  } else if (isIndustrial) {
    const walls = [0xc8d0d4, 0xb8c2c8, 0xd0d6da, 0xb0bcc2];
    const roofs = [0x788490, 0x848f9c, 0x6c7884, 0x8c96a0];
    wallColor = walls[seed % walls.length];
    roofColor = roofs[(seed >>> 3) % roofs.length];
  } else {
    wallColor = 0xe0d0b8;
    roofColor = 0xc05830;
  }
  
  // Create main building body with detailed faces
  const buildingGeom = new T.BoxGeometry(width, height, depth);
  
  // Create wall material with windows
  const wallMat = new T.MeshStandardMaterial({
    color: wallColor,
    roughness: 0.85,
    metalness: 0.02,
  });
  
  const buildingMesh = new T.Mesh(buildingGeom, wallMat);
  buildingMesh.position.set(centerX, height / 2, centerZ);
  buildingMesh.castShadow = true;
  buildingMesh.receiveShadow = true;
  group.add(buildingMesh);
  
  // Add windows as dark recesses
  if (height > 4) {
    const floors = Math.floor(height / 3);
    const windowGeom = new T.BoxGeometry(1, 1.4, 0.2);
    const windowMat = new T.MeshStandardMaterial({
      color: 0x2a3842,
      roughness: 0.3,
      metalness: 0.4,
    });
    
    // Windows on each wall
    const windowsPerFloor = Math.max(2, Math.floor(width / 3));
    for (let floor = 1; floor < floors; floor++) {
      for (let w = 0; w < windowsPerFloor; w++) {
        if (rand() > 0.85) continue; // Some missing
        
        const window = new T.Mesh(windowGeom, windowMat);
        const windowX = minX + (width / (windowsPerFloor + 1)) * (w + 1);
        window.position.set(windowX, floor * 3 + 1.5, maxZ + 0.1);
        group.add(window);
        
        const window2 = new T.Mesh(windowGeom, windowMat);
        window2.position.set(windowX, floor * 3 + 1.5, minZ - 0.1);
        group.add(window2);
      }
    }
  }
  
  // Create roof with proper slope or flat design
  const roofType = isIndustrial ? "pitched" : (rand() > 0.7 ? "pitched" : "flat");
  
  if (roofType === "pitched") {
    // Pitched roof (common in Indian cities)
    const roofShape = new T.Shape();
    roofShape.moveTo(-width / 2, 0);
    roofShape.lineTo(0, 2);
    roofShape.lineTo(width / 2, 0);
    roofShape.lineTo(-width / 2, 0);
    
    const roofGeom = new T.ExtrudeGeometry(roofShape, {
      depth: depth,
      bevelEnabled: false,
    });
    
    const roofMat = new T.MeshStandardMaterial({
      color: roofColor,
      roughness: 0.88,
      metalness: 0.01,
    });
    
    const roof = new T.Mesh(roofGeom, roofMat);
    roof.rotation.x = Math.PI / 2;
    roof.position.set(centerX, height, centerZ - depth / 2);
    roof.castShadow = true;
    group.add(roof);
  } else {
    // Flat roof with parapet
    const roofGeom = new T.BoxGeometry(width, 0.3, depth);
    const roofMat = new T.MeshStandardMaterial({
      color: roofColor,
      roughness: 0.9,
      metalness: 0.02,
    });
    
    const roof = new T.Mesh(roofGeom, roofMat);
    roof.position.set(centerX, height + 0.15, centerZ);
    roof.castShadow = true;
    group.add(roof);
    
    // Add parapet walls
    if (height > 5) {
      const parapetHeight = 0.8;
      const parapetThickness = 0.2;
      const parapetMat = new T.MeshStandardMaterial({
        color: wallColor,
        roughness: 0.9,
      });
      
      // Four parapet walls
      const parapets = [
        { w: width, d: parapetThickness, x: 0, z: depth / 2 },
        { w: width, d: parapetThickness, x: 0, z: -depth / 2 },
        { w: parapetThickness, d: depth, x: width / 2, z: 0 },
        { w: parapetThickness, d: depth, x: -width / 2, z: 0 },
      ];
      
      for (const p of parapets) {
        const parapetGeom = new T.BoxGeometry(p.w, parapetHeight, p.d);
        const parapet = new T.Mesh(parapetGeom, parapetMat);
        parapet.position.set(centerX + p.x, height + parapetHeight / 2, centerZ + p.z);
        group.add(parapet);
      }
      
      // Add water tank (very common in India)
      if (isResidential && rand() > 0.4) {
        const tankGeom = new T.CylinderGeometry(1, 1.2, 1.6, 8);
        const tankMat = new T.MeshStandardMaterial({
          color: rand() > 0.5 ? 0x2a3842 : 0xf8e8d0,
          roughness: 0.7,
        });
        const tank = new T.Mesh(tankGeom, tankMat);
        tank.position.set(
          centerX + (rand() - 0.5) * width * 0.4,
          height + parapetHeight + 1,
          centerZ + (rand() - 0.5) * depth * 0.4
        );
        tank.castShadow = true;
        group.add(tank);
      }
    }
  }
  
  // Add balconies for residential buildings
  if (isResidential && height > 8 && width > 4) {
    const floors = Math.floor(height / 3);
    const balconyMat = new T.MeshStandardMaterial({
      color: wallColor * 0.95,
      roughness: 0.85,
    });
    
    for (let floor = 2; floor < floors; floor++) {
      if (rand() > 0.6) continue;
      
      const balconyGeom = new T.BoxGeometry(2.5, 0.15, 1);
      const balcony = new T.Mesh(balconyGeom, balconyMat);
      balcony.position.set(
        minX + width * (0.3 + rand() * 0.4),
        floor * 3,
        maxZ + 0.5
      );
      balcony.castShadow = true;
      group.add(balcony);
      
      // Balcony railing
      const railingGeom = new T.BoxGeometry(2.5, 1, 0.05);
      const railingMat = new T.MeshStandardMaterial({
        color: 0x4a4a4a,
        roughness: 0.6,
        metalness: 0.3,
      });
      const railing = new T.Mesh(railingGeom, railingMat);
      railing.position.set(
        minX + width * (0.3 + rand() * 0.4),
        floor * 3 + 0.5,
        maxZ + 1
      );
      group.add(railing);
    }
  }
  
  // Add AC units for commercial/residential
  if ((isCommercial || isResidential) && height > 6) {
    const acCount = Math.min(3, Math.floor(width / 4));
    const acGeom = new T.BoxGeometry(0.6, 0.4, 0.3);
    const acMat = new T.MeshStandardMaterial({
      color: 0xe8e8e8,
      roughness: 0.4,
      metalness: 0.3,
    });
    
    for (let i = 0; i < acCount; i++) {
      if (rand() > 0.7) continue;
      const ac = new T.Mesh(acGeom, acMat);
      ac.position.set(
        minX + (i + 1) * (width / (acCount + 1)),
        height * 0.6,
        maxZ + 0.3
      );
      ac.castShadow = true;
      group.add(ac);
    }
  }
  
  return group;
}

// Create stylized trees matching the themed maps
export function createCraftTrees(city: City): T.Group {
  const group = new T.Group();
  
  // Find suitable positions for trees (parks, roadside)
  const seed = 12345;
  const rand = seededRandom(seed);
  
  // Tree colors
  const leafColors = [0x698341, 0x758d4f, 0x93a756, 0x587543, 0xa8ad59];
  
  // Add trees along major roads and in parks
  for (let i = 0; i < 200; i++) {
    const x = -1500 + rand() * 3000;
    const z = -1500 + rand() * 3000;
    
    // Simple distance check to avoid building collision
    let tooClose = false;
    for (const area of city.areas) {
      if (area.height === 0) continue;
      const pt = area.rings[0][0];
      const dist = Math.hypot(x - pt[0], z - pt[1]);
      if (dist < 15) {
        tooClose = true;
        break;
      }
    }
    
    if (tooClose) continue;
    
    const tree = createCraftTree(x, z, leafColors[i % leafColors.length], rand());
    if (tree) group.add(tree);
  }
  
  return group;
}

function createCraftTree(x: number, z: number, leafColor: number, rand: number): T.Group {
  const group = new T.Group();
  
  const height = 8 + rand * 6;
  
  // Trunk
  const trunkGeom = new T.CylinderGeometry(0.6, 0.8, height * 0.6, 6);
  const trunkMat = new T.MeshStandardMaterial({
    color: 0x7d5c40,
    roughness: 0.9,
  });
  const trunk = new T.Mesh(trunkGeom, trunkMat);
  trunk.position.set(x, height * 0.3, z);
  trunk.castShadow = true;
  group.add(trunk);
  
  // Foliage (rounded sphere)
  const foliageGeom = new T.SphereGeometry(height * 0.4, 6, 6);
  const foliageMat = new T.MeshStandardMaterial({
    color: leafColor,
    roughness: 0.85,
    flatShading: true,
  });
  const foliage = new T.Mesh(foliageGeom, foliageMat);
  foliage.position.set(x, height * 0.7, z);
  foliage.castShadow = true;
  group.add(foliage);
  
  return group;
}
