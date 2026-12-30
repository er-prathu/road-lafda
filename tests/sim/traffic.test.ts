import { beforeAll, describe, expect, it } from "vitest";
import base from "../../content/vehicles/hatchback.json";
import layout from "../../content/streets/alive.json";
import { EventQueue } from "../../src/core/events";
import { TICK } from "../../src/core/loop";
import { initPhysics, Physics } from "../../src/physics/world";
import { TrafficBodies } from "../../src/traffic/bodies";
import { Traffic, type Player } from "../../src/traffic/traffic";
import { simulateTick } from "../../src/vehicle/simulation";
import { emptyInput, type VehicleEvents } from "../../src/vehicle/types";
import { Vehicle } from "../../src/vehicle/vehicle";
import { aliveTrack } from "../../src/world/alive";
import { addTrack } from "../../src/world/testTrack";

beforeAll(() => initPhysics());

describe("ramming a rickshaw", () => {
  it("shoves it like a light vehicle, not a wall, and it rejoins its lane afterwards", () => {
    const physics = new Physics();
    addTrack(physics, aliveTrack());
    const events = new EventQueue<VehicleEvents>();
    let impacts = 0;
    events.on("vehicle.impact", () => impacts++);
    // One rickshaw, waiting at x = 2.5 while the car comes at it head-on.
    const route = [{ id: "south", points: [2.5, -140, 2.5, 140], stops: [] }];
    const traffic = new Traffic(route, 1, 0, 1, { x: 2.5, z: 80 });
    const rickshaw = traffic.agents[0]!;
    rickshaw.s = 170; // z = 30
    rickshaw.teleports++;
    rickshaw.x = 2.5;
    rickshaw.z = 30;
    const bodies = new TrafficBodies(physics, traffic);
    const vehicle = new Vehicle(physics, structuredClone(base), { x: 2.5, y: 0.6, z: 75, yaw: 0 }, events);
    const player: Player = { x: 0, z: 0, vx: 0, vz: 0, dx: 0, dz: -1, halfWidth: 0.85, halfLength: 2 };
    const input = emptyInput();
    let hit = false, speedAfter = 0;
    for (let i = 0; i < 900; i++) {
      input.throttle = i < 400 && !hit ? 1 : 0;
      const { position: p, velocity: v } = vehicle.state;
      Object.assign(player, { x: p.x, z: p.z, vx: v.x, vz: v.z });
      traffic.tick(TICK, player);
      bodies.tick(player);
      simulateTick(physics, vehicle, input, events);
      bodies.postStep(TICK);
      if (rickshaw.hit > 0 && !hit) {
        hit = true;
        speedAfter = Math.hypot(vehicle.state.velocity.x, vehicle.state.velocity.z);
      }
    }
    expect(hit).toBe(true);
    expect(impacts).toBeGreaterThan(0);
    expect(speedAfter).toBeGreaterThan(5); // the car carries on: it isn't a wall
    expect(Math.abs(rickshaw.z - 30)).toBeGreaterThan(1);
    expect(rickshaw.hit).toBe(0);
    expect(Number.isFinite(rickshaw.x + rickshaw.z)).toBe(true);
    physics.dispose();
  });

  it("leaves the wheels and camera rays blind to traffic", () => {
    const physics = new Physics();
    addTrack(physics, aliveTrack());
    const traffic = new Traffic(layout.traffic.routes, 3, 0, 1, layout.spawn);
    const bodies = new TrafficBodies(physics, traffic);
    const car = new Vehicle(physics, structuredClone(base), { x: -2.5, y: 0.6, z: 86, yaw: 0 }, new EventQueue());
    bodies.tick({ x: -2.5, z: 86, vx: 0, vz: 0, dx: 0, dz: -1, halfWidth: 0.85, halfLength: 2 });
    physics.step();
    const a = traffic.agents[0]!;
    const out = { distance: 0, normal: { x: 0, y: 0, z: 0 }, surface: { grip: 0, rolling: 0 } };
    expect(physics.raycast({ x: a.x, y: 5, z: a.z }, { x: 0, y: -1, z: 0 }, 10, (car as unknown as { body: never }).body, out)).toBe(true);
    expect(out.distance).toBeCloseTo(5, 1);
    physics.dispose();
  });
});
