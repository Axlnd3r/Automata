import { describe, expect, it } from "vitest";
import { sculpture } from "./sculpture";

describe("the Automata emblem", () => {
  const { vertices, indices } = sculpture();
  const points = vertices.length / 6;

  it("has finite interleaved coordinates and nonzero normals for lighting", () => {
    expect(vertices.every(Number.isFinite)).toBe(true);
    expect(Number.isInteger(points)).toBe(true);
    let shortest = Infinity;
    for (let i = 0; i < vertices.length; i += 6) {
      shortest = Math.min(shortest, Math.hypot(vertices[i + 3], vertices[i + 4], vertices[i + 5]));
    }
    expect(shortest).toBeGreaterThan(0);
  });

  it("draws complete triangles with valid element indices", () => {
    expect(indices.length).toBeGreaterThan(0);
    expect(indices.length % 3).toBe(0);
    expect(indices.every((index) => index < points)).toBe(true);
  });

  it("avoids collapsed edges at the tips of the lashes and fingers", () => {
    let collapsed = 0;
    for (let i = 0; i < indices.length; i++) {
      const a = indices[i] * 6;
      const b = indices[i % 3 === 2 ? i - 2 : i + 1] * 6;
      if (vertices[a] === vertices[b] && vertices[a + 1] === vertices[b + 1] && vertices[a + 2] === vertices[b + 2]) {
        collapsed++;
      }
    }
    expect(collapsed).toBe(0);
  });

  it("fits the initial projection and retains relief when turned", () => {
    const depth = vertices.filter((_, i) => i % 6 === 2);
    expect(Math.max(...depth) - Math.min(...depth)).toBeGreaterThan(50);
    const bounds = [228, 193];
    for (let axis = 0; axis < 2; axis++) {
      const values = vertices.filter((_, i) => i % 6 === axis);
      expect(Math.max(...values)).toBeLessThan(bounds[axis]);
      expect(Math.min(...values)).toBeGreaterThan(-bounds[axis]);
    }
  });
});
