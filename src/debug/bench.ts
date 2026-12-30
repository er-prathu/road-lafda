/**
 * `?bench` (or `?bench=900` for a 15-minute run): parks the car at fixed points, records what each view costs,
 * then keeps cycling them and records frame times. The same code runs on a phone and in tools/bench.mjs.
 */
import type { Pose } from "../vehicle/vehicle";

const SETTLE = 12; // frames before a view is read
const HOLD = 1.5; // seconds per view during the timed part
const WARMUP = 3;

export function createBench(
  container: HTMLElement, poses: Pose[], seconds: number, move: (pose: Pose) => void, info: () => Record<string, unknown>,
) {
  const views: { pose: Pose; calls: number; triangles: number }[] = [];
  const frames: number[] = [];
  let index = 0, settle = SETTLE, held = 0, elapsed = 0, done = false, shown = 0;
  const panel = document.createElement("div");
  panel.className = "bench";
  const text = document.createElement("pre");
  const copy = document.createElement("button");
  copy.textContent = "Copy results";
  copy.addEventListener("click", () => void navigator.clipboard?.writeText(container.dataset["bench"] ?? ""));
  panel.append(text, copy);
  container.append(panel);
  move(poses[0]!);

  const report = () => {
    const sorted = [...frames].sort((a, b) => b - a);
    const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
    const worst = views.reduce((a, b) => (b.triangles > a.triangles ? b : a), views[0]!);
    const result = {
      done,
      seconds: Math.round(elapsed),
      fps: +(1000 / mean(frames)).toFixed(1),
      low1Fps: +(1000 / mean(sorted.slice(0, Math.max(1, Math.floor(sorted.length / 100))))).toFixed(1),
      worstMs: +(sorted[0] ?? 0).toFixed(1),
      worstTriangles: worst.triangles,
      worstCalls: Math.max(...views.map((v) => v.calls)),
      meanTriangles: Math.round(mean(views.map((v) => v.triangles))),
      meanCalls: Math.round(mean(views.map((v) => v.calls))),
      worstView: `z ${worst.pose.z}, x ${worst.pose.x}`,
      views: views.length,
      ...info(),
    };
    container.dataset["bench"] = JSON.stringify(result);
    text.textContent = `${done ? "BENCHMARK DONE" : `benchmark ${Math.round(elapsed)}/${seconds} s`}\n` +
      `fps ${result.fps}  1% low ${result.low1Fps}  worst ${result.worstMs} ms\n` +
      `triangles worst ${result.worstTriangles}  mean ${result.meanTriangles}\n` +
      `draw calls worst ${result.worstCalls}  mean ${result.meanCalls}\n` +
      `textures ~${String(result["textureMB" as keyof typeof result])} MB  tier ${String(result["tier" as keyof typeof result])}\n` +
      `${navigator.userAgent.slice(0, 90)}`;
  };

  return {
    /** Call after each rendered frame. */
    frame(dt: number, calls: number, triangles: number): void {
      if (done) return;
      // First pass: read each view once. Nothing is timed while the views jump.
      if (views.length < poses.length) {
        if (--settle > 0) return;
        views.push({ pose: poses[index]!, calls, triangles });
        index = (index + 1) % poses.length;
        settle = SETTLE;
        move(poses[index]!);
        text.textContent = `measuring view ${views.length}/${poses.length}`;
        return;
      }
      elapsed += dt;
      held += dt;
      if (elapsed > WARMUP) frames.push(dt * 1000);
      if (held > HOLD) {
        held = 0;
        index = (index + 1) % poses.length;
        move(poses[index]!);
      }
      shown += dt;
      done = elapsed >= seconds + WARMUP;
      if ((shown > 1 && frames.length) || done) {
        shown = 0;
        report();
      }
    },
  };
}
