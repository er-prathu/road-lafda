import { describe, expect, it } from "vitest";
import camera from "../../content/camera.json";
import layout from "../../content/streets/alive.json";
import { createRng } from "../../src/core/rng";
import { Pedestrian } from "../../src/traffic/pedestrian";
import { KINDS, Traffic, type Player } from "../../src/traffic/traffic";
import { BAY, buildPlan, DEPTH, distanceToSegment, inside, segmentsOf } from "../../src/world/streetPlan";

const DT = 1 / 60;
const player = (x: number, z: number, vx = 0, vz = 0, dx = 0, dz = -1): Player =>
  ({ x, z, vx, vz, dx, dz, halfWidth: 0.85, halfLength: 2 });
/** Far from every route. */
const AWAY = player(500, 500);
const traffic = (count = 7, seed = 1) =>
  new Traffic(layout.traffic.routes, count, layout.traffic.cruise, seed, layout.spawn);

describe("street plan", () => {
  const plan = buildPlan(layout.roads, layout.seed);
  const segments = segmentsOf(layout.roads);

  it("is the same every time for the same seed", () => {
    expect(buildPlan(layout.roads, layout.seed)).toEqual(plan);
    expect(plan.plots.length).toBeGreaterThan(20);
  });

  it("keeps buildings and walls off every carriageway and pavement", () => {
    for (const plot of plan.plots) {
      const along = [Math.cos(plot.yaw), -Math.sin(plot.yaw)], back = [Math.sin(plot.yaw), Math.cos(plot.yaw)];
      for (let a = -plot.bays.length * BAY / 2 + 0.2; a < plot.bays.length * BAY / 2; a += 0.5) {
        for (const d of [0.1, DEPTH - 0.2]) {
          const x = plot.x + along[0]! * a + back[0]! * d, z = plot.z + along[1]! * a + back[1]! * d;
          for (const s of segments) expect(distanceToSegment(s, x, z)).toBeGreaterThanOrEqual(s.road.width / 2 + 2.6);
        }
      }
    }
    for (const wall of plan.walls) {
      for (const s of segments) {
        for (let t = 0; t <= s.length; t += 0.5) {
          expect(inside(wall, s.x + s.dx * t, s.z + s.dz * t)).toBe(false);
        }
      }
    }
  });

  it("accepts a bent road, as real map geometry would be", () => {
    const bent = buildPlan([{ id: "bent", points: [0, 0, 40, -30, 90, -35], width: 7, footpath: 2 }], 2);
    expect(bent.plots.length).toBeGreaterThan(5);
  });
});

describe("traffic", () => {
  it("keeps left: each lane's offset from the centre line is on its driver's left", () => {
    const t = traffic();
    for (const a of t.agents) {
      if (Math.abs(a.x) > 20 && Math.abs(a.z) > 20) continue;
      // Left of heading (dx, dz) is (dz, -dx). A north- or southbound lane sits that way from x = 0.
      if (Math.abs(a.dz) > 0.9) expect(Math.sign(a.x)).toBe(Math.sign(a.dz));
      if (Math.abs(a.dx) > 0.9) expect(Math.sign(a.z)).toBe(Math.sign(-a.dx));
    }
  });

  it("runs 30 minutes with no overlap and no permanent jam", () => {
    for (const seed of [1, 7, 99]) {
      const t = traffic(7, seed);
      let worst = Infinity, longest = 0;
      const moved = t.agents.map(() => 0), still = t.agents.map(() => 0);
      for (let i = 0; i < 30 * 60 * 60; i++) {
        t.tick(DT, AWAY);
        t.agents.forEach((a, k) => {
          moved[k]! += a.speed * DT;
          still[k] = a.speed < 0.1 && a.active ? still[k]! + DT : 0;
          longest = Math.max(longest, still[k]!);
        });
        if (i % 6) continue;
        for (let j = 0; j < t.agents.length; j++) {
          for (let k = j + 1; k < t.agents.length; k++) {
            const a = t.agents[j]!, b = t.agents[k]!;
            if (a.active && b.active) worst = Math.min(worst, Math.hypot(a.x - b.x, a.z - b.z));
          }
        }
      }
      expect(worst, `seed ${seed} closest centres`).toBeGreaterThan(1.3);
      expect(t.agents.some((a) => a.kind === 1)).toBe(true);
      expect(longest, `seed ${seed} longest wait`).toBeLessThan(40);
      for (const distance of moved) expect(distance).toBeGreaterThan(1000);
    }
  });

  it("stops behind the player and never appears within 80 m", () => {
    const t = traffic(1);
    const a = t.agents[0]!;
    const block = player(a.x + a.dx * 15, a.z + a.dz * 15);
    for (let i = 0; i < 600; i++) t.tick(DT, block);
    expect(a.speed).toBeLessThan(0.2);
    expect((block.x - a.x) * a.dx + (block.z - a.z) * a.dz).toBeGreaterThan(KINDS[0].halfLength + 2);

    a.active = false;
    let previous = false;
    for (let i = 0; i < 600; i++) {
      t.tick(DT, player(-2.5, 100));
      if (a.active && !previous) expect(Math.hypot(a.x + 2.5, a.z - 100)).toBeGreaterThanOrEqual(80);
      previous = a.active;
    }
  });

  it("queues far enough behind a stopped car to stay out from under the chase camera", () => {
    const t = traffic(1);
    const a = t.agents[0]!;
    const car = player(a.x + a.dx * 20, a.z + a.dz * 20, 0, 0, a.dx, a.dz);
    for (let i = 0; i < 900; i++) t.tick(DT, car);
    const nose = (car.x - a.x) * a.dx + (car.z - a.z) * a.dz - KINDS[0].halfLength;
    expect(nose).toBeGreaterThan(camera.distance + 1.5);
  });

  it("moves over for a horn from behind and honks back otherwise", () => {
    const t = traffic(1);
    const a = t.agents[0]!;
    t.horn(player(a.x - a.dx * 8, a.z - a.dz * 8, 0, 0, a.dx, a.dz));
    expect(t.events.at(-1)?.kind).toBe("giveWay");
    for (let i = 0; i < 90; i++) t.tick(DT, AWAY);
    expect(a.lateral).toBeGreaterThan(0.5);
    t.events.length = 0;
    t.horn(player(a.x + a.dx * 8, a.z + a.dz * 8, 0, 0, -a.dx, -a.dz));
    expect(t.events.at(-1)?.kind).toBe("honkBack");
  });
});

