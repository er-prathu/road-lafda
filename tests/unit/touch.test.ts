import { describe, expect, it } from "vitest";
import { stepSteer, TouchControls } from "../../src/ui/touch/controls";

const DT = 1 / 60;
const read = (c: TouchControls, speed = 10, gear = 1) => ({ ...c.read(DT, speed, gear) });

describe("touch steering", () => {
  it("builds up instead of jumping, more slowly at speed, and returns when released", () => {
    const after = (ticks: number, kmh: number, target: number, from = 0) => {
      let s = from;
      for (let i = 0; i < ticks; i++) s = stepSteer(s, target, DT, kmh);
      return s;
    };
    expect(after(1, 0, 1)).toBeLessThan(0.1);
    expect(after(14, 0, 1)).toBeCloseTo(1, 1);
    expect(after(14, 120, 1)).toBeLessThan(0.6);
    expect(after(9, 120, 0, 1)).toBe(0);
  });
});

describe("touch pedals", () => {
  it("reverses from the reverse button without waiting, and drops the throttle", () => {
    const c = new TouchControls();
    c.autoGas = true;
    c.set(1, "reverse");
    const input = read(c, 0, 1);
    expect(input.brake).toBe(1);
    expect(input.throttle).toBe(0);
  });

  it("steers and accelerates with separate fingers", () => {
    const c = new TouchControls();
    c.set(1, "gas");
    c.set(2, "left");
    const input = read(c);
    expect(input.throttle).toBe(1);
    expect(input.steer).toBeLessThan(0);
    c.release(2);
    expect(read(c).throttle).toBe(1);
  });

  it("keeps the throttle when sliding from gas to nitro or drift and back", () => {
    const c = new TouchControls();
    for (const zone of ["gas", "nitro", "gas", "drift", "gas"] as const) {
      c.set(1, zone);
      expect(read(c).throttle, zone).toBe(1);
    }
    c.set(1, "nitro");
    expect(read(c).nitro).toBe(true);
    c.set(1, "drift");
    expect(read(c)).toMatchObject({ handbrake: true, nitro: false, throttle: 1 });
  });

  it("does not accelerate from a drift pressed on its own", () => {
    const c = new TouchControls();
    c.set(1, "drift");
    expect(read(c)).toMatchObject({ handbrake: true, throttle: 0 });
  });

  it("lets the brake override gas, nitro and auto acceleration", () => {
    const c = new TouchControls();
    c.autoGas = true;
    expect(read(c).throttle).toBe(1);
    c.set(1, "nitro");
    c.set(2, "brake");
    expect(read(c)).toMatchObject({ throttle: 0, nitro: false, brake: 1 });
  });

  it("holds the brake back for a moment at a stop, so reverse takes 500 ms", () => {
    const c = new TouchControls();
    c.set(1, "brake");
    expect(read(c, 8).brake).toBe(1);
    let ticks = 0;
    while (read(c, 0).brake === 0) ticks++;
    expect(ticks * DT).toBeCloseTo(0.25, 1);
    expect(read(c, -3, -1).brake).toBe(1);
  });

  it("drops everything on clear", () => {
    const c = new TouchControls();
    c.set(1, "gas");
    c.set(2, "right");
    read(c);
    c.clear();
    expect(read(c)).toMatchObject({ throttle: 0, steer: 0, brake: 0, handbrake: false, nitro: false });
  });
});
