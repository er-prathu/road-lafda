import { beforeAll, describe, expect, it } from "vitest";
import base from "../../content/vehicles/hatchback.json";
import spec from "../../content/missions/local-sutli.json";
import { EventQueue } from "../../src/core/events";
import { TICK } from "../../src/core/loop";
import { TimeTrial } from "../../src/missions/timeTrial";
import { initPhysics, Physics } from "../../src/physics/world";
import { simulateTick } from "../../src/vehicle/simulation";
import { emptyInput, type VehicleEvents } from "../../src/vehicle/types";
import { Vehicle } from "../../src/vehicle/vehicle";
import { ALIVE_ROADS, aliveTrack } from "../../src/world/alive";
import { addTrack } from "../../src/world/testTrack";

beforeAll(() => initPhysics());

/**
 * A plain scripted driver on the empty street: aim at the next checkpoint, slow for turns, and reverse out
 * when stuck. It shows the route can be driven and gives a slow reference time; it is not a person.
 */
function drive() {
  const physics = new Physics();
  addTrack(physics, aliveTrack());
  const events = new EventQueue<VehicleEvents>();
  const car = new Vehicle(physics, structuredClone(base), { ...spec.start, y: 0.05 }, events, ALIVE_ROADS);
  const trial = new TimeTrial({ ...spec, limit: 600, wreckedAt: 99 });
  const input = emptyInput();
  trial.start();
  let slow = 0, backing = 0, past = -1;
  /** Gates reached round a corner: the driver goes through the middle of the junction first. */
  const corner: Record<number, { x: number; z: number }> = { 1: { x: -1, z: 1 }, 4: { x: 0, z: 0 }, 7: { x: 0, z: -1 } };
  for (let i = 0; i < 60 * 300 && (trial.phase === "countdown" || trial.phase === "running"); i++) {
    const { position: p, rotation: q, speed } = car.state;
    const gate = spec.checkpoints[trial.gate]!;
    const dx = -2 * (q.x * q.z + q.w * q.y), dz = -(1 - 2 * (q.x * q.x + q.y * q.y));
    const via = corner[trial.gate];
    if (via && Math.hypot(via.x - p.x, via.z - p.z) < 6) past = trial.gate;
    const aim = via && past !== trial.gate ? via : gate;
    const gx = aim.x - p.x, gz = aim.z - p.z;
    const turn = Math.atan2(dx * gz - dz * gx, dx * gx + dz * gz);
    const distance = Math.hypot(gx, gz);
    const target = Math.abs(turn) > 0.6 ? 4 : Math.min(14, 4 + distance * 0.25);
    slow = trial.phase === "running" && Math.abs(speed) < 0.7 ? slow + TICK : 0;
    if (slow > 1.2) [slow, backing] = [0, 1.4];
    backing = Math.max(0, backing - TICK);
    input.handbrake = trial.holding;
    input.steer = Math.max(-1, Math.min(1, turn * 2)) * (backing > 0 ? -1 : 1);
    input.throttle = !trial.holding && backing === 0 && speed < target ? 0.8 : 0;
    input.brake = backing > 0 || speed > target + 2 ? 1 : 0;
    simulateTick(physics, car, input, events);
    trial.tick(TICK, car.state.position.x, car.state.position.z, 0);
  }
  physics.dispose();
  return trial;
}

describe("Local Sutli route", () => {
  it("can be driven from the start to the last checkpoint inside the time limit", () => {
    const trial = drive();
    console.info(`Local Sutli scripted drive: ${trial.phase}, ${trial.gate} checkpoints, ${trial.time.toFixed(1)} s`);
    expect(trial.phase).toBe("success");
    expect(trial.time).toBeLessThan(spec.limit);
  });
});
