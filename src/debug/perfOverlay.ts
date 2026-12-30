/** Optional read-out in the corner: F2, `?perf`, or the pause menu on phones. */
import { TIERS } from "../render/quality";

export const QUALITY_KEY = "roadlafda.quality";

export interface PerfSample {
  fps: number;
  frameMs: number;
  worstMs: number;
  calls: number;
  triangles: number;
  textureMB: number;
  tier: string;
  scale: number;
}

export function savedQuality(): string | null {
  try {
    const value = localStorage.getItem(QUALITY_KEY);
    return value && value in TIERS ? value : null;
  } catch {
    return null;
  }
}

export function createPerfOverlay(container: HTMLElement, visible: boolean) {
  const root = document.createElement("div");
  root.className = "perf";
  root.hidden = !visible;
  const text = document.createElement("pre");
  const quality = document.createElement("select");
  quality.setAttribute("aria-label", "Graphics quality");
  for (const [value, label] of [["", "Quality: auto"], ["high", "High"], ["mobile", "Mobile"], ["low", "Low"]] as const) {
    quality.append(new Option(label, value));
  }
  quality.value = savedQuality() ?? "";
  quality.addEventListener("change", () => {
    try {
      localStorage.setItem(QUALITY_KEY, quality.value);
    } catch {
      // Private browsing: the choice can't be kept, so nothing to reload for.
      return;
    }
    location.reload();
  });
  quality.addEventListener("keydown", (e) => e.stopPropagation());
  root.append(text, quality);
  container.append(root);
  return {
    get visible() {
      return !root.hidden;
    },
    toggle(): void {
      root.hidden = !root.hidden;
    },
    show(s: PerfSample): void {
      text.textContent =
        `${s.fps.toFixed(0)} fps   ${s.frameMs.toFixed(1)} ms (worst ${s.worstMs.toFixed(0)})\n` +
        `draw calls ${s.calls}\ntriangles ${(s.triangles / 1000).toFixed(0)}k incl. shadows\n` +
        `textures ~${s.textureMB.toFixed(0)} MB (estimate)\n${s.tier} tier, scale ${s.scale.toFixed(1)}`;
    },
  };
}
