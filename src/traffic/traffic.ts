/**
 * Autorickshaws on left-hand lane paths: they keep a gap, take turns at the junction, stop for passengers,
 * give way to the horn and come back out of sight. Pure logic; bodies.ts gives them physical form.
 */
import { createRng } from "../core/rng";
import { makePath, project, sample, type Path, type Sample } from "./path";

export interface RouteSpec { id: string; points: number[]; stops: { at: number; x: number }[] }

/** The player as traffic sees them: position, velocity, heading (unit) and half size. */
export interface Player { x: number; z: number; vx: number; vz: number; dx: number; dz: number; halfWidth: number; halfLength: number }

export interface Agent {
  route: number;
  /** Index into KINDS. */
  kind: number;
  s: number;
  speed: number;
  /** Sideways offset from the lane, positive to the driver's left. */
  lateral: number;
  x: number; z: number; dx: number; dz: number;
  active: boolean;
  stopIndex: number;
  waiting: number;
  yielding: number;
  /** Seconds left of being shoved around after a collision. */
  hit: number;
  blocked: number;
  missArmed: boolean;
  /** Holds the junction from the stop line until it is out the other side. */
  crossing: boolean;
  /** Increases on every teleport so the renderer doesn't interpolate across it. */
  teleports: number;
}

export interface TrafficEvent { kind: "honkBack" | "giveWay" | "nearMiss"; agent: number }

/** Autorickshaw and goods tempo. */
export const KINDS = [
  { halfLength: 1.35, halfWidth: 0.66, mass: 450 },
  { halfLength: 1.75, halfWidth: 0.78, mass: 900 },
] as const;
/** Extra room behind the player's car, where the chase camera sits. */
const CAMERA_ROOM = 4;
const ACCEL = 1.8, BRAKE = 6, GAP = 1.6, RESPAWN_DISTANCE = 80;
const JUNCTION_X = 5, JUNCTION_Z = 3.5;

const inJunction = (x: number, z: number, margin: number) =>
  Math.abs(x) < JUNCTION_X + margin && Math.abs(z) < JUNCTION_Z + margin;

export class Traffic {
  readonly agents: Agent[] = [];
  readonly events: TrafficEvent[] = [];
  private readonly paths: Path[];
  private readonly rng: () => number;
  private readonly at: Sample = { x: 0, z: 0, dx: 0, dz: 0 };
  private readonly ahead: Sample = { x: 0, z: 0, dx: 0, dz: 0 };

  constructor(private readonly routes: RouteSpec[], count: number, private readonly cruise: number, seed: number,
    spawn: { x: number; z: number }) {
    this.rng = createRng(seed);
    this.paths = routes.map((r) => makePath(r.points));
    for (let i = 0; i < count; i++) {
      const route = i % routes.length;
      const agent: Agent = {
        route, kind: i % 3 === 2 ? 1 : 0, s: 0, speed: 0, lateral: 0, x: 0, z: 0, dx: 0, dz: 1, active: true, stopIndex: 0, waiting: 0,
        yielding: 0, hit: 0, blocked: 0, missArmed: false, crossing: false, teleports: 0,
      };
      // Spread along the route, never on top of the player or each other.
      for (let attempt = 0; attempt < 60; attempt++) {
        this.put(agent, this.paths[route]!.total * (0.1 + 0.8 * this.rng()));
        if (Math.hypot(agent.x - spawn.x, agent.z - spawn.z) > 25 && !inJunction(agent.x, agent.z, 6) &&
          this.agents.every((o) => Math.hypot(o.x - agent.x, o.z - agent.z) > 10)) break;
      }
      this.agents.push(agent);
    }
  }

  /** Teleports an agent to distance `s` on its route. */
  private put(agent: Agent, s: number): void {
    agent.s = s;
    agent.speed = agent.lateral = agent.waiting = agent.yielding = agent.hit = agent.blocked = 0;
    agent.crossing = false;
    const stops = this.routes[agent.route]!.stops;
    agent.stopIndex = 0;
    while (agent.stopIndex < stops.length && stops[agent.stopIndex]!.at <= s + 8) agent.stopIndex++;
    this.place(agent);
    agent.teleports++;
  }

