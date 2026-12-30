import { describe, expect, it } from "vitest";
import { roadPose } from "../../src/vehicle/roadPose";
import { ALIVE_ROADS } from "../../src/world/alive";
import { OVAL, TEST_ROADS } from "../../src/world/testTrack";

const out = () => ({ x: 0, y: 0, z: 0, yaw: 0 });

describe("reset to road", () => {
  it("moves a car off the road into the left lane, keeping its direction", () => {
    const north = out();
    expect(roadPose(ALIVE_ROADS, 30, 50, 0, -1, north)).toBe(true);
    expect([north.x, north.z]).toEqual([-2.5, 50]);
    expect(north.yaw).toBeCloseTo(0);
    const south = out();
    roadPose(ALIVE_ROADS, -30, 50, 0, 1, south);
    expect([south.x, south.z]).toEqual([2.5, 50]);
    expect(Math.abs(south.yaw)).toBeCloseTo(Math.PI);
  });

  it("picks the road the car points along at the junction, and stays clear of the barricades", () => {
    const east = out();
    roadPose(ALIVE_ROADS, 0.5, 0.2, 1, 0, east);
    expect(east.z).toBeCloseTo(-1.75);
    const end = out();
    roadPose(ALIVE_ROADS, 0, 400, 0, -1, end);
    expect(end.z).toBe(94);
  });

  it("returns to the oval on the test track", () => {
    const pose = out();
    roadPose(TEST_ROADS, 0, OVAL.radius + 40, 1, 0, pose);
    expect(pose.x).toBeCloseTo(0);
    expect(pose.z).toBeCloseTo(OVAL.radius - OVAL.width / 4);
  });
});
