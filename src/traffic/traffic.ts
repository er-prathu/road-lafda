/**
 * Street traffic on left-hand lane paths: vehicles keep a gap, take turns at the junction, stop for passengers,
 * change lanes behind an indicator, overtake on the right, give way to the horn, sometimes surprise the player
 * from a safe distance, and come back out of sight. A fixed pool, seeded, so a restart replays the same street.
 * Pure logic; bodies.ts gives them physical form.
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
  /** Lane offset being held or moved to. */
  lane: number;
  /** Seconds the indicator still blinks before the vehicle starts to move over. */
  signal: number;
  /** -1 right, 1 left, 2 both (hazards), 0 off. */
  indicator: number;
  /** Seconds in the current lane. */
  settled: number;
  /** Sideways speed, for the body's angle. */
  sway: number;
  /** Seconds left of a sudden stop. */
  stalled: number;
}

export interface TrafficEvent { kind: "honkBack" | "giveWay" | "nearMiss" | "suddenStop" | "cutIn"; agent: number }

/**
 * Autorickshaw, goods tempo, car, bus, scooter. `pace` multiplies the cruising speed.
 */
export const KINDS = [
  { halfLength: 1.35, halfWidth: 0.66, mass: 450, pace: 1 },
  { halfLength: 1.75, halfWidth: 0.78, mass: 900, pace: 0.95 },
  { halfLength: 1.85, halfWidth: 0.8, mass: 1000, pace: 1.2 },
  { halfLength: 4.2, halfWidth: 1.17, mass: 8000, pace: 0.85 },
  { halfLength: 0.92, halfWidth: 0.35, mass: 180, pace: 1.15 },
] as const;
export const BUS = 3, SCOOTER = 4;
/** Which kind each slot of the pool is, so every tier gets a mix. */
const MIX = [0, 2, 4, 0, 1, 2, 4, 3, 0, 4, 2, 4];
/** Extra room behind the player's car, where the chase camera sits. */
const CAMERA_ROOM = 4;
const ACCEL = 1.8, BRAKE = 6, GAP = 1.6, RESPAWN_DISTANCE = 80;
const JUNCTION_X = 5, JUNCTION_Z = 3.5;
/** Sideways step to the inner or kerb side of the main road, its indicator time and its speed. */
const LANE = 1.1, SIGNAL = 1.2, SIDE_SPEED = 0.9;
/** Seconds between surprises, at least. */
const SURPRISE = 11;

const inJunction = (x: number, z: number, margin: number) =>
  Math.abs(x) < JUNCTION_X + margin && Math.abs(z) < JUNCTION_Z + margin;

export class Traffic {
  readonly agents: Agent[] = [];
  readonly events: TrafficEvent[] = [];
  private readonly paths: Path[];
  private rng: () => number;
  private surprise = SURPRISE;
  private readonly at: Sample = { x: 0, z: 0, dx: 0, dz: 0 };
  private readonly ahead: Sample = { x: 0, z: 0, dx: 0, dz: 0 };

  constructor(private readonly routes: RouteSpec[], count: number, private readonly cruise: number,
    private readonly seed: number, spawn: { x: number; z: number }) {
    this.rng = createRng(seed);
    this.paths = routes.map((r) => makePath(r.points));
    for (let i = 0; i < count; i++) {
      const kind = MIX[i % MIX.length]!;
      let route = i % routes.length;
      // A bus keeps to the main road, straight through.
      if (kind === BUS && routes.length > 1) route = 1;
      this.agents.push({
        route, kind, s: 0, speed: 0, lateral: 0, x: 0, z: 0, dx: 0, dz: 1, active: true, stopIndex: 0, waiting: 0,
        yielding: 0, hit: 0, blocked: 0, missArmed: false, crossing: false, teleports: 0, lane: 0, signal: 0,
        indicator: 0, settled: 0, sway: 0, stalled: 0,
      });
    }
    this.restart(spawn);
  }

  /** Puts the whole street back as it began, for a replayable race. */
  restart(spawn: { x: number; z: number }): void {
    this.rng = createRng(this.seed);
    this.surprise = SURPRISE;
    this.events.length = 0;
    for (const a of this.agents) a.active = false;
    for (const agent of this.agents) {
      // Spread along the route, never on top of the player or each other.
      for (let attempt = 0; attempt < 80; attempt++) {
        this.put(agent, this.paths[agent.route]!.total * (0.1 + 0.8 * this.rng()));
        if (Math.hypot(agent.x - spawn.x, agent.z - spawn.z) > 25 && !inJunction(agent.x, agent.z, 6) &&
          this.clearOfOthers(agent, 6)) break;
      }
      agent.active = true;
    }
  }

