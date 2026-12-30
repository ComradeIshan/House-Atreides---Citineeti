import * as T from "three";
import type { InfrastructureItem, InfrastructureType } from "./infrastructure";
import type { Area, Point } from "./geo";

export type InfrastructureRenderMode = "normal" | "highlighted" | "underground";

/**
 * Infrastructure renderer with professional animations
 */
export class InfrastructureRenderer {
  private scene: T.Scene;
  private highlightGroup: T.Group;
  private pipelineGroup: T.Group;
  private animationMixers: Map<string, T.AnimationMixer>;
  private pulseObjects: Map<string, { mesh: T.Mesh; phase: number }>;
  private flowLines: Map<string, { line: T.Line; offset: number }>;
  private glowMeshes: Map<string, T.Mesh>;
  private undergroundMode: boolean;
  
  constructor(scene: T.Scene) {
    this.scene = scene;
    this.highlightGroup = new T.Group();
    this.highlightGroup.name = "InfrastructureHighlights";
    this.pipelineGroup = new T.Group();
    this.pipelineGroup.name = "UndergroundPipelines";
    this.pipelineGroup.visible = false;
    
    scene.add(this.highlightGroup);
    scene.add(this.pipelineGroup);
    
    this.animationMixers = new Map();
    this.pulseObjects = new Map();
    this.flowLines = new Map();
    this.glowMeshes = new Map();
    this.undergroundMode = false;
  }

  /**
   * Highlight infrastructure items with animations
   */
  highlightInfrastructure(
    items: InfrastructureItem[],
    type: InfrastructureType,
    color: string,
    animationType: "pulse" | "flow" | "glow" | "highlight"
  ): void {
    this.clearHighlights();

    const colorObj = new T.Color(color);

    for (const item of items) {
      if (Array.isArray(item.geometry)) {
        // Line/path geometry (roads, bridges, pipelines)
        this.highlightPath(item, colorObj, animationType);
      } else {
        // Area geometry (buildings)
        this.highlightBuilding(item, colorObj, animationType);
      }
    }
  }

  /**
   * Highlight a path (road, bridge, pipeline) with animation
   */
  private highlightPath(
    item: InfrastructureItem,
    color: T.Color,
    animationType: "pulse" | "flow" | "glow" | "highlight"
  ): void {
    const path = item.geometry as Point[];
    if (path.length < 2) return;

    const points = path.map(p => new T.Vector3(p[0], item.type === "pipelines" ? -5 : 1.2, p[1]));
    const geometry = new T.BufferGeometry().setFromPoints(points);

    if (animationType === "flow") {
      // Animated flowing line
      this.createFlowingLine(item.id, geometry, color);
    } else if (animationType === "pulse") {
      // Pulsing wide line
      this.createPulsingLine(item.id, geometry, color);
    } else {
      // Static highlight
      const material = new T.LineBasicMaterial({
        color,
        linewidth: 4,
        transparent: true,
        opacity: 0.8
      });
      const line = new T.Line(geometry, material);
      line.userData.itemId = item.id;
      this.highlightGroup.add(line);
    }

    // Add end markers for bridges
    if (item.type === "bridges") {
      this.addBridgeMarkers(path, color);
    }
  }

  /**
   * Create flowing animated line effect
   */
  private createFlowingLine(
    id: string,
    geometry: T.BufferGeometry,
    color: T.Color
  ): void {
    // Create dashed line with animated dash offset
    const material = new T.LineDashedMaterial({
      color,
      linewidth: 3,
      dashSize: 20,
      gapSize: 10,
      transparent: true,
      opacity: 0.9
    });

    const line = new T.Line(geometry, material);
    line.computeLineDistances();
    line.userData.flowing = true;
    
    this.highlightGroup.add(line);
    this.flowLines.set(id, { line, offset: 0 });

    // Add glow effect
    const glowMaterial = new T.LineBasicMaterial({
      color,
      linewidth: 8,
      transparent: true,
      opacity: 0.3,
      blending: T.AdditiveBlending
    });
    const glowLine = new T.Line(geometry, glowMaterial);
    this.highlightGroup.add(glowLine);
  }

