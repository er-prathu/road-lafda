/** Where "reset" puts the car: on the nearest road, in the left-hand lane, facing the way it was already going. */
import type { Pose } from "./vehicle";

export interface RoadLine {
  /** Flat [x, z, ...] centre line, the same shape as the map graph's edges. */
  points: number[];
  /** How far left of the centre line the car is placed. */
  lane: number;
  /** A loop has no ends to keep clear of. */
  closed?: boolean;
}

/** Road ends are barricaded, so the car is never placed closer to one than this. */
const END_MARGIN = 6;
/** At a junction, the road the car points along wins over one crossing it, within this many metres. */
const TURN_COST = 3;

/** Writes x, z and yaw into `out`. `fx`, `fz` is the car's nose in the ground plane. Returns false with no roads. */
export function roadPose(roads: RoadLine[], x: number, z: number, fx: number, fz: number, out: Pose): boolean {
  let best = Infinity;
  for (let r = 0; r < roads.length; r++) {
    const { points, lane, closed } = roads[r]!;
    for (let i = 0; i + 3 < points.length; i += 2) {
      const ax = points[i]!, az = points[i + 1]!;
      let dx = points[i + 2]! - ax, dz = points[i + 3]! - az;
      const length = Math.hypot(dx, dz);
      if (length === 0) continue;
      dx /= length;
      dz /= length;
      const low = !closed && i === 0 ? Math.min(END_MARGIN, length / 2) : 0;
      const high = length - (!closed && i + 4 >= points.length ? Math.min(END_MARGIN, length / 2) : 0);
      const t = Math.max(low, Math.min(high, (x - ax) * dx + (z - az) * dz));
      const along = dx * fx + dz * fz;
      const score = Math.hypot(x - ax - dx * t, z - az - dz * t) + (1 - Math.abs(along)) * TURN_COST;
      if (score >= best) continue;
      best = score;
      if (along < 0) {
        dx = -dx;
        dz = -dz;
      }
      // Left of travel is (dz, -dx).
      out.x = ax + (along < 0 ? -dx : dx) * t + dz * lane;
      out.z = az + (along < 0 ? -dz : dz) * t - dx * lane;
      out.yaw = Math.atan2(-dx, -dz);
    }
  }
  return best < Infinity;
}
