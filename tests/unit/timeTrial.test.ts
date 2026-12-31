import { describe, expect, it } from "vitest";
import spec from "../../content/missions/local-sutli.json";
import { formatTime, loadBest, saveBest, TimeTrial } from "../../src/missions/timeTrial";

const DT = 1 / 60;
const run = (t: TimeTrial, seconds: number, x = 0, z = 200, damage = 0) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) t.tick(DT, x, z, damage);
};
const started = () => {
  const t = new TimeTrial(spec);
  t.start();
  run(t, 3);
  return t;
};

describe("time trial", () => {
  it("counts down three seconds before the clock starts", () => {
    const t = new TimeTrial(spec);
    t.start();
    expect([t.phase, t.count, t.holding]).toEqual(["countdown", 3, true]);
    run(t, 3);
    expect([t.phase, t.time, t.holding]).toEqual(["running", 0, false]);
    expect(t.cues).toEqual(["count", "count", "count", "go"]);
  });

  it("takes checkpoints in order and succeeds at the last", () => {
    const t = started();
    const last = spec.checkpoints.at(-1)!;
    run(t, 0.1, last.x, last.z);
    expect(t.gate).toBe(0);
    for (const gate of spec.checkpoints) run(t, 1 / 60, gate.x, gate.z);
    expect([t.phase, t.gate]).toEqual(["success", spec.checkpoints.length]);
  });

  it("fails on time and on a wreck, and restarts clean", () => {
    const t = started();
    run(t, spec.limit + 0.1);
    expect([t.phase, t.reason]).toEqual(["failed", "time"]);
    t.start();
    expect([t.time, t.gate, t.bonus, t.reason]).toEqual([0, 0, 0, null]);
    run(t, 3);
    run(t, 0.1, 0, 200, spec.wreckedAt);
    expect([t.phase, t.reason]).toEqual(["failed", "wrecked"]);
  });

  it("credits long drifts and near misses while running, up to a cap", () => {
    const t = new TimeTrial(spec);
    t.nearMiss();
    t.start();
    t.drift(5);
    expect(t.bonus).toBe(0);
    run(t, 13);
    t.drift(0.5);
    t.drift(2);
    t.nearMiss();
    expect(t.bonus).toBe(1.5);
    expect(t.result).toBeCloseTo(8.5, 1);
    for (let i = 0; i < 30; i++) t.drift(2);
    expect(t.bonus).toBe(spec.bonus.cap);
  });

  it("keeps the best time, and survives storage that refuses", () => {
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    expect(loadBest(spec, store)).toBeNull();
    expect(saveBest(spec, 52.4, store)).toBe(true);
    expect(saveBest(spec, 60, store)).toBe(false);
    expect(saveBest(spec, 49.9, store)).toBe(true);
    expect(loadBest(spec, store)).toBe(49.9);
    const broken = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } };
    expect(saveBest(spec, 40, broken)).toBe(true);
    expect(formatTime(75.34)).toBe("1:15.3");
  });
});
