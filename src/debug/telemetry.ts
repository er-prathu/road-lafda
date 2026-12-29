/** Frame timing over half-second windows. */
export function createTelemetry() {
  const frames: number[] = [];
  let elapsed = 0;
  let ticks = 0;
  let tickTime = 0;
  const report = { fps: 0, worstMs: 0, tickMs: 0 };
  return {
    report,
    tick(ms: number) {
      ticks++;
      tickTime += ms;
    },
    /** Returns true when the report has new numbers. */
    frame(dt: number): boolean {
      frames.push(dt * 1000);
      elapsed += dt;
      if (elapsed < 0.5) return false;
      report.fps = frames.length / elapsed;
      report.worstMs = Math.max(...frames);
      report.tickMs = ticks ? tickTime / ticks : 0;
      frames.length = 0;
      elapsed = ticks = tickTime = 0;
      return true;
    },
  };
}
