import type { VehicleConfig, VehicleState, Zone } from "./types";

type Settings = VehicleConfig["damage"];

/** Applies a hit given as a speed change in m/s. Returns the zone's new stage, or null if unchanged. */
export function applyHit(c: Settings, damage: VehicleState["damage"], zone: Zone, speedChange: number): number | null {
  const stages = speedChange >= c.twoStageHit ? 2 : speedChange >= c.oneStageHit ? 1 : 0;
  const next = Math.min(2, damage[zone] + stages);
  if (next === damage[zone]) return null;
  damage[zone] = next;
  return next;
}

/** Share of drive force left. Damage never stops the car. */
export function powerScale(c: Settings, d: VehicleState["damage"]): number {
  return 1 - (c.maxPowerLoss * (d.front + d.rear + d.left + d.right)) / 8;
}
