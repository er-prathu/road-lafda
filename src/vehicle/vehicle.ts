import RAPIER from "@dimforge/rapier3d-compat";
import type { EventQueue } from "../core/events";
import {
  add, addScaled, clamp, copy, cross, DEG, dot, lerp, normalize, quat, quatFromYaw, rotate, set, sub, vec3, type Vec3,
} from "../core/math";
import { GROUP, SURFACES, type Physics, type RayHit } from "../physics/world";
import { applyHit, powerScale } from "./damage";
import { DriftTracker, holdTorque } from "./drift";
import { Drivetrain } from "./drivetrain";
import { Nitro } from "./nitro";
import { Recovery } from "./recovery";
import type { RoadLine } from "./roadPose";
import { suspensionLoad } from "./suspension";
import { gripScale, sideCurve } from "./tyre";
import type { DriveInput, VehicleConfig, VehicleEvents, VehicleState, WheelState } from "./types";

const G = 9.81;
/** Wheel order: front-left, front-right, rear-left, rear-right. */
const SIDE = [-1, 1, -1, 1] as const;
const FRONT = [true, true, false, false] as const;

export interface Pose { x: number; y: number; z: number; yaw: number }

/** One rigid body on four raycast wheels. We compute tyre forces; Rapier moves the body. */
export class Vehicle {
  readonly body: RAPIER.RigidBody;
  readonly state: VehicleState;
  private collider: RAPIER.Collider;
  private drivetrain: Drivetrain;
  private steer = 0;
  private handbrakeGrip = 1;
  private hits: RayHit[] = [0, 1, 2, 3].map(() => ({ distance: 0, normal: vec3(), surface: SURFACES.asphalt }));
  private drift = new DriftTracker();
  private nitro = new Nitro();
  private recovery: Recovery;
  private airTime = 0;
  private airStartY = 0;
  private airPeakY = 0;
  private before = vec3();
  private impactCooldown = 0;
  /** Increases whenever the car is teleported, so renderers stop interpolating. */
  teleports = 0;

  // Scratch vectors, reused every tick.
  private readonly com = vec3();
  private readonly fwd = vec3();
  private readonly up = vec3();
  private readonly right = vec3();
  private readonly down = vec3();
  private readonly mount = vec3();
  private readonly point = vec3();
  private readonly contacts = [vec3(), vec3(), vec3(), vec3()];
  private readonly wFwd = vec3();
  private readonly wSide = vec3();
  private readonly contactVels = [vec3(), vec3(), vec3(), vec3()];
  private readonly force = vec3();
  private readonly tmp = vec3();
  private readonly rn = vec3();
  private readonly invQ = quat();

