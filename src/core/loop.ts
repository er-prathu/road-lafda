export const TICK = 1 / 60;
export const MAX_STEPS = 4;

/** Fixed-step accumulator. Feed it real elapsed seconds; it says how many ticks to run. */
export class FixedStepper {
  private accumulator = 0;
  /** How far between the last two ticks the current frame is, 0..1. */
  alpha = 0;

  advance(elapsed: number): number {
    this.accumulator += Math.max(0, elapsed);
    // A tiny tolerance stops float error from losing a tick at exact multiples.
    let steps = Math.floor(this.accumulator / TICK + 1e-6);
    if (steps > MAX_STEPS) {
      steps = MAX_STEPS;
      this.accumulator = 0; // drop time rather than spiral
    } else {
      this.accumulator = Math.max(0, this.accumulator - steps * TICK);
    }
    this.alpha = Math.min(1, this.accumulator / TICK);
    return steps;
  }

  reset(): void {
    this.accumulator = 0;
    this.alpha = 0;
  }
}
