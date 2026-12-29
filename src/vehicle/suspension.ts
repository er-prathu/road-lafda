import type { VehicleConfig } from "./types";

const BUMP_STOP = 120_000; // N/m once travel is used up

/** Force along the ground normal for one wheel. `other` is the opposite wheel on the axle. */
export function suspensionLoad(
  s: VehicleConfig["suspension"], compression: number, speed: number, other: number,
): number {
  const stop = compression > s.travel ? (compression - s.travel) * BUMP_STOP : 0;
  return Math.max(0, s.spring * compression + s.damper * speed + s.antiRoll * (compression - other) + stop);
}