  /**
   * Create pulsing line effect
   */
  private createPulsingLine(
    id: string,
    geometry: T.BufferGeometry,
    color: T.Color
  ): void {
    const material = new T.LineBasicMaterial({
      color,
      linewidth: 4,
      transparent: true,
      opacity: 0.8
    });

    const line = new T.Line(geometry, material);
    line.userData.pulsing = true;
    
    this.highlightGroup.add(line);

    // Add outer glow that pulses
    const glowMaterial = new T.LineBasicMaterial({
      color,
      linewidth: 10,
      transparent: true,
      opacity: 0.4,
      blending: T.AdditiveBlending
    });
    const glowLine = new T.Line(geometry.clone(), glowMaterial);
    this.highlightGroup.add(glowLine);
    
    this.pulseObjects.set(id, {
      mesh: glowLine as any,
      phase: Math.random() * Math.PI * 2
    });
  }

  /**
   * Highlight a building with glow effect
   */
  private highlightBuilding(
    item: InfrastructureItem,
    color: T.Color,
    animationType: "pulse" | "flow" | "glow" | "highlight"
  ): void {
    const area = item.geometry as Area;
    const rings = area.rings.map(r => r.length > 1 ? r.slice(0, -1) : r);
    if (!rings[0] || rings[0].length < 3) return;

    const height = area.height || 6;

    // Create outline
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i];
        const q = ring[(i + 1) % ring.length];
        
        const points = [
          new T.Vector3(p[0], height + 0.5, p[1]),
          new T.Vector3(q[0], height + 0.5, q[1])
        ];
        
        const geometry = new T.BufferGeometry().setFromPoints(points);
        const material = new T.LineBasicMaterial({
          color,
          linewidth: 3,
          transparent: true,
          opacity: 0.9
        });
        
