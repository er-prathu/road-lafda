/**
 * What was going on when a benchmark frame ran long. A frame's interval is only known when the next one starts,
 * so each frame's work is noted as it ends and judged one frame later.
 */

/** A 30 fps frame is 33 ms; past this, at least one was missed. */
export const SLOW_MS = 50;
const KEPT = 60; // the first ones; the counts cover the whole run
const AFTER_JUMP = 3; // frames
const BUSY_MS = 30;

export interface FrameWork {
  simMs: number; // fixed ticks
  renderMs: number; // view updates and draw submission
  ticks: number; // more than a few means catching up
  shaders: number; // programs, geometries and textures the renderer holds after this frame
  geometries: number;
  textures: number;
}

export type Cause = "new shader" | "new upload" | "after jump" | "game code" | "outside game code";

export interface SlowFrame {
  at: number; ms: number; cause: Cause; view: number; framesSinceJump: number;
  simMs: number; renderMs: number; ticks: number; newShaders: number; newGeometries: number; newTextures: number;
}

/** The first that applies. "Outside game code" is the browser, the GPU or the phone: our own timers were short. */
export function causeOf(f: Omit<SlowFrame, "cause">): Cause {
  if (f.newShaders > 0) return "new shader";
  if (f.newGeometries > 0 || f.newTextures > 0) return "new upload";
  if (f.framesSinceJump <= AFTER_JUMP) return "after jump";
  return f.simMs + f.renderMs > BUSY_MS ? "game code" : "outside game code";
}

export function createSlowFrames() {
  const list: SlowFrame[] = [];
  const counts: Partial<Record<Cause, number>> = {};
  const last = { simMs: 0, renderMs: 0, ticks: 0, shaders: 0, geometries: 0, textures: 0 };
  const added = { newShaders: 0, newGeometries: 0, newTextures: 0 };
  let noted = false, view = 0, framesSinceJump = 0;

  return {
    list, counts,
    /** `ms` is the interval that just ended: the cost of the frame noted last. */
    judge(ms: number, at: number): void {
      if (!noted || ms <= SLOW_MS) return;
      const f = {
        at: +at.toFixed(1), ms: Math.round(ms), view, framesSinceJump, simMs: Math.round(last.simMs),
        renderMs: Math.round(last.renderMs), ticks: last.ticks, ...added,
      };
      const cause = causeOf(f);
      counts[cause] = (counts[cause] ?? 0) + 1;
      if (list.length < KEPT) list.push({ ...f, cause });
    },
    note(work: FrameWork, atView: number, sinceJump: number): void {
      added.newShaders = noted ? Math.max(0, work.shaders - last.shaders) : 0;
      added.newGeometries = noted ? Math.max(0, work.geometries - last.geometries) : 0;
      added.newTextures = noted ? Math.max(0, work.textures - last.textures) : 0;
      Object.assign(last, work);
      view = atView;
      framesSinceJump = sinceJump;
      noted = true;
    },
  };
}