  private place(agent: Agent): void {
    const p = sample(this.paths[agent.route]!, agent.s, this.at);
    agent.dx = p.dx;
    agent.dz = p.dz;
    agent.x = p.x + p.dz * agent.lateral;
    agent.z = p.z - p.dx * agent.lateral;
  }

  /** Free distance in front of `agent` before something it must stop for. */
  private gap(agent: Agent, player: Player): number {
    let free = Infinity;
    const own = KINDS[agent.kind]!;
    const look = (x: number, z: number, halfAlong: number, halfAcross: number) => {
      const rx = x - agent.x, rz = z - agent.z;
      const along = rx * agent.dx + rz * agent.dz, across = Math.abs(rx * agent.dz - rz * agent.dx);
      if (along > 0 && along < 25 && across < own.halfWidth + halfAcross + 0.25) {
        free = Math.min(free, along - own.halfLength - halfAlong - GAP);
      }
    };
    for (const other of this.agents) if (other !== agent && other.active) look(other.x, other.z, KINDS[other.kind]!.halfLength, KINDS[other.kind]!.halfWidth);
    // The player's footprint as seen along this agent's own axes.
    const along = Math.abs(player.dx * agent.dx + player.dz * agent.dz);
    const across = Math.abs(player.dx * agent.dz - player.dz * agent.dx);
    const behind = player.dx * agent.dx + player.dz * agent.dz > 0.7 ? CAMERA_ROOM : 0;
    look(player.x, player.z, along * player.halfLength + across * player.halfWidth + behind,
      along * player.halfWidth + across * player.halfLength);

    // Take turns at the junction. Once let in, a vehicle holds it until it is out the other side.
    let coming = false;
    for (let d = 2; d <= 8 && !coming; d += 2) {
      const next = sample(this.paths[agent.route]!, agent.s + d, this.ahead);
      coming = inJunction(next.x, next.z, own.halfLength + 0.05);
    }
    const here = inJunction(agent.x, agent.z, own.halfLength + 0.05);
    if (!here && !coming) agent.crossing = false;
    else if (!agent.crossing) {
      const eastWest = Math.abs(agent.dx) > 0.7, turning = this.turning(agent);
      const busy = !here && agent.blocked < 9 && (inJunction(player.x, player.z, 2.5) || this.agents.some((o) =>
        o !== agent && o.active && (o.crossing || inJunction(o.x, o.z, KINDS[o.kind]!.halfLength + 0.05)) &&
        (turning || this.turning(o) || (Math.abs(o.dx) > 0.7) !== eastWest)));
      if (!busy) agent.crossing = true;
      else {
        const line = own.halfLength + 0.05;
        const toLine = eastWest ? Math.abs(agent.x) - JUNCTION_X - line : Math.abs(agent.z) - JUNCTION_Z - line;
        free = Math.min(free, Math.max(0, toLine - 0.3));
      }
    }
    return free;
  }

  private turning(a: Agent): boolean {
    return this.routes[a.route]!.points.length > 4;
  }

