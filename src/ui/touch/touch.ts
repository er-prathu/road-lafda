/** On-screen driving controls and the pause menu. Pointer handling only; rules live in controls.ts. */
import settings from "../../../content/touch.json";
import type { DriveInput } from "../../vehicle/types";
import { TouchControls, type Zone } from "./controls";
import { ICONS } from "./icons";
import { sliderSteer } from "./steer";
import "./touch.css";

const LAYOUT_KEY = "roadlafda.touchLayout";
const AUTO_KEY = "roadlafda.autoAccelerate";
const RANGE = settings.sliderRangePx; // thumb travel for full lock

export interface TouchActions {
  camera(): void;
  repair(): void;
  mute(): boolean; // returns the new muted state
  perf(): void; // show or hide the performance read-out
  pause(paused: boolean): void;
}

const store = {
  get: (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Private browsing: the choice lasts for this visit only.
    }
  },
};

export function createTouch(container: HTMLElement, actions: TouchActions) {
  const controls = new TouchControls();
  let layout = store.get(LAYOUT_KEY) === "slider" ? "slider" : "buttons";
  controls.autoGas = store.get(AUTO_KEY) === "1";
  let paused = false;

  const root = document.createElement("div");
  root.className = "touch";

  const div = (className: string, parent: HTMLElement = root) => {
    const out = document.createElement("div");
    out.className = className;
    parent.append(out);
    return out;
  };
  const button = (className: string, name: string, icon: string, caption: string, parent: HTMLElement) => {
    const out = Object.assign(document.createElement("button"), { type: "button", className });
    out.setAttribute("aria-label", name);
    out.innerHTML = icon; // constant strings from icons.ts
    if (caption) out.append(Object.assign(document.createElement("span"), { textContent: caption }));
    parent.append(out);
    return out;
  };

  const zones = new Map<Zone, HTMLButtonElement>();
  /** Light up what is held. The attribute also lets tests read the input state. */
  const show = () => {
    const active: Zone[] = [];
    for (const [zone, element] of zones) {
      const on = controls.isHeld(zone);
      element.classList.toggle("down", on);
      if (on) active.push(zone);
    }
    root.dataset["active"] = active.join(" ");
  };

  /**
   * One surface for a group of buttons. The surface captures each finger, so a thumb can slide from
   * button to button. Between buttons, the last one stays held.
   */
  const pad = (className: string, members: [Zone, string, string, string][]) => {
    const surface = div(className);
    const own = members.map(([zone, name, icon, caption]) => {
      const element = button(`key ${zone}`, name, icon, caption, surface);
      zones.set(zone, element);
      return { zone, element, box: new DOMRect() };
    });
    const under = (x: number, y: number, nearest: boolean): Zone | null => {
      let best: Zone | null = null, distance = Infinity;
      for (const { zone, box } of own) {
        const d = Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom));
        if (d === 0) return zone;
        if (nearest && d < distance && d < 24) [best, distance] = [zone, d];
      }
      return best;
    };
    surface.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      for (const member of own) member.box = member.element.getBoundingClientRect();
      const zone = under(e.clientX, e.clientY, true);
      if (!zone) return;
      surface.setPointerCapture(e.pointerId);
      controls.set(e.pointerId, zone);
      show();
    });
    surface.addEventListener("pointermove", (e) => {
      const current = controls.zoneOf(e.pointerId);
      if (!current || !own.some((m) => m.zone === current)) return;
      const zone = under(e.clientX, e.clientY, false);
      if (zone && zone !== current) {
        controls.set(e.pointerId, zone);
        show();
      }
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
      surface.addEventListener(type, (e) => {
        controls.release(e.pointerId);
        show();
      });
    }
    return surface;
  };

  const arrows = pad("steering arrows", [
    ["left", "Steer left", ICONS.left, ""],
    ["right", "Steer right", ICONS.right, ""],
  ]);
  pad("pedals", [
    ["drift", "Drift", ICONS.drift, "Drift"],
    ["nitro", "Nitro", ICONS.nitro, "Nitro"],
    ["brake", "Brake", ICONS.brake, "Brake"],
    ["gas", "Accelerate", ICONS.gas, "Gas"],
    ["reverse", "Reverse", ICONS.reverse, "Reverse"],
  ]);
  const system = pad("system", [["recover", "Reset to road (hold)", ICONS.recover, "Reset"]]);

  // On its own above the steering thumb, so it isn't slid onto by accident.
  pad("horn-pad", [["horn", "Horn", ICONS.horn, "Horn"]]);

  const slider = button("steering slider", "Steering slider", ICONS.slider, "", root);
  const knob = div("knob", slider);
  let finger: number | null = null;
  let origin = 0;
  const drag = (value: number) => {
    controls.slider = value;
    knob.style.transform = `translateX(${value * RANGE}px)`;
  };
  slider.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    finger = e.pointerId;
    origin = e.clientX;
    slider.setPointerCapture(e.pointerId);
  });
  slider.addEventListener("pointermove", (e) => {
    if (e.pointerId === finger) drag(sliderSteer(e.clientX - origin, RANGE));
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    slider.addEventListener(type, (e) => {
      if (e.pointerId !== finger) return;
      finger = null;
      drag(0);
    });
  }

  const reset = () => {
    finger = null;
    controls.clear();
    if (layout === "slider") drag(0);
    show();
  };

  // Top-left icons: pause, camera, then the recover pad.
  const menu = div("menu");
  const setPaused = (value: boolean) => {
    paused = value;
    reset();
    menu.hidden = !value;
    actions.pause(value);
  };
  const pause = button("icon pause", "Pause", ICONS.pause, "", system);
  const camera = button("icon", "Camera", ICONS.camera, "", system);
  system.prepend(pause, camera);
  // These two are not part of the slide pad.
  for (const element of [pause, camera]) element.addEventListener("pointerdown", (e) => e.stopPropagation());
  pause.addEventListener("click", () => setPaused(true));
  camera.addEventListener("click", actions.camera);

  const panel = div("card", menu);
  panel.append(Object.assign(document.createElement("h2"), { textContent: "Paused" }));
  const item = (text: string, run: (self: HTMLButtonElement) => void) => {
    const out = Object.assign(document.createElement("button"), { type: "button", textContent: text });
    out.addEventListener("click", () => run(out));
    panel.append(out);
    return out;
  };
  const applyLayout = () => {
    arrows.hidden = layout !== "buttons";
    slider.hidden = layout !== "slider";
    controls.slider = layout === "slider" ? 0 : null;
  };
  const steeringText = () => `Steering: ${layout === "slider" ? "slider" : "arrows"}`;
  const autoText = () => `Auto acceleration: ${controls.autoGas ? "on" : "off"}`;
  item("Resume", () => setPaused(false));
  item("Repair car", () => {
    actions.repair();
    setPaused(false);
  });
  item("Performance read-out", () => {
    actions.perf();
    setPaused(false);
  });
  item("Sound: on", (self) => (self.textContent = `Sound: ${actions.mute() ? "off" : "on"}`));
  item(steeringText(), (self) => {
    layout = layout === "buttons" ? "slider" : "buttons";
    store.set(LAYOUT_KEY, layout);
    applyLayout();
    self.textContent = steeringText();
  });
  item(autoText(), (self) => {
    controls.autoGas = !controls.autoGas;
    store.set(AUTO_KEY, controls.autoGas ? "1" : "0");
    self.textContent = autoText();
  });
  menu.hidden = true;
  applyLayout();
  show();

  root.addEventListener("contextmenu", (e) => e.preventDefault());
  const orientation = matchMedia("(orientation: portrait)");
  orientation.addEventListener("change", reset);
  addEventListener("blur", reset);
  document.addEventListener("visibilitychange", reset);
  container.append(root);

  return {
    read(dt: number, speed: number, gear: number): DriveInput {
      return controls.read(paused ? 0 : dt, speed, gear);
    },
    dispose() {
      orientation.removeEventListener("change", reset);
      removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", reset);
      root.remove();
    },
  };
}
