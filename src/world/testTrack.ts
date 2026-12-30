/** Phase 0 test track as plain data, shared by physics and rendering. */
import { DEG, type Quat, type Vec3 } from "../core/math";
import { GROUP, type Physics, type SurfaceName } from "../physics/world";
import type { RoadLine } from "../vehicle/roadPose";
import type { Pose } from "../vehicle/vehicle";

export type TrackPiece = {
  kind: "ground" | "wall" | "post" | "ramp" | "strip" | "bump" | "solid" | "prop";
  surface: SurfaceName;
  center: Vec3;
  rotation: Quat;
} & ({ shape: "box"; half: Vec3 } | { shape: "cylinder"; halfHeight: number; radius: number });

const NONE: Quat = { x: 0, y: 0, z: 0, w: 1 };
const aboutX = (angle: number): Quat => ({ x: Math.sin(angle / 2), y: 0, z: 0, w: Math.cos(angle / 2) });
/** Lays a cylinder's axis along world Z. */
const ALONG_Z = aboutX(Math.PI / 2);

export const PAD_HALF = 150;
/** 600 m around: two 150 m straights and two half circles. */
export const OVAL = { halfStraight: 75, radius: 300 / (2 * Math.PI), width: 10 };

export const SPAWN: Pose = { x: -60, y: 0.05, z: OVAL.radius, yaw: -Math.PI / 2 };

/** The oval's centre line, for putting a reset car back on it. */
export const TEST_ROADS: RoadLine[] = [{
  lane: OVAL.width / 4,
  closed: true,
  points: [-1, 1].flatMap((end) => Array.from({ length: 13 }, (_, i) => {
    const angle = (i / 12) * Math.PI;
    return [end * (OVAL.halfStraight + OVAL.radius * Math.sin(angle)), -end * OVAL.radius * Math.cos(angle)];
  }).flat()),
}];
TEST_ROADS[0]!.points.push(...TEST_ROADS[0]!.points.slice(0, 2));

function box(kind: TrackPiece["kind"], surface: SurfaceName, center: Vec3, half: Vec3, rotation = NONE): TrackPiece {
  return { kind, surface, center, rotation, shape: "box", half };
}

export function testTrack(): TrackPiece[] {
  const pieces: TrackPiece[] = [box("ground", "asphalt", { x: 0, y: -1, z: 0 }, { x: PAD_HALF, y: 1, z: PAD_HALF })];

  for (const side of [-1, 1]) {
    pieces.push(box("wall", "concrete", { x: 0, y: 0.6, z: side * PAD_HALF }, { x: PAD_HALF, y: 0.6, z: 0.4 }));
    pieces.push(box("wall", "concrete", { x: side * PAD_HALF, y: 0.6, z: 0 }, { x: 0.4, y: 0.6, z: PAD_HALF }));
  }
  // Slalom inside the oval.
  for (let i = -3; i <= 3; i++) {
    pieces.push(box("post", "concrete", { x: i * 18, y: 0.5, z: 0 }, { x: 0.15, y: 0.5, z: 0.15 }));
  }
  // Rounded bumps: a mostly buried cylinder. 5 cm ones, then 10 cm ones.
  const radius = 0.5;
  for (let i = 0; i < 10; i++) {
    const height = i < 5 ? 0.05 : 0.1;
    pieces.push({
      kind: "bump", surface: "concrete", shape: "cylinder", radius, halfHeight: 4,
      center: { x: -40 + i * 7 + (i < 5 ? 0 : 10), y: height - radius, z: 90 }, rotation: ALONG_Z,
    });
  }
  // A 10 degree ramp climbing toward -z, with open pad beyond to land on.
  const angle = 10 * DEG, halfLength = 6, thickness = 0.2, start = -60;
  pieces.push(box("ramp", "concrete", {
    x: 60,
    y: halfLength * Math.sin(angle) - thickness * Math.cos(angle),
    z: start - halfLength * Math.cos(angle) - thickness * Math.sin(angle),
  }, { x: 4, y: thickness, z: halfLength }, aboutX(angle)));
  // Low-grip strip.
  pieces.push(box("strip", "dirt", { x: 0, y: -0.096, z: -105 }, { x: 50, y: 0.1, z: 6 }));
  return pieces;
}

export function addTrack(physics: Physics, pieces: TrackPiece[]): void {
  for (const p of pieces) {
    if (p.shape === "box") physics.addBox(p.center, p.half, p.rotation, p.surface, p.kind === "prop" ? GROUP.prop : GROUP.static);
    else physics.addCylinder(p.center, p.halfHeight, p.radius, p.rotation, p.surface);
  }
}
