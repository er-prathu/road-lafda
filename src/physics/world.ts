import RAPIER from "@dimforge/rapier3d-compat";
import { TICK } from "../core/loop";
import type { Quat, Vec3 } from "../core/math";

export interface Surface { grip: number; rolling: number }

export const SURFACES = {
  asphalt: { grip: 1, rolling: 1 },
  concrete: { grip: 0.95, rolling: 1 },
  dirt: { grip: 0.65, rolling: 2 },
  mud: { grip: 0.5, rolling: 4 },
} satisfies Record<string, Surface>;

export type SurfaceName = keyof typeof SURFACES;

/** High 16 bits: membership. Low 16 bits: what it collides with. */
export const GROUP = { static: 0x0001_ffff, player: 0x0002_ffff, traffic: 0x0004_ffff, prop: 0x0008_ffff } as const;
/** Wheel rays and the camera feel only the fixed world, so the car never rides or zooms in on traffic. */
const STATIC_ONLY = 0xffff_0001;

export interface RayHit { distance: number; normal: Vec3; surface: Surface }

let ready: Promise<void> | null = null;
export const initPhysics = () => (ready ??= RAPIER.init());

export class Physics {
  readonly world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  private surfaces = new Map<number, Surface>();
  private ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  private balls = new Map<number, RAPIER.Ball>();
  private identity = { x: 0, y: 0, z: 0, w: 1 };
  private sweep = { x: 0, y: 0, z: 0 };

  constructor() {
    this.world.timestep = TICK;
  }

  addBox(center: Vec3, half: Vec3, rotation: Quat, surface: SurfaceName, group: number = GROUP.static): void {
    this.addStatic(RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z), center, rotation, surface, group);
  }

  /** `rotation` turns the cylinder's +Y axis to where it should point. */
  addCylinder(center: Vec3, halfHeight: number, radius: number, rotation: Quat, surface: SurfaceName): void {
    this.addStatic(RAPIER.ColliderDesc.cylinder(halfHeight, radius), center, rotation, surface);
  }

  private addStatic(desc: RAPIER.ColliderDesc, center: Vec3, rotation: Quat, surface: SurfaceName, group: number = GROUP.static): void {
    desc.setTranslation(center.x, center.y, center.z).setRotation(rotation).setCollisionGroups(group);
    this.surfaces.set(this.world.createCollider(desc).handle, SURFACES[surface]);
  }

  /** Ray queries see new colliders only after a step. */
  step(): void {
    this.world.step();
  }

  /** Writes the closest hit into `out` and returns true, ignoring `exclude`. */
  raycast(origin: Vec3, dir: Vec3, maxDistance: number, exclude: RAPIER.RigidBody, out: RayHit): boolean {
    Object.assign(this.ray.origin, origin);
    Object.assign(this.ray.dir, dir);
    const hit = this.world.castRayAndGetNormal(
      this.ray, maxDistance, true, undefined, STATIC_ONLY, undefined, exclude);
    if (!hit) return false;
    out.distance = hit.timeOfImpact;
    out.normal.x = hit.normal.x;
    out.normal.y = hit.normal.y;
    out.normal.z = hit.normal.z;
    out.surface = this.surfaces.get(hit.collider.handle) ?? SURFACES.asphalt;
    return true;
  }

  /** Sweeps a ball from `from` to `to`. Returns how far it gets, 0..1. */
  sphereCast(from: Vec3, to: Vec3, radius: number, exclude: RAPIER.RigidBody): number {
    let ball = this.balls.get(radius);
    if (!ball) this.balls.set(radius, (ball = new RAPIER.Ball(radius)));
    this.sweep.x = to.x - from.x;
    this.sweep.y = to.y - from.y;
    this.sweep.z = to.z - from.z;
    const hit = this.world.castShape(from, this.identity, this.sweep, ball, 0, 1, true,
      undefined, STATIC_ONLY, undefined, exclude);
    return hit ? hit.time_of_impact : 1;
  }

  dispose(): void {
    this.world.free();
    this.surfaces.clear();
  }
}