describe("pedestrian", () => {
  const walker = layout.pedestrians.walkers[0]!;

  it("keeps every walker off the carriageway, out of the buildings and clear of the stalls", () => {
    const plan = buildPlan(layout.roads, layout.seed);
    for (const w of layout.pedestrians.walkers) {
      const p = new Pedestrian(w.points, w.speed);
      for (let i = 0; i < 60 * 120; i++) {
        p.tick(DT, AWAY);
        for (const s of segmentsOf(layout.roads)) expect(distanceToSegment(s, p.x, p.z)).toBeGreaterThan(s.road.width / 2 + 0.3);
        for (const wall of plan.walls) expect(inside(wall, p.x, p.z, 0.25)).toBe(false);
        for (const stall of layout.stalls) expect(Math.abs(p.x - stall.x) < 0.55 && Math.abs(p.z - stall.z) < 1).toBe(false);
      }
    }
  });

  /** Signed clearance between the person (radius 0.3) and the car's outline. */
  const clearance = (p: Pedestrian, c: Player) => {
    const rx = p.x - c.x, rz = p.z - c.z;
    const along = Math.abs(rx * c.dx + rz * c.dz) - c.halfLength, across = Math.abs(rx * -c.dz + rz * c.dx) - c.halfWidth;
    return Math.max(along, across) - 0.3;
  };

  it("is never touched in 1,000 charges from any side at any speed", () => {
    const rng = createRng(5);
    let worst = Infinity;
    for (let run = 0; run < 1000; run++) {
      const p = new Pedestrian(walker.points, walker.speed);
      for (let i = 0, n = Math.floor(rng() * 1200); i < n; i++) p.tick(DT, AWAY);
      const angle = rng() * Math.PI * 2, speed = 2 + rng() * 45;
      const dx = Math.cos(angle), dz = Math.sin(angle);
      // Aimed at them, or a little to one side.
      const off = (rng() - 0.5) * 2;
      const car = player(p.x - dx * speed * 1.5 - dz * off, p.z - dz * speed * 1.5 + dx * off, dx * speed, dz * speed, dx, dz);
      for (let i = 0; i < 180; i++) {
        car.x += car.vx * DT;
        car.z += car.vz * DT;
        p.tick(DT, car);
        worst = Math.min(worst, clearance(p, car));
      }
    }
    expect(worst).toBeGreaterThan(0);
  });

  it("is held clear of a parked car that appears on them, and walks otherwise", () => {
    const p = new Pedestrian(walker.points, walker.speed);
    const start = { x: p.x, z: p.z };
    for (let i = 0; i < 300; i++) p.tick(DT, AWAY);
    expect(Math.hypot(p.x - start.x, p.z - start.z)).toBeGreaterThan(4);
    const parked = player(p.x, p.z);
    p.tick(DT, parked);
    expect(clearance(p, parked)).toBeGreaterThan(0);
  });
});
