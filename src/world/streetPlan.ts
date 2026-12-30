/**
 * Turns road centre lines into a street: building plots, frontage walls, footpath tiles and poles. Pure data,
 * seeded, and shaped like the map graph's edges, so real roads can be fed in later. No three imports.
 */
import { createRng } from "../core/rng";

export interface Road { id: string; points: number[]; width: number; footpath: number }

export interface Segment {
  road: Road;
  x: number; z: number; // start
  dx: number; dz: number; // unit direction
  length: number;
}

/** A building on the frontage. `yaw` turns a kit module (front -Z) to face the road. */
export interface Plot {
  x: number; z: number; yaw: number; bays: string[]; floors: number; tint: string; sign: string;
  /** Whether each end wall (towards -along and +along) looks onto a road and needs windows. */
  ends?: [boolean, boolean];
}
/** A rectangle: centre, half length along its own X, half depth, and yaw. */
export interface Rect { x: number; z: number; yaw: number; halfLength: number; halfDepth: number }
export interface Spot { x: number; z: number; yaw: number }

export interface StreetPlan { segments: Segment[]; plots: Plot[]; walls: Rect[]; footpaths: Spot[] }

export const BAY = 3;
export const DEPTH = 6;
const TINTS = ["#f0ddb4", "#d9a08c", "#b9cfc4", "#efe6d2", "#e6c07f", "#c4cbe0", "#d7b7c9", "#cfd8a8"];
const SIGNS = ["Chai", "Medical", "Mobile", "Store", "Tyre", "Misal", "Laundry", "Hardware", "Xerox", "Salon", "Sweets"];
const GROUND_BAYS = ["Shop", "Shop", "Shutter", "Gate"];

export function segmentsOf(roads: Road[]): Segment[] {
  return roads.flatMap((road) => Array.from({ length: road.points.length / 2 - 1 }, (_, i) => {
    const [x, z, bx, bz] = road.points.slice(i * 2, i * 2 + 4) as [number, number, number, number];
    const length = Math.hypot(bx - x, bz - z);
    return { road, x, z, dx: (bx - x) / length, dz: (bz - z) / length, length };
  }));
}

export function distanceToSegment(s: Segment, x: number, z: number): number {
  const t = Math.max(0, Math.min(s.length, (x - s.x) * s.dx + (z - s.z) * s.dz));
  return Math.hypot(x - s.x - s.dx * t, z - s.z - s.dz * t);
}

/** True within `margin` of another road's carriageway (`footpath` adds its pavement). */
function onOtherRoad(segments: Segment[], own: Road, x: number, z: number, margin: number, footpath: boolean): boolean {
  return segments.some((s) => s.road !== own &&
    distanceToSegment(s, x, z) < s.road.width / 2 + (footpath ? s.road.footpath : 0) + margin);
}

export function inside(r: Rect, x: number, z: number, margin = 0): boolean {
  const cos = Math.cos(r.yaw), sin = Math.sin(r.yaw), dx = x - r.x, dz = z - r.z;
  // Local X is (cos, -sin), local Z is (sin, cos).
  return Math.abs(dx * cos - dz * sin) < r.halfLength + margin && Math.abs(dx * sin + dz * cos) < r.halfDepth + margin;
}

export function buildPlan(roads: Road[], seed: number): StreetPlan {
  const rng = createRng(seed);
  const pick = <T>(list: T[]) => list[Math.floor(rng() * list.length)]!;
  const segments = segmentsOf(roads);
  const plots: Plot[] = [], walls: Rect[] = [], footpaths: Spot[] = [], taken: Rect[] = [];

  for (const s of segments) {
    for (const side of [-1, 1]) {
      const nx = -s.dz * side, nz = s.dx * side; // from the road out to the footpath
      const yaw = Math.atan2(nx, nz);
      const frontage = s.road.width / 2 + s.road.footpath;
      const at = (along: number, out: number): [number, number] =>
        [s.x + s.dx * along + nx * out, s.z + s.dz * along + nz * out];

      for (let along = BAY / 2; along < s.length; along += BAY) {
        const [x, z] = at(along, s.road.width / 2 + s.road.footpath / 2);
        // Earlier roads keep their pavement through a junction; later ones stop short of it.
        const first = roads.indexOf(s.road) === 0;
        if (!onOtherRoad(segments, s.road, x, z, BAY / 2 - 0.2, !first)) footpaths.push({ x, z, yaw: yaw + Math.PI });
      }

      /** Is the strip from the frontage back to the building's rear free of roads and other buildings? */
      const free = (from: number, to: number) => {
        for (let a = from + 0.1; a <= to; a += 0.7) {
          for (const depth of [0.05, DEPTH / 2, DEPTH - 0.1]) {
            const [x, z] = at(a, frontage + depth);
            if (onOtherRoad(segments, s.road, x, z, 0, true)) return false;
            if (taken.some((r) => inside(r, x, z, -0.05))) return false;
          }
        }
        return true;
      };
      let along = 0;
      while (along + BAY <= s.length + 0.01) {
        if (!free(along, along + BAY)) {
          along += 0.5;
          continue;
        }
        const wanted = 2 + Math.floor(rng() * 3);
        let count = 1;
        while (count < wanted && along + (count + 1) * BAY <= s.length + 0.01 && free(along, along + (count + 1) * BAY)) count++;
        const length = count * BAY, mid = along + length / 2;
        const [x, z] = at(mid, frontage);
        const exposed = (a: number) => {
          const [ex, ez] = at(a, frontage + DEPTH / 2);
          return onOtherRoad(segments, s.road, ex, ez, 1.5, true);
        };
        // The facade's own "along" axis is (cos yaw, -sin yaw), which runs with or against the road.
        const forward = Math.cos(yaw) * s.dx - Math.sin(yaw) * s.dz > 0;
        const low = exposed(along - 1), high = exposed(along + length + 1);
        plots.push({
          x, z, yaw, ends: forward ? [low, high] : [high, low], bays: Array.from({ length: count }, () => pick(GROUND_BAYS)),
          floors: 1 + Math.floor(rng() * 3.4), tint: pick(TINTS), sign: pick(SIGNS),
        });
        const [cx, cz] = at(mid, frontage + DEPTH / 2);
        taken.push({ x: cx, z: cz, yaw, halfLength: length / 2, halfDepth: DEPTH / 2 });
        along += length;
      }

      // One solid wall along the frontage, broken only where another road's mouth opens.
      let start = -1;
      for (let a = 0; a <= s.length + 0.5; a += 0.5) {
        const [x, z] = at(Math.min(a, s.length), frontage + 0.1);
        const open = a > s.length || onOtherRoad(segments, s.road, x, z, 0, true);
        if (!open && start < 0) start = a;
        if (open && start >= 0) {
          const end = a - 0.5, [wx, wz] = at((start + end) / 2, frontage + 0.5);
          walls.push({ x: wx, z: wz, yaw, halfLength: (end - start) / 2, halfDepth: 0.5 });
          start = -1;
        }
      }
    }
  }
  return { segments, plots, walls, footpaths };
}
