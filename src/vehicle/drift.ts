import { clamp, DEG } from "../core/math";
import type { VehicleConfig } from "./types";

type Settings = VehicleConfig["drift"];

/** Decides when a slide counts as a drift, with separate start and end delays. */
export class DriftTracker {
  active = false;
  duration = 0;
  /** Largest slip angle of the current or last drift, radians. */
  peak = 0;
  private timer = 0;

  reset(): void {
    this.active = false;
    this.duration = this.peak = this.timer = 0;
  }

  /** Returns "start" or "end" on the tick the state changes. */
  update(c: Settings, slip: number, speed: number, airborne: boolean, dt: number): "start" | "end" | null {
    const angle = Math.abs(slip);
    const fast = speed * 3.6 > c.minSpeedKmh;
    if (!this.active) {
      this.timer = angle > c.startDeg * DEG && fast && !airborne ? this.timer + dt : 0;
      if (this.timer < c.startDelay) return null;
      this.active = true;
      this.timer = this.duration = 0;
      this.peak = angle;
      return "start";
    }
    this.duration += dt;
    this.peak = Math.max(this.peak, angle);
    this.timer = angle < c.endDeg * DEG || !fast ? this.timer + dt : 0;
    if (this.timer < c.endDelay) return null;
    this.active = false;
    this.timer = 0;
    return "end";
  }
}

/**
 * Yaw torque that eases a slide toward the angle the steering asks for: none steered straightens it,
 * full lock holds `holdAngleDeg`. It fades out on big spins, which stay spins. Positive turns left.
 */
export function holdTorque(c: Settings, slip: number, slipRate: number, steer: number): number {
  const deg = Math.abs(slip) / DEG;
  if (deg < c.endDeg) return 0;
  const fade = clamp((c.holdMaxDeg - deg) / (c.holdMaxDeg - c.holdFadeDeg), 0, 1);
  // Turning left leaves the direction of travel to the right of the nose (positive slip).
  const target = -steer * c.holdAngleDeg * DEG;
  const torque = (target - slip) * c.holdStiffness - slipRate * c.holdDamping;
  return clamp(torque, -c.holdTorque, c.holdTorque) * fade;
}
