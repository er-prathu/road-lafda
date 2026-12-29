import { clamp, DEG } from "../core/math";
import type { VehicleConfig } from "./types";

/** Share of peak side grip at a slip angle: rises to 1, then falls to the sliding value. */
export function sideCurve(t: VehicleConfig["tyres"], slipAngle: number): number {
  const a = Math.abs(slipAngle);
  const peak = t.peakDeg * DEG;
  if (a <= peak) {
    const x = a / peak;
    return x * (2 - x);
  }
  const k = clamp((a - peak) / (t.slideDeg * DEG - peak), 0, 1);
  return 1 - (1 - t.slideGrip) * k * k * (3 - 2 * k);
}

/** Scale factor that keeps combined forward and side force inside the grip circle. */
export function gripScale(forward: number, side: number, limit: number): number {
  const total = Math.hypot(forward, side);
  return total > limit && total > 0 ? limit / total : 1;
}
