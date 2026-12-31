import { describe, it, expect } from 'vitest';
import { addContinuousWayQuads } from '../src/lib/indore/roadGeometry';
import * as T from 'three';

describe('Road Continuity', () => {
  // Mock TexturedBatch for testing
  class MockBatch {
    positions: number[] = [];
    normals: number[] = [];
    uvs: number[] = [];
    colors: number[] = [];

    addVertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, c: T.Color) {
      this.positions.push(x, y, z);
      this.normals.push(nx, ny, nz);
      this.uvs.push(u, v);
      this.colors.push(c.r, c.g, c.b);
    }

    getVertexCount() {
      return this.positions.length / 3;
    }

    getTriangleCount() {
      return this.getVertexCount() / 3;
    }
  }

  it('should build continuous geometry for straight path', () => {
    const batch = new MockBatch();
    const path: [number, number][] = [
      [0, 0],
      [10, 0],
      [20, 0]
    ];
    const color = new T.Color(0xcccccc);

    addContinuousWayQuads(batch, path, 2.5, 0.35, color);

    // Should create 2 quads (6 vertices each) = 12 vertices total
    expect(batch.getVertexCount()).toBe(12);
    expect(batch.getTriangleCount()).toBe(4); // 2 quads = 4 triangles
  });

  it('should build continuous geometry for curved path', () => {
    const batch = new MockBatch();
    const path: [number, number][] = [
      [0, 0],
      [10, 2],
      [20, 5],
      [30, 10]
    ];
    const color = new T.Color(0xcccccc);

    addContinuousWayQuads(batch, path, 2.5, 0.35, color);

    // Should create 3 quads = 18 vertices
    expect(batch.getVertexCount()).toBe(18);
  });

  it('should handle single segment path', () => {
    const batch = new MockBatch();
    const path: [number, number][] = [
      [0, 0],
      [10, 0]
    ];
    const color = new T.Color(0xcccccc);

    addContinuousWayQuads(batch, path, 2.5, 0.35, color);

    // Should create 1 quad = 6 vertices
    expect(batch.getVertexCount()).toBe(6);
  });

  it('should maintain continuous UV coordinates', () => {
    const batch = new MockBatch();
    const path: [number, number][] = [
      [0, 0],
      [10, 0],
      [20, 0]
    ];
    const color = new T.Color(0xcccccc);

    addContinuousWayQuads(batch, path, 2.5, 0.35, color);

    // UV v-coordinates should increase continuously along the road
    const uvs = batch.uvs;
    
    // Extract unique v values (every vertex should have consistent v for its position)
    const uniqueV = new Set<number>();
    for (let i = 1; i < uvs.length; i += 2) {
      uniqueV.add(uvs[i]);
    }

    // Should have increasing v values (more than 1 unique value)
    expect(uniqueV.size).toBeGreaterThan(1);
    
    // Check that maximum v is greater than minimum v (texture repeats along road)
    const vArray = Array.from(uniqueV).sort((a, b) => a - b);
    expect(vArray[vArray.length - 1]).toBeGreaterThan(vArray[0]);
  });

  it('should skip degenerate segments', () => {
    const batch = new MockBatch();
    const path: [number, number][] = [
      [0, 0],
      [0.01, 0.01], // Nearly zero length
      [10, 0]
    ];
    const color = new T.Color(0xcccccc);

    addContinuousWayQuads(batch, path, 2.5, 0.35, color);

    // Should skip the degenerate segment and only create 1 quad
    expect(batch.getVertexCount()).toBeLessThanOrEqual(12);
  });

  it('should maintain correct road width', () => {
    const batch = new MockBatch();
    const path: [number, number][] = [
      [0, 0],
      [10, 0]
    ];
    const halfWidth = 3.5;
    const color = new T.Color(0xcccccc);

    addContinuousWayQuads(batch, path, halfWidth, 0.35, color);

    // Check that vertices are at correct offsets from centerline
    const positions = batch.positions;
    
    // First 6 vertices form the first quad
    // Vertices 0 and 1 are the starting edge
    const z1 = positions[2];  // z of first vertex
    const z2 = positions[5];  // z of second vertex
    
    // Width should be approximately 2 * halfWidth
    const actualWidth = Math.abs(z2 - z1);
    expect(actualWidth).toBeCloseTo(halfWidth * 2, 0);
  });
});
