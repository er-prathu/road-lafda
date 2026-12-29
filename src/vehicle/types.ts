import type hatchback from "../../content/vehicles/hatchback.json";
import type { Quat, Vec3 } from "../core/math";

export type VehicleConfig = typeof hatchback;

/** What any controller (keyboard, gamepad, AI) asks of a vehicle. */
export interface DriveInput {
  steer: number; // -1 left .. 1 right
  throttle: number; // 0..1
  brake: number; // 0..1, reverses when held at a stop
  handbrake: boolean;
  nitro: boolean;
  horn: boolean;
  recover: boolean;
}

export const emptyInput = (): DriveInput =>
  ({ steer: 0, throttle: 0, brake: 0, handbrake: false, nitro: false, horn: false, recover: false });

export interface WheelState {
  contact: boolean;
  compression: number; // metres
  load: number; // newtons
  slipAngle: number; // radians
  steer: number; // radians, positive right
  spin: number; // radians, for visuals
  surfaceGrip: number;
}

export interface VehicleState {
  position: Vec3;
  rotation: Quat;
  velocity: Vec3;
  angularVelocity: Vec3;
  /** Signed speed along the nose, m/s. */
  speed: number;
  rpm: number;
  gear: number; // -1 reverse, 1..n
  airborne: boolean;
  wheels: WheelState[];
}

export interface VehicleEvents extends Record<string, unknown> {
  "vehicle.impact": { speedChange: number; severity: number; zone: "front" | "rear" | "left" | "right"; x: number; z: number };
  "vehicle.airborne": { duration: number; height: number };
  "vehicle.recovered": { x: number; z: number };
}
