/** Touch input state, free of the DOM so it can be tested. One entry per finger. */
import settings from "../../../content/touch.json";
import { emptyInput, type DriveInput } from "../../vehicle/types";

export type Zone = "gas" | "brake" | "reverse" | "nitro" | "drift" | "left" | "right" | "recover" | "horn";

/**
 * Progressive steering: full lock takes longer at speed, and letting go or changing side returns quickly.
 * `rise` is the time to full lock at a standstill.
 */
export function stepSteer(current: number, target: number, dt: number, kmh: number, rise = settings.riseSeconds): number {
  const returning = Math.abs(target) < Math.abs(current) || target * current < 0;
  const time = returning ? settings.returnSeconds : rise * (1 + Math.min(1, Math.abs(kmh) / settings.slowSteerKmh));
  const step = dt / time;
  return current + Math.max(-step, Math.min(step, target - current));
}

interface Finger { zone: Zone; carry: boolean }

export class TouchControls {
  autoGas = false;
  /** Analog steering target from the slider, or null when arrows steer. */
  slider: number | null = null;
  private readonly fingers = new Map<number, Finger>();
  private readonly held = new Set<Zone>();
  private readonly out = emptyInput();
  private carried = false;
  private stopped = 0;
  private steer = 0;

  /** A finger landed on, or slid to, a zone. Throttle carries over from gas into nitro and drift. */
  set(id: number, zone: Zone): void {
    let finger = this.fingers.get(id);
    if (!finger) this.fingers.set(id, (finger = { zone, carry: false }));
    finger.zone = zone;
    if (zone === "gas" || zone === "nitro") finger.carry = true;
    else if (zone === "brake" || zone === "reverse") finger.carry = false;
    this.refresh();
  }

  zoneOf(id: number): Zone | null {
    return this.fingers.get(id)?.zone ?? null;
  }

  release(id: number): void {
    if (this.fingers.delete(id)) this.refresh();
  }

  /** Forget every finger: interrupted touches, rotation, pause. */
  clear(): void {
    this.fingers.clear();
    if (this.slider !== null) this.slider = 0;
    this.steer = 0;
    this.stopped = 0;
    this.refresh();
  }

  isHeld(zone: Zone): boolean {
    return this.held.has(zone);
  }

  private readonly collect = (finger: Finger) => {
    this.held.add(finger.zone);
    if (finger.zone === "nitro" || (finger.zone === "drift" && finger.carry)) this.carried = true;
  };

  private refresh(): void {
    this.held.clear();
    this.carried = false;
    this.fingers.forEach(this.collect);
  }

  /**
   * `speed` is signed m/s along the nose. At a stop the brake is held back for `reverseHoldSeconds`, and the
   * gearbox then waits its own 0.25 s, so reverse takes about half a second. The reverse button is the same
   * pedal without that first wait: it brakes a car still rolling forward, then backs up.
   */
  read(dt: number, speed: number, gear: number): DriveInput {
    const reverse = this.held.has("reverse");
    const brake = reverse || this.held.has("brake");
    const target = this.slider ?? (this.held.has("right") ? 1 : 0) - (this.held.has("left") ? 1 : 0);
    this.steer = stepSteer(this.steer, target, dt, speed * 3.6, this.slider === null ? undefined : settings.sliderRiseSeconds);

    this.stopped = brake && gear > 0 && Math.abs(speed) < 0.5 ? this.stopped + dt : 0;
    const waiting = !reverse && brake && gear > 0 && Math.abs(speed) < 0.5 && this.stopped < settings.reverseHoldSeconds;

    const out = this.out;
    out.steer = this.steer;
    out.brake = brake && !waiting ? 1 : 0;
    out.throttle = !brake && (this.autoGas || this.held.has("gas") || this.carried) ? 1 : 0;
    out.handbrake = this.held.has("drift");
    out.nitro = this.held.has("nitro") && !brake;
    out.recover = this.held.has("recover");
    out.horn = this.held.has("horn");
    return out;
  }
}
