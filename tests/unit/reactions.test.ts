import { describe, expect, it } from "vitest";
import { existsSync, readdirSync } from "node:fs";
import shipped from "../../content/memes/clips.json";
import { createClipPicker, isAudioFile } from "../../src/memes/clips";
import { createPicker, TRIGGERS } from "../../src/memes/reactions";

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

describe("recorded lines", () => {
  it("lets a mission result skip the global cooldown but not the repeat rule", () => {
    const p = createClipPicker(() => 0);
    const clips = [{ key: "c", name: "crash.05.mp3", event: "crash" }, { key: "l", name: "lost.01.mp3", event: "failed" }];
    expect(p.pick(clips, "crash", "crash.05", 0)).not.toBeNull();
    expect(p.has(clips, "failed", "lost.01", 1)).toBe(false);
    expect(p.pick(clips, "failed", "lost.01", 1, true)?.key).toBe("l");
    expect(p.pick(clips, "failed", "lost.01", 20, true)).toBeNull(); // heard 19 s ago
  });

  it("prefers a line that has a recording over one that would only be read", () => {
    let ready = true;
    const p = createPicker(() => 0.99, (_, id) => ready && id === "crash.05");
    expect(p.pick("crash")?.id).toBe("crash.05");
    p.tick(7);
    expect(p.pick("crash")?.id).toBe("crash.05");
    ready = false;
    p.tick(7);
    expect(p.pick("crash")?.id).not.toBe("crash.05");
  });

  it("ships the ten first lines, one per event, each named for its subtitle", () => {
    const listed = shipped.clips as { event: string; file: string }[];
    expect(listed.map((c) => `${c.file}:${c.event}`).sort()).toEqual([
      "crash.05.mp3:crash", "cut.01.mp3:cutIn", "dodge.01.mp3:dodged", "drift.01.mp3:perfectDrift", "give.01.mp3:giveWay",
      "honk.01.mp3:honkBack", "lost.01.mp3:failed", "near.05.mp3:nearMiss", "stop.01.mp3:suddenStop", "win.01.mp3:success",
    ]);
  });
});

describe("meme clips", () => {
  const clip = (name: string, event = "crash") => ({ key: name, name, event });

  it("waits eight seconds between clips and thirty before repeating one", () => {
    const p = createClipPicker(() => 0);
    const clips = [clip("a.mp3"), clip("b.wav")];
    expect(p.pick(clips, "crash", "crash.01", 0)?.name).toBe("a.mp3");
    expect(p.pick(clips, "crash", "crash.01", 7.9)).toBeNull();
    expect(p.pick(clips, "crash", "crash.01", 8)?.name).toBe("b.wav");
    expect(p.pick(clips, "crash", "crash.01", 16)).toBeNull(); // both heard lately
    expect(p.pick(clips, "crash", "crash.01", 30)?.name).toBe("a.mp3");
  });

  it("matches a clip to its subtitle and never speaks another line's words", () => {
    const clips = [clip("general.mp3"), clip("crash.05 bhau.mp3")];
    expect(createClipPicker(() => 0).pick(clips, "crash", "crash.05", 0)?.name).toBe("crash.05 bhau.mp3");
    expect(createClipPicker(() => 0.99).pick(clips, "crash", "crash.01", 0)?.name).toBe("general.mp3");
    expect(createClipPicker(() => 0).pick(clips, "dodged", "dodge.01", 0)).toBeNull();
  });

  it("accepts only MP3 and WAV", () => {
    expect(["a.mp3", "B.WAV"].every(isAudioFile)).toBe(true);
    expect(["a.ogg", "a.mp3.exe", "mp3"].some(isAudioFile)).toBe(false);
  });

  it("publishes no audio that is not listed with its clearance", () => {
    const listed = shipped.clips as { event: string; file: string; recordedBy?: string; licence?: string }[];
    for (const c of listed) {
      expect(TRIGGERS as string[]).toContain(c.event);
      expect(isAudioFile(c.file) && existsSync(`public/assets/audio/memes/${c.file}`), c.file).toBe(true);
      expect(!!c.recordedBy && !!c.licence, `${c.file} needs recordedBy and licence`).toBe(true);
    }
    const onDisk = existsSync("public/assets/audio/memes") ? readdirSync("public/assets/audio/memes") : [];
    expect(onDisk.filter(isAudioFile).filter((f) => !listed.some((c) => c.file === f))).toEqual([]);
  });
});
