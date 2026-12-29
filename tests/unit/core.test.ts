import { describe, expect, it } from "vitest";
import base from "../../content/vehicles/hatchback.json";
import { EventQueue } from "../../src/core/events";
import { FixedStepper, MAX_STEPS, TICK } from "../../src/core/loop";
import { quatFromYaw, quat, rotate, vec3 } from "../../src/core/math";
import { createRng } from "../../src/core/rng";
import { assignNumbers } from "../../src/debug/panel";
import { Drivetrain } from "../../src/vehicle/drivetrain";
import { suspensionLoad } from "../../src/vehicle/suspension";
import { gripScale, sideCurve } from "../../src/vehicle/tyre";

describe("fixed stepper", () => {
  it("runs 60 ticks per second at any frame rate and caps catch-up", () => {
    for (const fps of [30, 60, 144]) {
      const stepper = new FixedStepper();
      let ticks = 0;
      for (let i = 0; i < fps * 2; i++) ticks += stepper.advance(1 / fps);
      expect(ticks).toBeGreaterThanOrEqual(119);
      expect(ticks).toBeLessThanOrEqual(120);
    }
    const stepper = new FixedStepper();
    expect(stepper.advance(5)).toBe(MAX_STEPS);
    expect(stepper.advance(TICK / 2)).toBe(0);
    expect(stepper.alpha).toBeCloseTo(0.5);
  });
});

describe("events", () => {
  it("delivers only on flush, and defers events raised by listeners", () => {
    const events = new EventQueue<{ a: number }>();
    const seen: number[] = [];
    events.on("a", (n) => {
      seen.push(n);
      if (n === 1) events.emit("a", 2);
    });
    events.emit("a", 1);
    expect(seen).toEqual([]);
    events.flush();
    expect(seen).toEqual([1]);
    events.flush();
    expect(seen).toEqual([1, 2]);
  });
});

describe("maths", () => {
  it("repeats the same random numbers for a seed", () => {
    const a = createRng(5), b = createRng(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("turns a -Z nose left for positive yaw", () => {
    const nose = rotate(vec3(), quatFromYaw(quat(), Math.PI / 2), 0, 0, -1);
    expect(nose.x).toBeCloseTo(-1);
    expect(nose.z).toBeCloseTo(0);
  });
});

describe("vehicle parts", () => {
  it("never pulls the car down with the suspension", () => {
    expect(suspensionLoad(base.suspension, 0.0765, 0, 0.0765)).toBeCloseTo(1912.5);
    expect(suspensionLoad(base.suspension, 0.01, -2, 0.01)).toBe(0);
  });

  it("peaks tyre grip at the peak angle and settles at the sliding value", () => {
    const rad = (d: number) => (d * Math.PI) / 180;
    expect(sideCurve(base.tyres, 0)).toBe(0);
    expect(sideCurve(base.tyres, rad(8))).toBeCloseTo(1);
    expect(sideCurve(base.tyres, rad(4))).toBeGreaterThan(0.6);
    expect(sideCurve(base.tyres, rad(25))).toBeCloseTo(0.75);
    expect(sideCurve(base.tyres, rad(-60))).toBeCloseTo(0.75);
    expect(gripScale(300, 400, 250)).toBeCloseTo(0.5);
    expect(gripScale(30, 40, 250)).toBe(1);
  });

  it("shifts up with speed, pausing drive during the shift", () => {
    const box = new Drivetrain(base);
    let cuts = 0;
    for (let speed = 0; speed < 35; speed += 0.05) {
      if (box.update(speed, 1, 0, TICK) === 0) cuts++;
    }
    expect(box.gear).toBe(5);
    expect(cuts).toBeGreaterThan(20);
  });

  it("loads only known finite numbers from a preset", () => {
    const target = { a: 1, nested: { b: 2, list: [3, 4] } };
    assignNumbers(target, { a: "9", extra: 1, nested: { b: 5, list: [6, Number.NaN] } });
    expect(target).toEqual({ a: 1, nested: { b: 5, list: [6, 4] } });
  });
});
