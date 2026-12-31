import { describe, expect, it } from "vitest";
import { createSlowFrames } from "../../src/debug/slowFrames";

const work = (over = {}) => ({ simMs: 2, renderMs: 8, ticks: 2, shaders: 10, geometries: 100, textures: 20, ...over });

describe("slow frame trace", () => {
  it("blames a long interval on the frame before it", () => {
    const t = createSlowFrames();
    t.note(work(), 0, 20);
    t.judge(33, 1);
    t.note(work({ shaders: 11 }), 0, 21);
    t.judge(120, 2); // the frame that compiled
    t.note(work({ shaders: 11 }), 1, 1);
    t.judge(70, 3); // right after a jump
    t.note(work({ shaders: 11, simMs: 45 }), 1, 30);
    t.judge(90, 4);
    t.note(work({ shaders: 11 }), 1, 31);
    t.judge(250, 5);
    expect(t.list.map((f) => f.cause)).toEqual(["new shader", "after jump", "game code", "outside game code"]);
    expect(t.counts["new shader"]).toBe(1);
    expect(t.list[0]!.newShaders).toBe(1);
  });
});
