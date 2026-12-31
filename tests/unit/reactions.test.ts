import { describe, expect, it } from "vitest";
import { createPicker } from "../../src/memes/reactions";

const always = () => 0;

describe("reactions", () => {
  it("opens each kind of moment with its signature line", () => {
    const said = (trigger: Parameters<ReturnType<typeof createPicker>["pick"]>[0]) => createPicker(always).pick(trigger)?.text;
    expect(said("crash")).toBe("Arey bhau, kay kartoy!");
    expect(said("perfectDrift")).toBe("Hawa aahe bhavachi!");
    expect(said("nearMiss")).toBe("Thodkyat vachla!");
    expect(said("failed")).toBe("Bhau, local sutli!");
    expect(said("success")).toBe("Ek number!");
  });

  it("cools down each kind, keeps a gap, and lets the race result through", () => {
    const p = createPicker(always);
    expect(p.pick("crash")).not.toBeNull();
    p.tick(5);
    expect(p.pick("crash")).toBeNull(); // still cooling
    expect(p.pick("giveWay")).not.toBeNull();
    expect(p.pick("honkBack")).toBeNull(); // too soon after another line
    expect(p.pick("failed")).not.toBeNull(); // outranks it
    p.tick(5);
    const again = p.pick("crash");
    expect(again).not.toBeNull();
    expect(again!.text).not.toBe("Arey bhau, kay kartoy!");
  });
});
