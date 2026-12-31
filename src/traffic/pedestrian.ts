/**
 * A person walking a footpath route who can never be hit: they step out of the car's way early, and as a
 * last resort are held clear of its outline. They have no collision body.
 */
import { makePath, sample, type Path, type Sample } from "./path";
import type { Player } from "./traffic";

const RADIUS = 0.3, CLEAR = 0.15, NOTICE = 1.2, HOP = 6;

export class Pedestrian {
  x = 0; z = 0; dx = 0; dz = 1;
  /** Walk cycle, radians. */
  phase = 0;
  walking = false;
  /** True on the tick a dodge starts. */
  dodged = false;
  private s = 0;
  private way = 1;
  private pause = 0;
  private offX = 0;
  private offZ = 0;
  private alarmed = false;
  private readonly path: Path;
  private readonly at: Sample = { x: 0, z: 0, dx: 0, dz: 0 };

  /** `rest` is the wait at each end of the route; Infinity waits there until `go()`. */
  constructor(points: number[], private readonly speed: number, private readonly rest = 2.5) {
    this.path = makePath(points);
    if (rest === Infinity) this.pause = rest;
    this.update(0);
  }

  get resting(): boolean {
    return this.pause > 0;
  }

  /** Back to the start of the route. */
  reset(): void {
    this.s = this.offX = this.offZ = this.phase = 0;
    this.way = 1;
    this.pause = this.rest === Infinity ? this.rest : 0;
    this.walking = this.alarmed = this.dodged = false;
    this.update(0);
  }

  go(): void {
    this.pause = 0;
  }

  private update(moved: number): void {
    const p = sample(this.path, this.s, this.at);
    this.x = p.x + this.offX;
    this.z = p.z + this.offZ;
    this.dx = p.dx * this.way;
    this.dz = p.dz * this.way;
    this.phase = (this.phase + moved * 4.2) % (Math.PI * 2);
  }

  tick(dt: number, player: Player): void {
    // Where the car comes closest in the next moment.
    const rx = this.x - player.x, rz = this.z - player.z;
    const speed2 = player.vx * player.vx + player.vz * player.vz;
    const t = speed2 > 1 ? Math.max(0, Math.min(NOTICE, (rx * player.vx + rz * player.vz) / speed2)) : 0;
    const mx = rx - player.vx * t, mz = rz - player.vz * t;
    const miss = Math.hypot(mx, mz);
    const danger = miss < player.halfWidth + 1.2 && (speed2 > 1 || miss < player.halfLength);
    this.dodged = danger && !this.alarmed;
    this.alarmed = danger;

    let moved = 0;
    if (danger) {
      // Sideways from the car's path, away from the side it is passing.
      const length = Math.sqrt(speed2) || 1;
      let ax = -player.vz / length, az = player.vx / length;
      if (speed2 <= 1) [ax, az] = [rx / (miss || 1), rz / (miss || 1)];
      else if (ax * mx + az * mz < 0) [ax, az] = [-ax, -az];
      this.offX += ax * HOP * dt;
      this.offZ += az * HOP * dt;
      this.walking = false;
    } else {
      // Drift back to the route, then carry on.
      const back = Math.hypot(this.offX, this.offZ);
      if (back > 0.05) {
        const step = Math.min(back, this.speed * dt);
        this.offX -= (this.offX / back) * step;
        this.offZ -= (this.offZ / back) * step;
        moved = step;
      } else if (this.pause > 0) this.pause -= dt;
      else {
        moved = this.speed * dt;
        this.s += moved * this.way;
        if (this.s >= this.path.total || this.s <= 0) {
          this.s = Math.max(0, Math.min(this.path.total, this.s));
          this.way = -this.way;
          this.pause = this.rest;
        }
      }
      this.walking = moved > 0;
    }
    this.update(moved);
    this.keepClear(player);
  }

  /** The guarantee: push out of the car's outline along the shortest way. */
  private keepClear(player: Player): void {
    const rx = this.x - player.x, rz = this.z - player.z;
    const along = rx * player.dx + rz * player.dz, across = rx * -player.dz + rz * player.dx;
    const long = player.halfLength + RADIUS + CLEAR, wide = player.halfWidth + RADIUS + CLEAR;
    if (Math.abs(along) >= long || Math.abs(across) >= wide) return;
    let pushAlong = 0, pushAcross = 0;
    if (long - Math.abs(along) < wide - Math.abs(across)) pushAlong = (along < 0 ? -long : long) - along;
    else pushAcross = (across < 0 ? -wide : wide) - across;
    const px = pushAlong * player.dx + pushAcross * -player.dz;
    const pz = pushAlong * player.dz + pushAcross * player.dx;
    this.offX += px;
    this.offZ += pz;
    this.x += px;
    this.z += pz;
  }
}
