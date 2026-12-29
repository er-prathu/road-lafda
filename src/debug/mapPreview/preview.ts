import { distanceToPolyline, toLatLon } from "../../world/geo";
import type { RoadEdge } from "../../world/mapTypes";
import { loadMap } from "./data";
import { draw, prepare } from "./draw";
import { DEFAULT_LAYERS, type LayerId } from "./layers";
import { buildPanel, el } from "./panel";
import { fit, toWorld, zoomAt, type View } from "./view";
import "./preview.css";

export async function startMapPreview(root: HTMLElement): Promise<void> {
  const data = await loadMap("panvel");
  const shapes = prepare(data);

  const canvas = el("canvas", { tabIndex: 0, ariaLabel: "Map of Panvel. Drag to pan, scroll or +/- to zoom." });
  const readout = el("div", { className: "readout" });
  const scaleBar = el("div", { className: "scalebar" });
  const panel = el("aside");
  const attribution = el("a", {
    className: "attribution", textContent: data.region.attribution,
    href: "https://www.openstreetmap.org/copyright", target: "_blank", rel: "noreferrer",
  });
  const stage = el("main", {}, canvas, el("div", { className: "north", textContent: "▲ N" }), readout, scaleBar, attribution);
  root.replaceChildren(stage, panel);

  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw a 2D canvas.");

  const view: View = { x: 0, z: 0, scale: 1, width: 1, height: 1 };
  const layers = new Set<LayerId>(DEFAULT_LAYERS);
  let selected: RoadEdge | null = null;
  let queued = false;
  let pixelRatio = 1;

  const redraw = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      draw(context, view, data, shapes, layers, selected, pixelRatio);
      // A round distance that is roughly 100 pixels long.
      const target = 100 / view.scale;
      const power = 10 ** Math.floor(Math.log10(target));
      const metres = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= target) ?? target;
      scaleBar.style.width = `${metres * view.scale}px`;
      scaleBar.textContent = metres >= 1000 ? `${metres / 1000} km` : `${metres} m`;
      canvas.dataset["view"] = `${view.x.toFixed(1)},${view.z.toFixed(1)},${view.scale.toFixed(3)}`;
    });
  };

  const controls = buildPanel(panel, data, layers, {
    toggle(layer, on) {
      if (on) layers.add(layer);
      else layers.delete(layer);
      redraw();
    },
    goto(x, z, scale) {
      Object.assign(view, { x, z, scale });
      redraw();
    },
    fit() {
      fit(view, data.region.halfSize);
      redraw();
    },
  });

  const resize = () => {
    pixelRatio = Math.min(devicePixelRatio, 2);
    view.width = Math.max(1, stage.clientWidth);
    view.height = Math.max(1, stage.clientHeight);
    canvas.width = Math.round(view.width * pixelRatio);
    canvas.height = Math.round(view.height * pixelRatio);
    redraw();
  };
  resize();
  fit(view, data.region.halfSize);
  new ResizeObserver(resize).observe(stage);

  const select = (sx: number, sy: number) => {
    const [x, z] = toWorld(view, sx, sy);
    let best: RoadEdge | null = null;
    let bestDistance = 10 / view.scale;
    for (const edge of data.graph.edges) {
      // Subtract half the width so clicking anywhere on a wide road counts.
      const distance = Math.max(0, distanceToPolyline(edge.points, x, z) - edge.width / 2);
      if (distance < bestDistance || (best && distance === bestDistance && edge.level > best.level)) {
        best = edge;
        bestDistance = distance;
      }
    }
    selected = best;
    controls.showRoad(best);
    redraw();
  };

  const pointers = new Map<number, { x: number; y: number }>();
  let moved = 0;
  const local = (event: PointerEvent | WheelEvent) => {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    if (pointers.size === 0) moved = 0;
    pointers.set(event.pointerId, local(event));
  });
  canvas.addEventListener("pointermove", (event) => {
    const now = local(event);
    const [x, z] = toWorld(view, now.x, now.y);
    const { lat, lon } = toLatLon(data.region, x, z);
    readout.textContent =
      `${lat.toFixed(6)}, ${lon.toFixed(6)}  ·  ${x.toFixed(0)} m east, ${(-z).toFixed(0)} m north`;

    const before = pointers.get(event.pointerId);
    if (!before) return;
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      const oldSpread = Math.hypot(before.x - other.x, before.y - other.y);
      const newSpread = Math.hypot(now.x - other.x, now.y - other.y);
      if (oldSpread > 0) zoomAt(view, newSpread / oldSpread, (now.x + other.x) / 2, (now.y + other.y) / 2);
      moved = Infinity; // a pinch is never a click
    } else {
      view.x -= (now.x - before.x) / view.scale;
      view.z -= (now.y - before.y) / view.scale;
      moved += Math.hypot(now.x - before.x, now.y - before.y);
    }
    pointers.set(event.pointerId, now);
    redraw();
  });
  const release = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return;
    if (event.type === "pointerup" && pointers.size === 0 && moved < 5) {
      const { x, y } = local(event);
      select(x, y);
    }
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    const { x, y } = local(event);
    zoomAt(view, Math.exp(-event.deltaY * 0.0015), x, y);
    redraw();
  }, { passive: false });
  canvas.addEventListener("keydown", (event) => {
    const step = 80 / view.scale;
    if (event.key === "ArrowLeft") view.x -= step;
    else if (event.key === "ArrowRight") view.x += step;
    else if (event.key === "ArrowUp") view.z -= step;
    else if (event.key === "ArrowDown") view.z += step;
    else if (event.key === "+" || event.key === "=") zoomAt(view, 1.4, view.width / 2, view.height / 2);
    else if (event.key === "-") zoomAt(view, 1 / 1.4, view.width / 2, view.height / 2);
    else if (event.key === "0") fit(view, data.region.halfSize);
    else return;
    event.preventDefault();
    redraw();
  });
}
