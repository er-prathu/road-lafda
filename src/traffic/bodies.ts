/**
 * Physical form for the rickshaws. They are moved kinematically until a collision is about to happen, then
 * become dynamic with their own mass, so hitting one behaves like hitting a rickshaw rather than a wall.
 */
import RAPIER from "@dimforge/rapier3d-compat";
import { TICK } from "../core/loop";
import { GROUP, type Physics } from "../physics/world";
import { KINDS, type Player, type Traffic } from "./traffic";

const HEIGHT = 0.8, RECOVER = 4, HIDDEN = -50;
/** Bodies further than this from the player are parked out of the way: nothing can touch them. */
const NEAR = 60;

export class TrafficBodies {
  private readonly bodies: RAPIER.RigidBody[];
  private readonly seen: number[];
  private readonly dynamic: boolean[];
  private readonly commanded: { x: number; z: number }[];
  private readonly parked: boolean[];
  private readonly move = { x: 0, y: 0, z: 0 };
  private readonly turn = { x: 0, y: 0, z: 0, w: 1 };

  constructor(physics: Physics, private readonly traffic: Traffic) {
    this.bodies = traffic.agents.map((agent) => {
      const size = KINDS[agent.kind]!;
      const body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()
        .setCanSleep(false).enabledRotations(false, true, false));
      physics.world.createCollider(RAPIER.ColliderDesc.cuboid(size.halfWidth, HEIGHT, size.halfLength)
        .setMass(size.mass).setFriction(0.3).setCollisionGroups(GROUP.traffic), body);
      return body;
    });
    this.seen = traffic.agents.map(() => -1);
    this.dynamic = traffic.agents.map(() => false);
    this.commanded = traffic.agents.map(() => ({ x: 0, z: 0 }));
    this.parked = traffic.agents.map(() => false);
  }

  private place(i: number, instantly: boolean): void {
    const a = this.traffic.agents[i]!, body = this.bodies[i]!;
    this.move.x = a.x;
    this.move.y = a.active && !this.parked[i] ? HEIGHT : HIDDEN;
    this.move.z = a.z;
    const half = Math.atan2(-a.dx, -a.dz) / 2;
    this.turn.y = Math.sin(half);
    this.turn.w = Math.cos(half);
    if (instantly) {
      body.setTranslation(this.move, true);
      body.setRotation(this.turn, true);
    } else {
      body.setNextKinematicTranslation(this.move);
      body.setNextKinematicRotation(this.turn);
    }
  }

  private soften(i: number, dynamic: boolean): void {
    if (this.dynamic[i] === dynamic) return;
    this.dynamic[i] = dynamic;
    this.bodies[i]!.setBodyType(dynamic ? RAPIER.RigidBodyType.Dynamic : RAPIER.RigidBodyType.KinematicPositionBased, true);
  }

  /** Before the physics step. */
  tick(player: Player): void {
    for (let i = 0; i < this.bodies.length; i++) {
      const a = this.traffic.agents[i]!, body = this.bodies[i]!;
      const far = a.hit === 0 && Math.hypot(a.x - player.x, a.z - player.z) > NEAR;
      if (a.teleports !== this.seen[i] || far !== this.parked[i]) {
        this.seen[i] = a.teleports;
        this.parked[i] = far;
        this.soften(i, false);
        this.place(i, true);
      }
      if (!a.active || far || a.hit > 0) continue;
      // Will the two outlines overlap within a few ticks?
      const rx = player.x - a.x + (player.vx - a.dx * a.speed) * TICK * 5;
      const rz = player.z - a.z + (player.vz - a.dz * a.speed) * TICK * 5;
      const along = Math.abs(player.dx * a.dx + player.dz * a.dz), across = Math.abs(player.dx * a.dz - player.dz * a.dx);
      const size = KINDS[a.kind]!;
      const close = Math.abs(rx * a.dx + rz * a.dz) < size.halfLength + along * player.halfLength + across * player.halfWidth + 0.3 &&
        Math.abs(rx * a.dz - rz * a.dx) < size.halfWidth + along * player.halfWidth + across * player.halfLength + 0.3;
      this.soften(i, close);
      if (close) {
        this.commanded[i]!.x = (a.x - body.translation().x) / TICK;
        this.commanded[i]!.z = (a.z - body.translation().z) / TICK;
        this.move.x = this.commanded[i]!.x;
        this.move.y = 0;
        this.move.z = this.commanded[i]!.z;
        body.setLinvel(this.move, true);
      } else this.place(i, false);
    }
  }

  /** After the physics step: a changed velocity means it was hit. */
  postStep(dt: number): void {
    for (let i = 0; i < this.bodies.length; i++) {
      const a = this.traffic.agents[i]!, body = this.bodies[i]!;
      if (!this.dynamic[i]) continue;
      const v = body.linvel(), wanted = this.commanded[i]!;
      if (a.hit === 0 && Math.hypot(v.x - wanted.x, v.z - wanted.z) > 0.7) a.hit = RECOVER;
      if (a.hit === 0) continue;
      const at = body.translation(), q = body.rotation();
      const yaw = 2 * Math.atan2(q.y, q.w);
      a.x = at.x;
      a.z = at.z;
      a.dx = -Math.sin(yaw);
      a.dz = -Math.cos(yaw);
      a.speed = Math.hypot(v.x, v.z);
      a.hit -= dt;
      if (a.hit <= 0) {
        a.hit = 0;
        this.soften(i, false);
        this.traffic.rejoin(a);
      }
    }
  }
}
