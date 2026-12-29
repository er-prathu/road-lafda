import type RAPIER from "@dimforge/rapier3d-compat";
import { PerspectiveCamera, Quaternion, Vector3 } from "three";
import type settings from "../../content/camera.json";
import { clamp, lerp } from "../core/math";
import type { Physics } from "../physics/world";
import { fitFov } from "./fov";

export type CameraSettings = typeof settings;

const smooth = (dt: number, lag: number) => 1 - Math.exp(-dt / Math.max(lag, 1e-3));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Chase and hood views. Reads interpolated car state only. */
export class ChaseCamera {
  readonly camera = new PerspectiveCamera(62, 1, 0.1, 800);
  mode: "chase" | "hood" = "chase";
  private yaw = 0;
  private reach = 1;
  private height = 0;
  private shakeAmount = 0;
  private boost = 0;
  private time = 0;
  private fresh = true;
  private readonly forward = new Vector3();
  private readonly look = new Vector3();
  private readonly wanted = new Vector3();

  constructor(public settings: CameraSettings, private physics: Physics, private body: RAPIER.RigidBody) {}

  toggle(): void {
    this.mode = this.mode === "chase" ? "hood" : "chase";
    this.fresh = true;
  }

  snap(): void {
    this.fresh = true;
  }

  shake(severity: number): void {
    this.shakeAmount = Math.max(this.shakeAmount, severity);
  }

  update(position: Vector3, rotation: Quaternion, velocity: { x: number; z: number }, boosting: boolean, dt: number): void {
    const s = this.settings;
    const camera = this.camera;
    const speed = Math.hypot(velocity.x, velocity.z);
    this.forward.set(0, 0, -1).applyQuaternion(rotation);
    const heading = Math.atan2(this.forward.x, this.forward.z);
    let target = heading;
    // While sliding forwards, lean the view toward where the car is actually going.
    if (speed > 3 && velocity.x * this.forward.x + velocity.z * this.forward.z > 0) {
      const travel = Math.atan2(velocity.x, velocity.z);
      target = heading + wrap(travel - heading) * 0.6;
    }
    this.yaw = this.fresh ? target : this.yaw + wrap(target - this.yaw) * smooth(dt, s.lag);
    this.height = this.fresh ? position.y : lerp(this.height, position.y, smooth(dt, s.lag));

    const fast = clamp((speed * 3.6) / s.fovSpeedKmh, 0, 1);
    this.boost = lerp(this.boost, boosting ? s.nitroFov : 0, smooth(dt, s.lag));
    const fov = fitFov(lerp(s.fov, s.fovFast, fast) + this.boost, camera.aspect);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    if (this.mode === "hood") {
      camera.position.set(0, 1.25, -0.45).applyQuaternion(rotation).add(position);
      this.look.set(0, 1.1, -10).applyQuaternion(rotation).add(position);
    } else {
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      const ahead = s.lookAhead * fast;
      this.look.set(position.x + sin * ahead, this.height + s.lookHeight, position.z + cos * ahead);
      this.wanted.set(position.x - sin * s.distance, this.height + s.height, position.z - cos * s.distance);
      const free = this.physics.sphereCast(this.look, this.wanted, s.radius, this.body);
      const time = free < this.reach ? s.pullInTime : s.easeOutTime;
      this.reach = this.fresh ? free : lerp(this.reach, free, smooth(dt, time));
      camera.position.lerpVectors(this.look, this.wanted, this.reach);
    }

    this.time += dt;
    this.shakeAmount *= Math.exp(-dt * 6);
    const jolt = this.shakeAmount * s.shake;
    camera.position.x += Math.sin(this.time * 71) * jolt;
    camera.position.y += Math.sin(this.time * 97) * jolt;
    camera.lookAt(this.look);
    this.fresh = false;
  }
}
