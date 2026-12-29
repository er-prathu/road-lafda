import type { VehicleConfig } from "./types";

/** A tank that drains while used and refills from drifting. */
export class Nitro {
  tank = 1;

  /** Returns true while boost is applied this tick. */
  update(c: VehicleConfig["nitro"], wanted: boolean, drifting: boolean, dt: number): boolean {
    const boosting = wanted && this.tank > 0;
    if (boosting) this.tank = Math.max(0, this.tank - dt / c.seconds);
    else if (drifting) this.tank = Math.min(1, this.tank + c.driftRefillPerSecond * dt);
    return boosting;
  }
}
