import { clamp } from "../core/math";
import type { VehicleConfig } from "./types";

/** Automatic gearbox. Drive force follows a power curve; gears set RPM and shift pauses. */
export class Drivetrain {
  gear = 1;
  rpm: number;
  private cut = 0;
  private sinceShift = 10;
  private stoppedBraking = 0;

  constructor(private config: VehicleConfig) {
    this.rpm = config.drive.idleRpm;
  }

  reset(): void {
    this.gear = 1;
    this.rpm = this.config.drive.idleRpm;
    this.cut = 0;
    this.sinceShift = 10;
    this.stoppedBraking = 0;
  }

  get reversing(): boolean {
    return this.gear < 0;
  }

  /**
   * Returns the total driving force in newtons (negative when reversing) and updates gear and RPM.
   * In reverse the brake pedal drives and the throttle brakes.
   */
  update(speed: number, throttle: number, brake: number, dt: number): number {
    const d = this.config.drive;

    if (this.gear > 0) {
      this.stoppedBraking = Math.abs(speed) < 0.5 && brake > 0.1 && throttle < 0.1 ? this.stoppedBraking + dt : 0;
      if (this.stoppedBraking >= 0.25) this.gear = -1;
    } else if (throttle > 0.1 && speed > -0.5) {
      this.gear = 1;
      this.stoppedBraking = 0;
    }

    const wheelRpm = (Math.abs(speed) / this.config.wheels.radius) * (60 / (2 * Math.PI));
    this.sinceShift += dt;
    this.cut = Math.max(0, this.cut - dt);

    if (this.gear > 0 && this.sinceShift >= d.shiftGap) {
      const rpm = wheelRpm * d.gearRatios[this.gear - 1]!;
      if (rpm > d.shiftUpRpm && this.gear < d.gearRatios.length) this.shift(1);
      else if (rpm < d.shiftDownRpm && this.gear > 1) this.shift(-1);
    }

    const ratio = d.gearRatios[Math.max(0, this.gear - 1)]!;
    const free = d.idleRpm + (d.limitRpm - d.idleRpm) * 0.3 * (this.gear > 0 ? throttle : brake);
    const target = clamp(Math.max(wheelRpm * ratio, Math.abs(speed) < 3 ? free : d.idleRpm), d.idleRpm, d.limitRpm);
    this.rpm += (target - this.rpm) * Math.min(1, dt * 12);

    if (this.gear < 0) {
      const limit = d.reverseSpeedKmh / 3.6;
      return -speed < limit ? -brake * d.reverseForce : 0;
    }
    if (this.cut > 0) return 0;
    return throttle * Math.min(d.peakForce, d.power / Math.max(Math.abs(speed), 1));
  }

  private shift(step: number): void {
    this.gear += step;
    this.sinceShift = 0;
    this.cut = this.config.drive.shiftCut;
  }
}