        const line = new T.Line(geometry, material);
        this.highlightGroup.add(line);
      }
    }

    // Create glow effect above building
    if (animationType === "glow" || animationType === "pulse") {
      this.createBuildingGlow(item.id, rings[0], height, color, animationType === "pulse");
    }
  }

  /**
   * Create glowing aura above building
   */
  private createBuildingGlow(
    id: string,
    ring: Point[],
    height: number,
    color: T.Color,
    pulse: boolean
  ): void {
    const vectors = ring.map(p => new T.Vector2(p[0], p[1]));
    const shape = new T.Shape(vectors);
    
    const geometry = new T.ShapeGeometry(shape);
    const material = new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: pulse ? 0.3 : 0.25,
      side: T.DoubleSide,
      blending: T.AdditiveBlending
    });

    const mesh = new T.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = height + 2;
    
    this.highlightGroup.add(mesh);

    if (pulse) {
      this.pulseObjects.set(id, {
        mesh,
        phase: Math.random() * Math.PI * 2
      });
    } else {
      this.glowMeshes.set(id, mesh);
    }
  }

  /**
   * Add markers at bridge ends
   */
  private addBridgeMarkers(path: Point[], color: T.Color): void {
    const markerPoints = [path[0], path[path.length - 1]];
    
    for (const p of markerPoints) {
      const geometry = new T.CylinderGeometry(2, 2, 0.5, 16);
      const material = new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.7
      });
      
      const marker = new T.Mesh(geometry, material);
      marker.position.set(p[0], 1.5, p[1]);
      this.highlightGroup.add(marker);

      // Add glow ring
      const ringGeometry = new T.RingGeometry(2, 3.5, 32);
      const ringMaterial = new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.4,
        side: T.DoubleSide,
        blending: T.AdditiveBlending
      });
      
      const ring = new T.Mesh(ringGeometry, ringMaterial);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(p[0], 1.6, p[1]);
      this.highlightGroup.add(ring);
    }
  }

  /**
   * Render underground pipelines with transparent ground effect
   */
  renderUndergroundPipelines(
    items: InfrastructureItem[],
    groundMeshes: T.Mesh[]
  ): void {
    this.pipelineGroup.clear();
    
    for (const item of items) {
      const path = item.geometry as Point[];
      if (path.length < 2) continue;

      // Create underground pipe tube
      const points = path.map(p => new T.Vector3(p[0], -5, p[1]));
      const curve = new T.CatmullRomCurve3(points);
      
      const tubeGeometry = new T.TubeGeometry(curve, Math.max(32, path.length * 2), 0.6, 8, false);
      const tubeMaterial = new T.MeshStandardMaterial({
        color: 0x2b87a8,
        metalness: 0.8,
        roughness: 0.3,
        transparent: true,
        opacity: 0.9
      });
      
      const tube = new T.Mesh(tubeGeometry, tubeMaterial);
      this.pipelineGroup.add(tube);

      // Add flow direction indicators
      this.addPipelineFlowIndicators(curve, item.id);
    }

    // Make ground transparent when underground mode is active
    this.updateGroundTransparency(groundMeshes, this.undergroundMode);
  }

  /**
   * Add animated flow indicators along pipeline
   */
  private addPipelineFlowIndicators(curve: T.CatmullRomCurve3, id: string): void {
    const points = curve.getPoints(50);
    const geometry = new T.BufferGeometry().setFromPoints(points);
    
    const material = new T.LineDashedMaterial({
      color: 0x4db8d8,
      linewidth: 2,
      dashSize: 5,
      gapSize: 5,
      transparent: true,
      opacity: 0.8
    });

    const line = new T.Line(geometry, material);
    line.computeLineDistances();
    
    this.pipelineGroup.add(line);
    this.flowLines.set(`pipeline-${id}`, { line, offset: 0 });
  }

  /**
   * Update ground transparency for underground view
   */
  private updateGroundTransparency(groundMeshes: T.Mesh[], transparent: boolean): void {
    for (const mesh of groundMeshes) {
      if (mesh.material instanceof T.Material) {
        mesh.material.transparent = transparent;
        mesh.material.opacity = transparent ? 0.3 : 1.0;
        mesh.material.needsUpdate = true;
      }
    }
  }

  /**
   * Toggle underground visualization mode
   */
  setUndergroundMode(enabled: boolean, groundMeshes: T.Mesh[] = []): void {
    this.undergroundMode = enabled;
    this.pipelineGroup.visible = enabled;
    this.updateGroundTransparency(groundMeshes, enabled);
  }

  /**
   * Clear all highlights
   */
  clearHighlights(): void {
    this.highlightGroup.clear();
    this.pulseObjects.clear();
    this.flowLines.clear();
    this.glowMeshes.clear();
  }

  /**
   * Update animations
   */
  update(deltaTime: number, elapsedTime: number): void {
    // Update pulse animations
    this.pulseObjects.forEach((obj, id) => {
      obj.phase += deltaTime * 2;
      const scale = 1 + Math.sin(obj.phase) * 0.15;
      const opacity = 0.3 + Math.sin(obj.phase) * 0.15;
      
      if (obj.mesh.material instanceof T.Material) {
        obj.mesh.material.opacity = opacity;
      }
      
      if (obj.mesh instanceof T.Line) {
        // Pulsing line width effect (simulated with opacity)
        obj.mesh.material.opacity = opacity;
      }
    });

    // Update flow animations
    this.flowLines.forEach((flow, id) => {
      flow.offset += deltaTime * 15;
      
      if (flow.line.material instanceof T.LineDashedMaterial) {
        (flow.line.material as unknown as { dashOffset: number }).dashOffset = -flow.offset;
      }
    });

    // Rotate glow meshes slightly
    this.glowMeshes.forEach((mesh, id) => {
      mesh.rotation.z = elapsedTime * 0.2;
    });
  }

  /**
   * Dispose resources
   */
  dispose(): void {
    this.highlightGroup.traverse((obj) => {
      if (obj instanceof T.Mesh || obj instanceof T.Line) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach(m => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });

    this.pipelineGroup.traverse((obj) => {
      if (obj instanceof T.Mesh || obj instanceof T.Line) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach(m => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });

    this.scene.remove(this.highlightGroup);
    this.scene.remove(this.pipelineGroup);
  }
}
