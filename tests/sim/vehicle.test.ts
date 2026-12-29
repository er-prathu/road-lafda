import { afterEach, beforeAll, describe, expect, it } from "vitest";
import base from "../../content/vehicles/hatchback.json";
import { EventQueue } from "../../src/core/events";
import { FixedStepper, TICK } from "../../src/core/loop";
import { quat, rotate, vec3 } from "../../src/core/math";
import { createRng } from "../../src/core/rng";
import { initPhysics, Physics } from "../../src/physics/world";
import { simulateTick } from "../../src/vehicle/simulation";
import { emptyInput, type DriveInput, type VehicleEvents } from "../../src/vehicle/types";
import { Vehicle, type Pose } from "../../src/vehicle/vehicle";
import { addTrack, SPAWN, testTrack } from "../../src/world/testTrack";

beforeAll(initPhysics);
const open: Physics[] = [];
afterEach(() => open.splice(0).forEach((p) => p.dispose()));

function sim(spawn: Pose = { x: 0, y: 0.02, z: 0, yaw: 0 }, track = false) {
  const physics = new Physics();
  open.push(physics);
  if (track) addTrack(physics, testTrack());
  else physics.addBox(vec3(0, -1, 0), vec3(4000, 1, 4000), quat(), "asphalt");
  physics.step();
  const events = new EventQueue<VehicleEvents>();
  const vehicle = new Vehicle(physics, structuredClone(base), spawn, events);
  const run = (seconds: number, input: Partial<DriveInput> = {}, each?: () => void) => {
    const full = { ...emptyInput(), ...input };
    for (let i = 0; i < Math.round(seconds / TICK); i++) {
      simulateTick(physics, vehicle, full, events);
      each?.();
    }
  };
  const kmh = () => vehicle.state.speed * 3.6;
  const upY = () => rotate(vec3(), vehicle.state.rotation, 0, 1, 0).y;
  /** Full throttle until the speed is reached. Returns seconds taken. */
  const accelerate = (target: number, limit = 60) => {
    let t = 0;
    while (kmh() < target && t < limit) {
      run(TICK, { throttle: 1 });
      t += TICK;
    }
    return t;
  };
  return { physics, vehicle, events, run, kmh, upY, accelerate };
}