  private clearOfOthers(a: Agent, margin: number): boolean {
    return this.agents.every((o) => o === a || !o.active ||
      Math.hypot(o.x - a.x, o.z - a.z) > KINDS[o.kind]!.halfLength + KINDS[a.kind]!.halfLength + margin);
  }

  /** Teleports an agent to distance `s` on its route. */
  private put(agent: Agent, s: number): void {
    agent.s = s;
    agent.speed = agent.lateral = agent.waiting = agent.yielding = agent.hit = agent.blocked = 0;
    agent.lane = agent.signal = agent.indicator = agent.settled = agent.sway = agent.stalled = 0;
    agent.crossing = agent.missArmed = false;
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
  private gap(agent: Agent, player: Player, obstacles: readonly { x: number; z: number }[]): number {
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
    for (let i = 0; i < obstacles.length; i++) look(obstacles[i]!.x, obstacles[i]!.z, 0.45, 0.45);
    // The player's footprint as seen along this agent's own axes.
    const along = Math.abs(player.dx * agent.dx + player.dz * agent.dz);
    const across = Math.abs(player.dx * agent.dz - player.dz * agent.dx);
    const behind = player.dx * agent.dx + player.dz * agent.dz > 0.7 ? CAMERA_ROOM : 0;
    look(player.x, player.z, along * player.halfLength + across * player.halfWidth + behind,
      along * player.halfWidth + across * player.halfLength);

    // Take turns at the junction. Once let in, a vehicle holds it until it is out the other side.
    let coming = false;
    // Look far enough to stop at the line from the present speed.
    const reach = Math.max(8, (agent.speed * agent.speed) / (2 * BRAKE * 0.6) + 4);
    for (let d = 2; d <= reach && !coming; d += 2) {
      const next = sample(this.paths[agent.route]!, agent.s + d, this.ahead);
      coming = inJunction(next.x, next.z, own.halfLength + 0.05);
    }
    const here = inJunction(agent.x, agent.z, own.halfLength + 0.05);
    if (!here && !coming) agent.crossing = false;
    else if (!agent.crossing) {
      const eastWest = Math.abs(agent.dx) > 0.7, turning = this.turning(agent);
      const clash = (o: Agent) => turning || this.turning(o) || (Math.abs(o.dx) > 0.7) !== eastWest;
      // Nobody may cut across a vehicle that is physically inside. One that only holds a turn loses its claim
      // on someone who has waited too long, so a queue can't lock the junction for good.
      const patient = agent.blocked < 9;
      const busy = !here && ((patient && inJunction(player.x, player.z, 2.5)) || this.agents.some((o) =>
        o !== agent && o.active && clash(o) &&
        (inJunction(o.x, o.z, KINDS[o.kind]!.halfLength + 0.05) || (o.crossing && (patient || o.speed > 1)))));
      if (!busy && !patient) for (const o of this.agents) {
        if (o !== agent && o.crossing && clash(o) && !inJunction(o.x, o.z, KINDS[o.kind]!.halfLength + 0.05)) o.crossing = false;
      }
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

  /** `obstacles` are small things on the road that vehicles must stop for, such as a crossing dog. */
  tick(dt: number, player: Player, obstacles: readonly { x: number; z: number }[] = []): void {
    this.events.length = 0;
    if ((this.surprise -= dt) <= 0) this.surprise = this.surprisePlayer(player) ? SURPRISE + this.rng() * 8 : 1;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]!;
      if (!a.active) {
        this.respawn(a, player);
        continue;
      }
      if (a.hit > 0) continue; // the physics body moves it
      const path = this.paths[a.route]!, stop = this.stopFor(a);
      const top = this.cruise * KINDS[a.kind]!.pace;
      let free = this.gap(a, player, obstacles);
      this.changeLane(a, dt, free, top, player);
      let wantedSide = a.yielding > 0 ? (a.kind === BUS ? 0.4 : 0.9) : a.signal > 0 ? a.lateral : a.lane;
      if (stop) {
        const left = stop.at - a.s;
        if (left < 14) {
          wantedSide = this.leftOffset(path, stop);
          a.indicator = 1;
        }
        free = Math.min(free, left);
        if (left < 0.3 && a.speed < 0.2) {
          if (a.waiting === 0) a.waiting = 3 + this.rng() * 3;
          a.waiting = Math.max(1e-6, a.waiting - dt);
          if (a.waiting <= 1e-6) {
            a.waiting = 0;
            a.stopIndex++;
            a.indicator = -1; // pulling out
          }
        }
      }
      if (a.stalled > 0 && (a.stalled -= dt) <= 0) a.indicator = a.stalled = 0;
      const limit = a.waiting > 0 || a.stalled > 0 ? 0 : Math.min(a.yielding > 0 ? top * 0.5 : top,
        Math.sqrt(2 * BRAKE * 0.6 * Math.max(0, free)));
      a.speed = limit > a.speed ? Math.min(limit, a.speed + ACCEL * dt) : Math.max(limit, a.speed - BRAKE * dt);
      a.blocked = a.speed < 0.1 && a.waiting === 0 && a.stalled === 0 ? a.blocked + dt : 0;
      a.yielding = Math.max(0, a.yielding - dt);
      // Only a moving vehicle slides across.
      const step = SIDE_SPEED * Math.min(1, a.speed / 3) * dt;
      const move = Math.max(-step, Math.min(step, wantedSide - a.lateral));
      const clear = move === 0 || !this.wouldTouch(a, move);
      if (clear) a.lateral += move;
      a.sway = clear ? move / dt : 0;
      a.s += a.speed * dt;
      this.place(a);
      this.indicate(a);
      this.nearMiss(a, i, player);

      const far = Math.hypot(a.x - player.x, a.z - player.z) >= RESPAWN_DISTANCE;
      // Gone off the end, or stuck behind something for a long time where nobody is near.
      if ((a.s >= path.total && far) || (a.blocked > 20 && far)) {
        a.active = a.crossing = false;
        a.teleports++;
      }
    }
  }

  /** Lanes change only on the straight parts of the main road, away from the junction. */
  private canChange(a: Agent): boolean {
    return a.kind !== BUS && Math.abs(a.dz) > 0.9 && Math.abs(a.x) < 6 && Math.abs(a.z) > 30 && Math.abs(a.z) < 85;
  }

  /** Is there room in the lane offset `side`, ahead and behind? */
  private laneFree(a: Agent, side: number, player: Player): boolean {
    const own = KINDS[a.kind]!;
    const x = a.x + a.dz * (side - a.lateral), z = a.z - a.dx * (side - a.lateral);
    const taken = (ox: number, oz: number, long: number, wide: number, behind: number, ahead: number) => {
      const along = (ox - x) * a.dx + (oz - z) * a.dz, across = Math.abs((ox - x) * a.dz - (oz - z) * a.dx);
      return along > -behind - long && along < ahead + long && across < own.halfWidth + wide + 0.25;
    };
    for (const o of this.agents) {
      if (o !== a && o.active && taken(o.x, o.z, KINDS[o.kind]!.halfLength, KINDS[o.kind]!.halfWidth, 7, 7)) return false;
    }
    return !taken(player.x, player.z, player.halfLength, player.halfWidth, 12, 9);
  }

  /** Would sliding sideways by `move` bring this vehicle against one alongside it? */
  private wouldTouch(a: Agent, move: number): boolean {
    const own = KINDS[a.kind]!;
    for (const o of this.agents) {
      if (o === a || !o.active) continue;
      const rx = o.x - a.x, rz = o.z - a.z;
      // Offset across this vehicle, positive to its left, like `lateral`.
      const across = rx * a.dz - rz * a.dx, ahead = rx * a.dx + rz * a.dz;
      const other = KINDS[o.kind]!, same = Math.abs(a.dx * o.dx + a.dz * o.dz) > 0.7;
      // There must also be room for whichever is behind to brake once this one is in the way.
      const closing = ahead > 0 ? a.speed * a.speed - o.speed * o.speed : o.speed * o.speed - a.speed * a.speed;
      const room = same ? Math.max(0, closing) / (2 * BRAKE * 0.6) + 0.4 : 0;
      if (Math.abs(ahead) < own.halfLength + (same ? other.halfLength : other.halfWidth) + 0.3 + room &&
        Math.abs(across - move) < own.halfWidth + (same ? other.halfWidth : other.halfLength) + 0.25 &&
        Math.abs(across - move) < Math.abs(across)) return true;
    }
    return false;
  }

  private startChange(a: Agent, side: number, signal = SIGNAL): void {
    a.lane = side;
    a.signal = signal;
    a.indicator = side > a.lateral ? 1 : -1;
    a.settled = 0;
  }

  private changeLane(a: Agent, dt: number, free: number, top: number, player: Player): void {
    a.settled += dt;
    if (a.signal > 0) {
      a.signal = Math.max(0, a.signal - dt);
      // Look once more before moving; if the gap has closed, stay put.
      if (a.signal === 0 && !this.laneFree(a, a.lane, player)) a.lane = a.lateral;
      return;
    }
    // Back to the lane proper before the junction, where the side lanes would cross a turning vehicle's path.
    if (a.lane !== 0 && Math.abs(a.x) < 6 && a.z * a.dz < 0 && Math.abs(a.z) < 30) {
      if (this.laneFree(a, 0, player)) this.startChange(a, 0, 0.6);
      return;
    }
    if (!this.canChange(a) || a.waiting > 0 || a.yielding > 0 || a.stalled > 0) return;
    if (a.lane === 0) {
      const stuck = free < 8 && a.speed < top * 0.6 && a.settled > 1;
      const whim = this.rng() < dt / 16;
      if (!stuck && !whim) return;
      // Overtaking is on the right. The kerb lane is used only past the junction: before it, turning vehicles cross it.
      const side = stuck || a.z * a.dz < 0 || this.rng() < 0.5 ? -LANE : LANE;
      if (this.laneFree(a, side, player)) this.startChange(a, side);
    } else if (a.settled > 5 && this.laneFree(a, 0, player)) this.startChange(a, 0);
  }

  private indicate(a: Agent): void {
    if (a.stalled > 0) a.indicator = 2;
    else if (this.turning(a) && Math.abs(a.x) < 5 && a.z > 2 && a.z < 24) a.indicator = 1;
    else if (a.signal === 0 && a.waiting === 0 && a.yielding === 0 && Math.abs(a.lane - a.lateral) < 0.05) {
      const stop = this.stopFor(a);
      if (!stop || stop.at - a.s >= 14) a.indicator = 0;
    }
  }

  /**
   * One unexpected thing, always far enough ahead to be avoided: a vehicle stops dead with its hazards on, or a
   * scooter cuts across behind a short signal.
   */
  private surprisePlayer(player: Player): boolean {
    const speed = Math.hypot(player.vx, player.vz);
    if (speed < 4) return false;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]!;
      if (!a.active || a.hit > 0 || a.waiting > 0 || a.speed < 3 || a.dx * player.dx + a.dz * player.dz < 0.7) continue;
      const rx = a.x - player.x, rz = a.z - player.z;
      const ahead = rx * player.dx + rz * player.dz, side = Math.abs(rx * player.dz - rz * player.dx);
      if (ahead < speed * 1.2 + 12 || ahead > 55 || side > 6 || inJunction(a.x, a.z, 8)) continue;
      if (a.kind === SCOOTER && this.canChange(a)) {
        this.startChange(a, a.lateral > -0.5 ? -LANE : LANE, 0.6);
        this.events.push({ kind: "cutIn", agent: i });
      } else {
        a.stalled = 2.5;
        a.indicator = 2;
        this.events.push({ kind: "suddenStop", agent: i });
      }
      return true;
    }
    return false;
  }

  /** True when no vehicle is within `reach` metres of the main road at `z`, so a dog may set off. */
  quiet(z: number, reach: number): boolean {
    return this.agents.every((a) => !a.active || Math.abs(a.x) > 6 || Math.abs(a.z - z) > reach);
  }

  /** Only rickshaws and buses pull over for passengers. */
  private stopFor(a: Agent): { at: number; x: number } | undefined {
    return a.kind === 0 || a.kind === BUS ? this.routes[a.route]!.stops[a.stopIndex] : undefined;
  }

  private leftOffset(path: Path, stop: { at: number; x: number }): number {
    const p = sample(path, stop.at, this.ahead);
    return (stop.x - p.x) * p.dz;
  }

  private respawn(a: Agent, player: Player): void {
    const start = sample(this.paths[a.route]!, 0, this.ahead);
    if (Math.hypot(start.x - player.x, start.z - player.z) < RESPAWN_DISTANCE) return;
    this.put(a, 0);
    if (this.clearOfOthers(a, 4)) a.active = true;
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

  /** The player leaned on the horn: the nearest vehicle ahead either moves over or honks back. */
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
    a.speed = a.signal = a.indicator = 0;
    a.lane = 0;
    a.dx = p.dx;
    a.dz = p.dz;
  }
}
