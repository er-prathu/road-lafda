import { describe, expect, it } from "vitest";
import { fit, MAX_SCALE, toScreen, toWorld, zoomAt, type View } from "../../src/debug/mapPreview/view";

const view = (): View => ({ x: 10, z: -20, scale: 2, width: 800, height: 600 });

describe("map view", () => {
  it("round-trips screen and world points, with north up", () => {
    const v = view();
    expect(toWorld(v, ...toScreen(v, 33, 44))).toEqual([33, 44]);
    expect(toScreen(v, v.x, v.z - 10)[1]).toBeLessThan(300);
  });

  it("keeps the point under the cursor still while zooming", () => {
    const v = view();
    const before = toWorld(v, 100, 500);
    zoomAt(v, 1.7, 100, 500);
    expect(toWorld(v, 100, 500)[0]).toBeCloseTo(before[0], 9);
    expect(toWorld(v, 100, 500)[1]).toBeCloseTo(before[1], 9);
    zoomAt(v, 1e9, 0, 0);
    expect(v.scale).toBe(MAX_SCALE);
  });

  it("fits the whole region", () => {
    const v = view();
    fit(v, 1000);
    const [left, top] = toScreen(v, -1000, -1000);
    expect(left).toBeGreaterThan(0);
    expect(top).toBeGreaterThan(0);
  });
});
