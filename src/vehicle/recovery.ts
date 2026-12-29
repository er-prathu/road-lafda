import type { Vec3 } from "../core/math";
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

/** Remembers a safe pose, notices when the car is stuck, and returns where to put it back. */
export class Recovery {
  stuck: "blocked" | "upsideDown" | null = null;
  private safe: Pose;
  private target: Pose;
  private safeTimer = 0;
  private held = 0;
  private blocked = 0;
  private flipped = 0;

  constructor(spawn: Pose) {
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
    Object.assign(this.target, this.safe);
    this.target.y += 0.3;
    return this.target;
  }
}
