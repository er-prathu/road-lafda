/** The living junction: its plan and colliders, shared by physics, traffic and rendering. No three imports. */
import layout from "../../content/streets/alive.json";
import type { Quat } from "../core/math";
import type { RoadLine } from "../vehicle/roadPose";
import type { Pose } from "../vehicle/vehicle";
import { buildPlan, type Rect } from "./streetPlan";
import type { TrackPiece } from "./testTrack";

export const ALIVE = layout;
export const PLAN = buildPlan(layout.roads, layout.seed);
export const ALIVE_SPAWN: Pose = { ...layout.spawn, y: 0.05 };
export const ALIVE_ROADS: RoadLine[] = layout.roads.map((r) => ({ points: r.points, lane: r.width / 4 }));

const turned = (yaw: number): Quat => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });

function box(kind: "solid" | "prop", r: Rect, halfHeight: number): TrackPiece {
  return {
    kind, surface: "concrete", shape: "box", center: { x: r.x, y: halfHeight, z: r.z },
    half: { x: r.halfLength, y: halfHeight, z: r.halfDepth }, rotation: turned(r.yaw),
  };
}

export function aliveTrack(): TrackPiece[] {
  const pieces: TrackPiece[] = [{
    kind: "ground", surface: "asphalt", shape: "box", center: { x: 0, y: -1, z: 0 }, half: { x: 90, y: 1, z: 130 },
    rotation: turned(0),
  }];
  for (const wall of PLAN.walls) pieces.push(box("solid", wall, 2));
  // Barricades close every road end.
  for (const road of layout.roads) {
    const p = road.points, last = p.length - 2;
    for (const [x, z, tx, tz] of [[p[0]!, p[1]!, p[2]!, p[3]!], [p[last]!, p[last + 1]!, p[last - 2]!, p[last - 1]!]] as const) {
      pieces.push(box("solid", { x, z, yaw: Math.atan2(tx - x, tz - z), halfLength: road.width / 2 + road.footpath, halfDepth: 0.3 }, 0.6));
    }
  }
  for (const s of layout.stalls) pieces.push(box("prop", { x: s.x, z: s.z, yaw: 0, halfLength: 0.55, halfDepth: 1 }, 0.6));
  for (const row of layout.scooters) {
    for (let i = 0; i < row.count; i++) {
      pieces.push(box("prop", { x: row.x + row.dx * i, z: row.z + row.dz * i, yaw: row.yaw, halfLength: 0.3, halfDepth: 0.85 }, 0.55));
    }
  }
  for (const [x, z] of layout.banyans) pieces.push(box("prop", { x: x!, z: z!, yaw: 0, halfLength: 0.4, halfDepth: 0.4 }, 1.5));
  for (const [x, z] of layout.palms) pieces.push(box("prop", { x: x!, z: z!, yaw: 0, halfLength: 0.15, halfDepth: 0.15 }, 1.5));
  for (const dx of [-1.2, 1.2]) pieces.push(box("prop", { x: layout.board.x + dx, z: layout.board.z, yaw: 0, halfLength: 0.1, halfDepth: 0.1 }, 1.4));
  return pieces;
}
