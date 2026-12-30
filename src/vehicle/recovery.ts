import type { Vec3 } from "../core/math";
import { roadPose, type RoadLine } from "./roadPose";
import type { VehicleConfig } from "./types";
import type { Pose } from "./vehicle";

interface Situation {
  position: Vec3;
  forward: Vec3;
  upY: number;
  speed: number;
  grounded: boolean;
  throttle: number;
  recover: boolean;
}

/**
 * Notices when the car is stuck and returns where to put it back: onto the nearest road, or with no roads
 * given, to the last safe pose it remembers.
 */
export class Recovery {
  stuck: "blocked" | "upsideDown" | null = null;
  private safe: Pose;
  private target: Pose;
  private safeTimer = 0;
  private held = 0;
  private blocked = 0;
  private flipped = 0;
  private readonly ground: number;

  constructor(spawn: Pose, private readonly roads: RoadLine[] = []) {
    this.ground = spawn.y;
    this.safe = { ...spawn };
    this.target = { ...spawn };
  }

  update(c: VehicleConfig["recovery"], s: Situation, dt: number): Pose | null {
    this.safeTimer += dt;
    if (this.safeTimer >= c.safeInterval && s.upY > 0.95 && s.grounded) {
      this.safeTimer = 0;
      this.safe.x = s.position.x;
      this.safe.y = s.position.y;
      this.safe.z = s.position.z;
      this.safe.yaw = Math.atan2(-s.forward.x, -s.forward.z);
    }

    const still = s.speed < c.stuckSpeed;
    this.blocked = still && s.throttle > 0.5 ? this.blocked + dt : still ? this.blocked : 0;
    this.flipped = still && s.upY < 0.3 ? this.flipped + dt : 0;
    this.stuck = this.flipped >= c.upsideDownSeconds ? "upsideDown" : this.blocked >= c.stuckSeconds ? "blocked" : null;

    this.held = s.recover ? this.held + dt : 0;
    if (this.held < c.holdSeconds) return null;
    this.held = -Infinity; // once per press
    this.blocked = this.flipped = 0;
    this.stuck = null;
    if (roadPose(this.roads, s.position.x, s.position.z, s.forward.x, s.forward.z, this.target)) this.target.y = this.ground;
    else Object.assign(this.target, this.safe);
    this.target.y += 0.3;
    return this.target;
  }
}
