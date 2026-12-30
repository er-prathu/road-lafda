/** Colliders for the art-test street. Plain data: the renderer draws it from the same layout. */
import layout from "../../content/streets/art-slice.json";
import type { RoadLine } from "../vehicle/roadPose";
import type { Pose } from "../vehicle/vehicle";
import type { TrackPiece } from "./testTrack";

export const STREET = layout;
export const STREET_SPAWN: Pose = { x: layout.spawn.x, y: 0.05, z: layout.spawn.z, yaw: 0 };
/** Narrower than a quarter of the road, so a reset car clears the parked rickshaws. */
export const STREET_ROADS: RoadLine[] = [{ points: [0, layout.length / 2, 0, -layout.length / 2], lane: 1.8 }];

const NONE = { x: 0, y: 0, z: 0, w: 1 };
const solid = (x: number, y: number, z: number, hx: number, hy: number, hz: number): TrackPiece => ({
  kind: "solid", surface: "concrete", shape: "box", center: { x, y, z }, half: { x: hx, y: hy, z: hz }, rotation: NONE,
});

export function streetTrack(): TrackPiece[] {
  const half = layout.length / 2 + 10;
  const pieces: TrackPiece[] = [{
    kind: "ground", surface: "asphalt", shape: "box", center: { x: 0, y: -1, z: 0 }, half: { x: 40, y: 1, z: half },
    rotation: NONE,
  }];
  for (const side of [-1, 1]) pieces.push(solid(side * (layout.frontage + 3), 2, 0, 3, 2, half));
  for (const end of [-1, 1]) pieces.push(solid(0, 1, end * half, layout.frontage, 1, 0.5));
  for (const s of layout.stalls) pieces.push(solid((s.side === "left" ? -1 : 1) * 5.6, 0.6, s.z, 0.55, 0.6, 1));
  for (const r of layout.rickshaws) pieces.push(solid(r.x, 0.8, r.z, 0.65, 0.8, 1.25));
  return pieces;
}
