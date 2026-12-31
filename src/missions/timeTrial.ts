/**
 * A checkpoint time trial: countdown, checkpoints in order, drift and near-miss time credits, success or
 * failure. Pure logic on fixed ticks, driven by plain numbers, so it works on any street or map.
 */
export interface TrialSpec {
  id: string;
  version: number;
  name: string;
  brief: string;
  start: { x: number; z: number; yaw: number };
  /** Seconds on the clock before the run is lost. */
  limit: number;
  /** Total damage stages (of 8) that end the run. */
  wreckedAt: number;
  bonus: { driftSeconds: number; drift: number; nearMiss: number; cap: number };
  checkpoints: { x: number; z: number; r: number }[];
}

export type TrialPhase = "idle" | "countdown" | "running" | "success" | "failed";
export type TrialCue = "count" | "go" | "gate" | "drift" | "nearMiss" | "success" | "failed";

const COUNTDOWN = 3;

export class TimeTrial {
  phase: TrialPhase = "idle";
  /** Whole seconds left in the countdown. */
  count = 0;
  time = 0;
  /** Seconds taken off the clock by drifts and near misses. */
  bonus = 0;
  gate = 0;
  reason: "time" | "wrecked" | null = null;
  /** What happened; the owner reads and empties it. */
  readonly cues: TrialCue[] = [];
  private wait = 0;

  constructor(readonly spec: TrialSpec) {}

  /** The car is held on the start line until the countdown ends. */
  get holding(): boolean {
    return this.phase === "countdown";
  }

  get result(): number {
    return Math.max(0, this.time - this.bonus);
  }

  start(): void {
    this.phase = "countdown";
    this.wait = COUNTDOWN;
    this.count = COUNTDOWN;
    this.time = this.bonus = this.gate = 0;
    this.reason = null;
    this.cues.length = 0;
    this.cues.push("count");
  }

  quit(): void {
    this.phase = "idle";
    this.cues.length = 0;
  }

  tick(dt: number, x: number, z: number, damage: number): void {
    if (this.phase === "countdown") {
      this.wait -= dt;
      // The epsilon keeps a second exactly 60 ticks long despite rounding.
      const left = Math.max(0, Math.ceil(this.wait - 1e-6));
      if (left === this.count) return;
      this.count = left;
      if (left > 0) this.cues.push("count");
      else {
        this.phase = "running";
        this.cues.push("go");
      }
      return;
    }
    if (this.phase !== "running") return;
    this.time += dt;
    const next = this.spec.checkpoints[this.gate]!;
    if (Math.hypot(x - next.x, z - next.z) <= next.r) {
      this.gate++;
      if (this.gate === this.spec.checkpoints.length) {
        this.phase = "success";
        this.cues.push("success");
        return;
      }
      this.cues.push("gate");
    }
    if (damage >= this.spec.wreckedAt) this.fail("wrecked");
    // Bonuses buy time against the limit too.
    else if (this.time - this.bonus >= this.spec.limit) this.fail("time");
  }

  drift(duration: number): void {
    if (this.phase === "running" && duration >= this.spec.bonus.driftSeconds) this.credit(this.spec.bonus.drift, "drift");
  }

  nearMiss(): void {
    if (this.phase === "running") this.credit(this.spec.bonus.nearMiss, "nearMiss");
  }

  private credit(seconds: number, cue: TrialCue): void {
    const given = Math.min(seconds, this.spec.bonus.cap - this.bonus);
    if (given <= 0) return;
    this.bonus += given;
    this.cues.push(cue);
  }

  private fail(reason: "time" | "wrecked"): void {
    this.phase = "failed";
    this.reason = reason;
    this.cues.push("failed");
  }
}

/** `m:ss.t` */
export function formatTime(seconds: number): string {
  const tenths = Math.floor(Math.max(0, seconds) * 10);
  return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, "0")}.${tenths % 10}`;
}

type Store = Pick<Storage, "getItem" | "setItem">;
const key = (spec: TrialSpec) => `roadlafda.best.${spec.id}.v${spec.version}`;

export function loadBest(spec: TrialSpec, store: Store | null): number | null {
  try {
    const value = Number(store?.getItem(key(spec)) ?? NaN);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

/** Saves a finished time if it beats the saved one. Returns true when it did. */
export function saveBest(spec: TrialSpec, seconds: number, store: Store | null): boolean {
  const best = loadBest(spec, store);
  if (best !== null && seconds >= best) return false;
  try {
    store?.setItem(key(spec), seconds.toFixed(2));
  } catch {
    // Private browsing: the best lasts for this visit only.
  }
  return true;
}