  constructor(
    private physics: Physics,
    public config: VehicleConfig,
    spawn: Pose,
    private events: EventQueue<VehicleEvents>,
    roads: RoadLine[] = [],
  ) {
    this.body = physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).setCanSleep(false));
    const b = config.body;
    this.collider = physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(b.width / 2, b.height / 2, b.length / 2)
        .setTranslation(0, b.clearance + b.height / 2, 0)
        .setDensity(0)
        .setFriction(0.3)
        .setRestitution(0.1)
        .setCollisionGroups(GROUP.player),
      this.body,
    );
    this.drivetrain = new Drivetrain(config);
    this.state = {
      position: vec3(), rotation: quat(), velocity: vec3(), angularVelocity: vec3(),
      speed: 0, rpm: config.drive.idleRpm, gear: 1, airborne: false,
      slip: 0, drifting: false, nitro: 1, boosting: false, damage: { front: 0, rear: 0, left: 0, right: 0 }, stuck: false,
      wheels: [0, 1, 2, 3].map((): WheelState =>
        ({ contact: false, compression: 0, load: 0, slipAngle: 0, steer: 0, spin: 0, surfaceGrip: 1 })),
    };
    this.recovery = new Recovery(spawn, roads);
    this.applyConfig();
    this.reset(spawn);
  }

  /** Call after editing mass or size values. */
  applyConfig(): void {
    const b = this.config.body;
    this.body.setAdditionalMassProperties(
      b.mass, { x: 0, y: b.comHeight, z: 0 },
      { x: b.inertiaPitch, y: b.inertiaYaw, z: b.inertiaRoll }, { x: 0, y: 0, z: 0, w: 1 }, true);
    this.collider.setHalfExtents({ x: b.width / 2, y: b.height / 2, z: b.length / 2 });
    this.collider.setTranslationWrtParent({ x: 0, y: b.clearance + b.height / 2, z: 0 });
    this.body.recomputeMassPropertiesFromColliders();
  }

  reset(pose: Pose): void {
    const q = quatFromYaw(this.invQ, pose.yaw);
    this.body.setTranslation(pose, true);
    this.body.setRotation(q, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.drivetrain.reset();
    this.steer = 0;
    this.handbrakeGrip = 1;
    this.airTime = 0;
    this.impactCooldown = 0.5;
    this.drift.reset();
    this.state.drifting = this.state.boosting = this.state.stuck = false;
    this.state.slip = 0;
    this.teleports++;
    set(this.before, 0, 0, 0);
    this.readState();
  }

  /** Clears damage and refills nitro. */
  repair(): void {
    const d = this.state.damage;
    d.front = d.rear = d.left = d.right = 0;
    this.nitro.tank = this.state.nitro = 1;
  }

  private readState(): void {
    const s = this.state;
    this.body.translation(s.position);
    this.body.rotation(s.rotation);
    this.body.linvel(s.velocity);
    this.body.angvel(s.angularVelocity);
  }

  /** Before the physics step: turn input into forces. They act through every solver sub-step. */
  tick(input: DriveInput, dt: number): void {
    const c = this.config;
    const s = this.state;
    this.body.resetForces(true);
    this.body.resetTorques(true);
    this.readState();
    const q = s.rotation;
    rotate(this.fwd, q, 0, 0, -1);
    rotate(this.up, q, 0, 1, 0);
    rotate(this.right, q, 1, 0, 0);
    set(this.down, -this.up.x, -this.up.y, -this.up.z);
    add(this.com, s.position, rotate(this.tmp, q, 0, c.body.comHeight, 0));
    s.speed = dot(s.velocity, this.fwd);
    copy(this.before, s.velocity);

    // 1. Steering eases in and returns a little faster.
    const target = clamp(input.steer, -1, 1);
    const returning = Math.abs(target) < Math.abs(this.steer) || target * this.steer < 0;
    const rate = dt / (returning ? c.steering.returnTime : c.steering.turnInTime);
    this.steer += clamp(target - this.steer, -rate, rate);
    const speedShare = clamp((Math.abs(s.speed) * 3.6) / c.steering.minDegSpeedKmh, 0, 1);
    let steerAngle = this.steer * lerp(c.steering.maxDeg, c.steering.minDeg, speedShare) * DEG;

    // Body slip, and counter-steer help once the car is properly sideways.
    const sideways = dot(s.velocity, this.right);
    const slip = Math.hypot(s.speed, sideways) > 3 && s.speed > 0 ? Math.atan2(sideways, s.speed) : 0;
    const slipRate = (slip - s.slip) / dt;
    s.slip = slip;
    // Assists start with the angle, not with the slower "drifting" state, so a flick is caught in time.
    const sliding = Math.abs(slip) > c.drift.startDeg * DEG && Math.abs(s.speed) * 3.6 > c.drift.minSpeedKmh;
    if (sliding || s.drifting) {
      steerAngle = clamp(steerAngle + c.drift.counterSteer * s.slip, -c.steering.maxDeg * DEG, c.steering.maxDeg * DEG);
    }

    let driveForce = this.drivetrain.update(s.speed, input.throttle, input.brake, dt);
    const reversing = this.drivetrain.reversing;
    const wasBoosting = s.boosting;
    s.boosting = this.nitro.update(c.nitro, input.nitro && !reversing && input.throttle > 0, s.drifting, dt);
    s.nitro = this.nitro.tank;
    if (s.boosting !== wasBoosting) this.events.emit("vehicle.nitro", { phase: s.boosting ? "start" : "end" });
    driveForce *= powerScale(c.damage, s.damage) * (s.boosting ? 1 + c.nitro.boost : 1);
    const brakePedal = reversing ? input.throttle : input.brake;
    s.gear = this.drivetrain.gear;
    s.rpm = this.drivetrain.rpm;

    this.handbrakeGrip = input.handbrake
      ? c.tyres.handbrakeGrip
      : Math.min(1, this.handbrakeGrip + ((1 - c.tyres.handbrakeGrip) * dt) / c.tyres.handbrakeRecover);

    // 2. Find the ground under each wheel.
    const radius = c.wheels.radius;
    const staticSag = (c.body.mass * G) / 4 / c.suspension.spring;
    const mountY = radius + c.suspension.travel - staticSag;
    let grounded = 0;
    for (let i = 0; i < 4; i++) {
      const wheel = s.wheels[i]!;
      rotate(this.mount, q, (SIDE[i]! * c.wheels.track) / 2, mountY, ((FRONT[i] ? -1 : 1) * c.wheels.wheelbase) / 2);
      add(this.mount, this.mount, s.position);
      const hit = this.hits[i]!;
      wheel.contact = this.physics.raycast(this.mount, this.down, radius + c.suspension.travel, this.body, hit);
      wheel.compression = wheel.contact ? c.suspension.travel + radius - hit.distance : 0;
      wheel.steer = FRONT[i] ? steerAngle : 0;
      if (wheel.contact) {
        grounded++;
        addScaled(this.contacts[i]!, this.mount, this.down, hit.distance);
      }
    }
    s.airborne = grounded === 0;

    const planarSpeed = Math.hypot(s.velocity.x, s.velocity.z);
    const lowSpeed = clamp(1 - planarSpeed, 0, 1);
    const shareMass = c.body.mass / 4;

    // Read every contact velocity before pushing anything, so no wheel reacts to another's impulse.
    for (let i = 0; i < 4; i++) {
      if (s.wheels[i]!.contact) this.body.velocityAtPoint(this.contacts[i]!, this.contactVels[i]!);
    }

    // 3-7. Suspension, then tyre forces, per wheel.
    for (let i = 0; i < 4; i++) {
      const wheel = s.wheels[i]!;
      wheel.load = 0;
      wheel.slipAngle = 0;
      if (!wheel.contact) {
        wheel.spin += (s.speed / radius) * dt;
        continue;
      }
      const hit = this.hits[i]!;
      const contact = this.contacts[i]!;
      const n = hit.normal;
      wheel.surfaceGrip = hit.surface.grip;

      const contactVel = this.contactVels[i]!;
      const compressionSpeed = clamp(-dot(contactVel, n) / Math.max(dot(n, this.up), 0.5), -2, 2);
      wheel.load = suspensionLoad(c.suspension, wheel.compression, compressionSpeed, s.wheels[i ^ 1]!.compression);
      this.apply(n, wheel.load, contact);

      const sin = Math.sin(wheel.steer), cos = Math.cos(wheel.steer);
      rotate(this.wFwd, q, sin, 0, -cos);
      normalize(this.wFwd, addScaled(this.wFwd, this.wFwd, n, -dot(this.wFwd, n)));
      cross(this.wSide, this.wFwd, n);
      const vForward = dot(contactVel, this.wFwd);
      const vSide = dot(contactVel, this.wSide);
      wheel.spin += (vForward / radius) * dt;

      // Tyre forces act partway up toward the centre of mass to limit body roll.
      sub(this.tmp, this.com, contact);
      addScaled(this.point, contact, this.up, dot(this.tmp, this.up) * c.tyres.forceHeight);

      const front = FRONT[i]!;
      let forward = front ? driveForce / 2 : 0;
      let braking = (brakePedal * c.brakes.maxG * c.body.mass * G * (front ? c.brakes.frontShare : 1 - c.brakes.frontShare)) / 2;
      if (!front && input.handbrake) braking += c.brakes.handbrakeForce / 2;
      braking += (c.aero.rolling * hit.surface.rolling * c.body.mass * G) / 4;
      // Braking must stop the wheel, never push it backwards.
      forward -= Math.sign(vForward) * Math.min(braking, (shareMass * Math.abs(vForward)) / dt);

      wheel.slipAngle = Math.atan2(vSide, Math.max(Math.abs(vForward), 1));
      const limit = c.tyres.grip * hit.surface.grip * wheel.load;
      let side = -Math.sign(vSide) * sideCurve(c.tyres, wheel.slipAngle) * limit * (front ? 1 : this.handbrakeGrip * (s.drifting && input.throttle > 0.5 ? c.drift.rearGrip : 1));
      // Never reverse sideways motion within one tick; two wheels share each axle.
      const stop = (0.5 * this.effectiveMass(this.point, this.wSide) * Math.abs(vSide)) / dt;
      side = clamp(side, -stop, stop);

      if (lowSpeed > 0) {
        // Slip angles are meaningless near zero: cancel motion and gravity directly.
        side = lerp(side, shareMass * (-vSide / dt + G * this.wSide.y), lowSpeed);
        if (Math.abs(driveForce) < 1) {
          forward = lerp(forward, shareMass * (-vForward / dt + G * this.wFwd.y), lowSpeed);
        }
      }

      const k = gripScale(forward, side, limit);
      this.apply(this.wFwd, forward * k, this.point);
      this.apply(this.wSide, side * k, this.point);
    }

    this.applyBodyForces(input, grounded, sliding || s.drifting ? holdTorque(c.drift, slip, slipRate, this.steer) : 0);
  }

  private applyBodyForces(input: DriveInput, grounded: number, assist: number): void {
    const c = this.config;
    const s = this.state;
    const speed = Math.hypot(s.velocity.x, s.velocity.y, s.velocity.z);
    const drag = c.aero.drag * speed;
    this.body.addForce(set(this.force, -s.velocity.x * drag, -s.velocity.y * drag, -s.velocity.z * drag), true);

    if (grounded > 0 && speed * 3.6 > 80 && Math.abs(this.steer) < 0.15) {
      this.body.addTorque(scale3(this.force, this.up, -dot(s.angularVelocity, this.up) * c.aero.yawDamping), true);
    }
    if (assist !== 0 && grounded > 0) this.body.addTorque(scale3(this.force, this.up, assist), true);
    if (grounded === 0) {
      const pitch = (input.brake - input.throttle) * c.aero.airControl;
      this.body.addTorque(scale3(this.force, this.right, pitch), true);
      this.body.addTorque(scale3(this.force, this.up, -input.steer * c.aero.airControl), true);
    }
  }

  private apply(direction: Vec3, amount: number, at: Vec3): void {
    this.body.addForceAtPoint(scale3(this.force, direction, amount), at, true);
  }

  /** Mass felt by a push at `at` along `direction`, including the body's rotation. */
  private effectiveMass(at: Vec3, direction: Vec3): number {
    const b = this.config.body;
    const q = this.state.rotation;
    cross(this.rn, sub(this.tmp, at, this.com), direction);
    this.invQ.x = -q.x;
    this.invQ.y = -q.y;
    this.invQ.z = -q.z;
    this.invQ.w = q.w;
    const l = rotate(this.rn, this.invQ, this.rn.x, this.rn.y, this.rn.z);
    return 1 / (1 / b.mass + (l.x * l.x) / b.inertiaPitch + (l.y * l.y) / b.inertiaYaw + (l.z * l.z) / b.inertiaRoll);
  }

  /** After the physics step: publish state, detect impacts and air time, handle recovery. */
  postStep(input: DriveInput, dt: number): void {
    const s = this.state;
    this.readState();
    rotate(this.fwd, s.rotation, 0, 0, -1);
    rotate(this.up, s.rotation, 0, 1, 0);
    s.speed = dot(s.velocity, this.fwd);

    // A sudden velocity change that gravity cannot explain is a hit.
    this.impactCooldown = Math.max(0, this.impactCooldown - dt);
    set(this.tmp, s.velocity.x - this.before.x, 0, s.velocity.z - this.before.z);
    const change = Math.hypot(this.tmp.x, this.tmp.z);
    const c = this.config;
    if (change > c.damage.minHit && this.impactCooldown === 0) {
      rotate(this.right, s.rotation, 1, 0, 0);
      const along = dot(this.tmp, this.fwd), across = dot(this.tmp, this.right);
      // The push points away from the side that was hit.
      const zone = Math.abs(along) > Math.abs(across) ? (along < 0 ? "front" : "rear") : across < 0 ? "right" : "left";
      const stage = applyHit(c.damage, s.damage, zone, change);
      if (stage !== null) this.events.emit("vehicle.damaged", { zone, stage });
      this.events.emit("vehicle.impact",
        { speedChange: change, severity: clamp((change - 2) / 9, 0, 1), zone, x: s.position.x, z: s.position.z });
      this.impactCooldown = 0.5;
    }

    if (s.airborne) {
      if (this.airTime === 0) this.airStartY = this.airPeakY = s.position.y;
      this.airTime += dt;
      this.airPeakY = Math.max(this.airPeakY, s.position.y);
    } else {
      if (this.airTime > 0.3) {
        this.events.emit("vehicle.airborne", { duration: this.airTime, height: this.airPeakY - this.airStartY });
      }
      this.airTime = 0;
    }

    const drift = this.drift.update(c.drift, s.slip, Math.hypot(s.velocity.x, s.velocity.z), s.airborne, dt);
    s.drifting = this.drift.active;
    if (drift) this.events.emit("vehicle.drift", { phase: drift, duration: this.drift.duration, angle: this.drift.peak });

    const grounded = s.wheels.every((w) => w.contact);
    const speed = Math.hypot(s.velocity.x, s.velocity.y, s.velocity.z);
    const wasStuck = s.stuck;
    const action = this.recovery.update(c.recovery, {
      position: s.position, forward: this.fwd, upY: this.up.y, speed, grounded,
      throttle: Math.max(input.throttle, input.brake), recover: input.recover,
    }, dt);
    s.stuck = this.recovery.stuck !== null;
    if (s.stuck && !wasStuck) this.events.emit("vehicle.stuck", { reason: this.recovery.stuck! });
    if (action) {
      this.reset(action);
      this.events.emit("vehicle.recovered", { x: action.x, z: action.z });
    }
  }
}

const scale3 = (out: Vec3, a: Vec3, s: number) => set(out, a.x * s, a.y * s, a.z * s);