  tick(dt: number, player: Player): void {
    this.events.length = 0;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]!;
      if (!a.active) {
        this.respawn(a, player);
        continue;
      }
      if (a.hit > 0) continue; // the physics body moves it
      const path = this.paths[a.route]!, stop = this.routes[a.route]!.stops[a.stopIndex];
      let free = this.gap(a, player);
      let wantedSide = a.yielding > 0 ? 0.9 : 0;
      if (stop) {
        const left = stop.at - a.s;
        if (left < 14) wantedSide = this.leftOffset(path, stop);
        free = Math.min(free, left);
        if (left < 0.3 && a.speed < 0.2) {
          if (a.waiting === 0) a.waiting = 3 + this.rng() * 3;
          a.waiting = Math.max(1e-6, a.waiting - dt);
          if (a.waiting <= 1e-6) {
            a.waiting = 0;
            a.stopIndex++;
          }
        }
      }
      const limit = a.waiting > 0 ? 0 : Math.min(a.yielding > 0 ? this.cruise * 0.5 : this.cruise,
        Math.sqrt(2 * BRAKE * 0.6 * Math.max(0, free)));
      a.speed = limit > a.speed ? Math.min(limit, a.speed + ACCEL * dt) : Math.max(limit, a.speed - BRAKE * dt);
      a.blocked = a.speed < 0.1 && a.waiting === 0 ? a.blocked + dt : 0;
      a.yielding = Math.max(0, a.yielding - dt);
      a.lateral += Math.max(-dt, Math.min(dt, wantedSide - a.lateral));
      a.s += a.speed * dt;
      this.place(a);
      this.nearMiss(a, i, player);

      const far = Math.hypot(a.x - player.x, a.z - player.z) >= RESPAWN_DISTANCE;
      // Gone off the end, or stuck behind something for a long time where nobody is near.
      if ((a.s >= path.total && far) || (a.blocked > 20 && far)) {
        a.active = a.crossing = false;
        a.teleports++;
      }
    }
  }

  private leftOffset(path: Path, stop: { at: number; x: number }): number {
    const p = sample(path, stop.at, this.ahead);
    return (stop.x - p.x) * p.dz;
  }

  private respawn(a: Agent, player: Player): void {
    const start = sample(this.paths[a.route]!, 0, this.ahead);
    if (Math.hypot(start.x - player.x, start.z - player.z) < RESPAWN_DISTANCE) return;
    if (this.agents.some((o) => o !== a && o.active && Math.hypot(o.x - start.x, o.z - start.z) < 9)) return;
    a.active = true;
    this.put(a, 0);
  }

  private nearMiss(a: Agent, index: number, player: Player): void {
    const rx = a.x - player.x, rz = a.z - player.z;
    const ahead = rx * player.dx + rz * player.dz, side = Math.abs(rx * player.dz - rz * player.dx);
    const closing = Math.hypot(player.vx - a.dx * a.speed, player.vz - a.dz * a.speed);
    const beside = side < KINDS[a.kind]!.halfWidth + player.halfWidth + 1;
    if (Math.abs(ahead) < 2 && beside && closing > 8) a.missArmed = true;
    else if (a.missArmed && Math.abs(ahead) > 4) {
      a.missArmed = false;
      this.events.push({ kind: "nearMiss", agent: index });
    }
  }

  /** The player leaned on the horn: the nearest rickshaw ahead either moves over or honks back. */
  horn(player: Player): void {
    let best = -1, distance = 28;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]!;
      const rx = a.x - player.x, rz = a.z - player.z;
      const d = Math.hypot(rx, rz), ahead = rx * player.dx + rz * player.dz;
      if (a.active && d < distance && ahead > -3) [best, distance] = [i, d];
    }
    if (best < 0) return;
    const a = this.agents[best]!;
    const sameWay = a.dx * player.dx + a.dz * player.dz > 0.7;
    if (sameWay && a.waiting === 0 && a.hit === 0) a.yielding = 3;
    this.events.push({ kind: sameWay ? "giveWay" : "honkBack", agent: best });
  }

  /** The car was reset here: take away anything it would land on. */
  clear(x: number, z: number): void {
    for (const a of this.agents) {
      if (a.active && Math.hypot(a.x - x, a.z - z) < 10) {
        a.active = a.crossing = false;
        a.hit = 0;
        a.teleports++;
      }
    }
  }

  /** After a collision: rejoin the lane from wherever the shove ended. */
  rejoin(a: Agent): void {
    const path = this.paths[a.route]!;
    a.s = project(path, a.x, a.z);
    const p = sample(path, a.s, this.at);
    a.lateral = (a.x - p.x) * p.dz - (a.z - p.z) * p.dx;
    a.speed = 0;
    a.dx = p.dx;
    a.dz = p.dz;
  }
}