describe("hatchback", () => {
  it("rests without creeping or bouncing", () => {
    const s = sim();
    s.run(3);
    const start = { ...s.vehicle.state.position };
    expect(Math.abs(s.vehicle.state.velocity.y)).toBeLessThan(0.01);
    s.run(10);
    const p = s.vehicle.state.position;
    expect(Math.hypot(p.x - start.x, p.z - start.z)).toBeLessThan(0.02);
    expect(Math.abs(p.y)).toBeLessThan(0.03); // origin sits at ground level
    for (const wheel of s.vehicle.state.wheels) expect(wheel.load).toBeCloseTo((base.body.mass * 9.81) / 4, -2);
  });

  it("accelerates to 100 km/h in 10-12 s", () => {
    const s = sim();
    s.run(1);
    const t = s.accelerate(100);
    console.log(`0-100 km/h: ${t.toFixed(2)} s`);
    expect(t).toBeGreaterThanOrEqual(10);
    expect(t).toBeLessThanOrEqual(12);
  });

  it("tops out at 125-135 km/h", () => {
    const s = sim();
    s.run(60, { throttle: 1 });
    console.log(`top speed: ${s.kmh().toFixed(1)} km/h, gear ${s.vehicle.state.gear}`);
    expect(s.kmh()).toBeGreaterThan(125);
    expect(s.kmh()).toBeLessThan(135);
  });

  it("brakes from 100 km/h in 35-42 m", () => {
    const s = sim();
    s.run(1);
    s.accelerate(100);
    const z = s.vehicle.state.position.z;
    let t = 0;
    while (s.kmh() > 0.5 && t < 20) {
      s.run(TICK, { brake: 1 });
      t += TICK;
    }
    const distance = Math.abs(s.vehicle.state.position.z - z);
    console.log(`100-0 km/h: ${distance.toFixed(1)} m`);
    expect(distance).toBeGreaterThanOrEqual(35);
    expect(distance).toBeLessThanOrEqual(42);
  });

  it("holds a straight line over 200 m", () => {
    const s = sim();
    s.run(1);
    s.run(14, { throttle: 1 });
    expect(-s.vehicle.state.position.z).toBeGreaterThan(200);
    expect(Math.abs(s.vehicle.state.position.x)).toBeLessThan(0.5);
  });

  it("steers right with positive input", () => {
    const s = sim();
    s.run(1);
    s.accelerate(30);
    s.run(1, { steer: 1, throttle: 0.3 });
    expect(s.vehicle.state.position.x).toBeGreaterThan(1);
  });

  it("does not roll over at full lock and 60 km/h", () => {
    for (const steer of [1, -1]) {
      const s = sim();
      s.run(1);
      s.accelerate(60);
      let lowest = 1;
      s.run(5, { steer, throttle: 0.5 }, () => (lowest = Math.min(lowest, s.upY())));
      expect(lowest).toBeGreaterThan(0.9);
    }
  });

  it("slides the rear when the handbrake is pulled in a turn", () => {
    /** Turn in, straighten the wheels, then optionally pull the handbrake. */
    const flick = (handbrake: boolean) => {
      const s = sim();
      s.run(1);
      s.accelerate(60);
      s.run(0.5, { steer: 0.5 });
      let rear = 0, front = 0, yawRate = 0;
      s.run(0.6, { handbrake }, () => {
        const [fl, fr, rl, rr] = s.vehicle.state.wheels;
        rear = Math.max(rear, Math.abs(rl!.slipAngle + rr!.slipAngle) / 2);
        front = Math.max(front, Math.abs(fl!.slipAngle + fr!.slipAngle) / 2);
        yawRate = Math.abs(s.vehicle.state.angularVelocity.y);
      });
      return { rear, front, yawRate };
    };
    const pulled = flick(true), free = flick(false);
    expect(pulled.rear).toBeGreaterThan(pulled.front);
    expect(pulled.rear).toBeGreaterThan(0.15);
    expect(pulled.yawRate).toBeGreaterThan(free.yawRate * 1.5);
  });

  it("reverses when the brake is held at a stop, then drives forward again", () => {
    const s = sim();
    s.run(1);
    s.run(3, { brake: 1 });
    expect(s.vehicle.state.gear).toBe(-1);
    expect(s.kmh()).toBeLessThan(-8);
    s.run(4, { throttle: 1 });
    expect(s.vehicle.state.gear).toBeGreaterThan(0);
    expect(s.kmh()).toBeGreaterThan(8);
  });

  it("stays put on the ramp", () => {
    const s = sim({ x: 60, y: 1.2, z: -66, yaw: 0 }, true);
    s.run(2);
    const start = { ...s.vehicle.state.position };
    s.run(5);
    const p = s.vehicle.state.position;
    expect(Math.hypot(p.x - start.x, p.z - start.z)).toBeLessThan(0.1);
  });

  it("reports a wall hit and recovers to a safe point", () => {
    const s = sim({ x: 0, y: 0.02, z: -130, yaw: 0 }, true);
    const impacts: string[] = [];
    let recovered = 0;
    s.events.on("vehicle.impact", (e) => impacts.push(e.zone));
    s.events.on("vehicle.recovered", () => recovered++);
    s.run(1.5);
    s.run(4, { throttle: 1 });
    expect(impacts[0]).toBe("front");
    s.run(1.2, { recover: true });
    expect(recovered).toBe(1);
    expect(s.upY()).toBeGreaterThan(0.95);
  });

  it("gives the same result at 30, 60 and 144 frames per second", () => {
    const results = [30, 60, 144].map((fps) => {
      const s = sim(SPAWN, true);
      const stepper = new FixedStepper();
      let tick = 0;
      while (tick < 300) {
        for (let n = stepper.advance(1 / fps); n > 0 && tick < 300; n--, tick++) {
          s.run(TICK, { throttle: 1, steer: tick > 120 ? 0.4 : 0 });
        }
      }
      return JSON.stringify([s.vehicle.state.position, s.vehicle.state.rotation, s.vehicle.state.velocity]);
    });
    expect(results[1]).toBe(results[0]);
    expect(results[2]).toBe(results[0]);
  });

  it("survives five minutes of random input on the track", () => {
    const s = sim(SPAWN, true);
    const random = createRng(7);
    let lowest = 0;
    for (let i = 0; i < 300; i++) {
      s.run(1, {
        steer: random() * 2 - 1, throttle: random(), brake: random() < 0.2 ? random() : 0,
        handbrake: random() < 0.1, recover: s.upY() < 0.2 || i % 47 === 0,
      });
      const p = s.vehicle.state.position;
      expect(Number.isFinite(p.x + p.y + p.z + s.vehicle.state.speed)).toBe(true);
      lowest = Math.min(lowest, p.y);
    }
    expect(lowest).toBeGreaterThan(-0.5);
  }, 60_000);

  it("averages under 1 ms per tick", () => {
    const s = sim(SPAWN, true);
    s.run(1);
    const start = performance.now();
    s.run(20, { throttle: 0.5, steer: 0.2 });
    const ms = (performance.now() - start) / (20 / TICK);
    console.log(`tick: ${ms.toFixed(3)} ms`);
    expect(ms).toBeLessThan(1);
  });
});
