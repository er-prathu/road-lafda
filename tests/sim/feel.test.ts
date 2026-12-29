import { afterEach, beforeAll, describe, expect, it } from "vitest";
import base from "../../content/vehicles/hatchback.json";
import { EventQueue } from "../../src/core/events";
import { TICK } from "../../src/core/loop";
import { DEG, quat, vec3 } from "../../src/core/math";
import { initPhysics, Physics } from "../../src/physics/world";
import { checkVehicleConfig } from "../../src/vehicle/config";
import { applyHit, powerScale } from "../../src/vehicle/damage";
import { simulateTick } from "../../src/vehicle/simulation";
import { emptyInput, type DriveInput, type VehicleEvents } from "../../src/vehicle/types";
import { Vehicle } from "../../src/vehicle/vehicle";

beforeAll(initPhysics);
const open: Physics[] = [];
afterEach(() => open.splice(0).forEach((p) => p.dispose()));

function sim(wallAt?: number) {
  const physics = new Physics();
  open.push(physics);
  physics.addBox(vec3(0, -1, 0), vec3(4000, 1, 4000), quat(), "asphalt");
  if (wallAt !== undefined) physics.addBox(vec3(0, 1, wallAt), vec3(20, 1, 0.5), quat(), "concrete");
  physics.step();
  const events = new EventQueue<VehicleEvents>();
  const vehicle = new Vehicle(physics, structuredClone(base), { x: 0, y: 0.02, z: 0, yaw: 0 }, events);
  const run = (seconds: number, input: Partial<DriveInput> = {}, each?: () => void) => {
    const full = { ...emptyInput(), ...input };
    for (let i = 0; i < Math.round(seconds / TICK); i++) {
      simulateTick(physics, vehicle, full, events);
      each?.();
    }
  };
  const until = (kmh: number) => {
    for (let i = 0; i < 3600 && vehicle.state.speed * 3.6 < kmh; i++) run(TICK, { throttle: 1 });
  };
  return { vehicle, events, run, until };
}

describe("drift", () => {
  it("can be held for 3 s with throttle and steering after a handbrake entry", () => {
    for (const steer of [1, -1]) {
      const s = sim();
      const phases: string[] = [];
      s.events.on("vehicle.drift", (e) => phases.push(e.phase));
      s.run(1);
      s.until(70);
      s.run(0.5, { steer, throttle: 1, handbrake: true });
      let drifting = 0, worst = 0;
      s.run(3.5, { steer, throttle: 1 }, () => {
        if (s.vehicle.state.drifting) drifting += TICK;
        worst = Math.max(worst, Math.abs(s.vehicle.state.slip));
      });
      console.log(`drift ${steer}: ${drifting.toFixed(2)} s, worst slip ${(worst / DEG).toFixed(0)} deg, ` +
        `${(s.vehicle.state.speed * 3.6).toFixed(0)} km/h`);
      expect(phases[0]).toBe("start");
      expect(drifting).toBeGreaterThanOrEqual(3);
      expect(worst).toBeLessThan(75 * DEG); // sideways, not spun round
    }
  });

  it("ends when the driver lets go and straightens", () => {
    const s = sim();
    s.run(1);
    s.until(70);
    s.run(0.5, { steer: 1, throttle: 1, handbrake: true });
    s.run(1, { steer: 1, throttle: 1 });
    s.run(3);
    expect(s.vehicle.state.drifting).toBe(false);
    expect(Math.abs(s.vehicle.state.slip)).toBeLessThan(8 * DEG);
  });

  it("refills nitro", () => {
    const s = sim();
    s.run(1);
    s.run(3, { throttle: 1, nitro: true });
    expect(s.vehicle.state.nitro).toBe(0);
    s.until(70);
    s.run(0.5, { steer: 1, throttle: 1, handbrake: true });
    s.run(2, { steer: 1, throttle: 1 });
    expect(s.vehicle.state.nitro).toBeGreaterThan(0.2);
  });
});

describe("nitro", () => {
  it("adds speed and runs out after about 2.5 s", () => {
    const run = (nitro: boolean) => {
      const s = sim();
      s.run(1);
      s.until(60);
      s.run(3, { throttle: 1, nitro });
      return s.vehicle.state;
    };
    const boosted = run(true);
    expect(boosted.speed).toBeGreaterThan(run(false).speed + 1.5);
    expect(boosted.nitro).toBe(0);
    expect(boosted.boosting).toBe(false);
  });
});

describe("damage", () => {
  it("follows the thresholds and never exceeds 15% power loss", () => {
    const d = { front: 0, rear: 0, left: 0, right: 0 };
    expect(applyHit(base.damage, d, "front", 4)).toBeNull();
    expect(applyHit(base.damage, d, "front", 6)).toBe(1);
    expect(applyHit(base.damage, d, "rear", 12)).toBe(2);
    for (const zone of ["front", "left", "right"] as const) applyHit(base.damage, d, zone, 20);
    expect(powerScale(base.damage, d)).toBeCloseTo(0.85);
  });

  it("dents the front in a wall hit, and repair clears it", () => {
    const s = sim(-40);
    s.run(1);
    s.run(6, { throttle: 1 });
    expect(s.vehicle.state.damage.front).toBeGreaterThan(0);
    s.vehicle.repair();
    expect(s.vehicle.state.damage.front).toBe(0);
  });
});

describe("recovery", () => {
  it("notices a car pushing against a wall", () => {
    const s = sim(-6);
    const reasons: string[] = [];
    s.events.on("vehicle.stuck", (e) => reasons.push(e.reason));
    s.run(1);
    s.run(8, { throttle: 1 });
    expect(reasons).toEqual(["blocked"]);
    expect(s.vehicle.state.stuck).toBe(true);
  });
});

describe("config", () => {
  it("accepts the shipped car and rejects impossible values", () => {
    expect(() => checkVehicleConfig(structuredClone(base))).not.toThrow();
    const bad = structuredClone(base);
    bad.body.mass = 0;
    bad.nitro.boost = Number.NaN;
    expect(() => checkVehicleConfig(bad)).toThrow(/body\.mass.*|nitro\.boost/);
  });
});
