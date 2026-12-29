import type { VehicleState } from "../vehicle/types";

type Tree = { [key: string]: number | number[] | Tree };

const PRESETS = "roadlafda.presets";

function readPresets(): Record<string, unknown> {
  try {
    return JSON.parse(localStorage.getItem(PRESETS) ?? "{}") as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** Copies matching numbers only, so an old or edited preset cannot add keys or bad values. */
export function assignNumbers(target: unknown, source: unknown): void {
  if (!target || !source || typeof target !== "object" || typeof source !== "object") return;
  const into = target as Record<string, unknown>;
  const from = source as Record<string, unknown>;
  for (const key of Object.keys(into)) {
    const value = from[key];
    if (typeof into[key] === "number") {
      if (typeof value === "number" && Number.isFinite(value)) into[key] = value;
    } else assignNumbers(into[key], value);
  }
}

/** Live tuning: one slider per number, plus reset, copy and named presets. */
export function createPanel(container: HTMLElement, groups: Record<string, object>, changed: () => void) {
  const defaults = structuredClone(groups);
  const root = document.createElement("aside");
  root.className = "panel";
  root.hidden = true;

  const stats = document.createElement("pre");
  const sliders: (() => void)[] = [];

  const slider = (label: string, holder: Record<string | number, number>, key: string | number, initial: number) => {
    const row = document.createElement("label");
    const input = document.createElement("input");
    const value = document.createElement("output");
    input.type = "range";
    input.min = "0";
    input.max = String(initial > 0 ? initial * 2 : 1);
    input.step = String(Number((Number(input.max) / 400).toPrecision(1)));
    const refresh = () => {
      input.value = String(holder[key]);
      value.textContent = String(Number(holder[key]!.toPrecision(5)));
    };
    input.addEventListener("input", () => {
      holder[key] = Number(input.value);
      value.textContent = input.value;
      changed();
    });
    // Give the keys back to driving.
    input.addEventListener("change", () => input.blur());
    refresh();
    sliders.push(refresh);
    row.append(label, input, value);
    return row;
  };

  const section = (title: string, tree: Tree, prefix = ""): HTMLElement[] =>
    Object.entries(tree).flatMap(([key, value]): HTMLElement[] => {
      if (typeof value === "number") return [slider(prefix + key, tree as Record<string, number>, key, value)];
      if (Array.isArray(value)) {
        return value.map((v, i) => slider(`${prefix}${key} ${i + 1}`, value as unknown as Record<number, number>, i, v));
      }
      const group = document.createElement("details");
      group.append(Object.assign(document.createElement("summary"), { textContent: key }), ...section(title, value));
      return [group];
    });

  const refreshAll = () => {
    for (const refresh of sliders) refresh();
    changed();
  };

  const button = (text: string, run: () => void) => {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: text });
    b.addEventListener("click", () => {
      run();
      b.blur();
    });
    return b;
  };

  const name = Object.assign(document.createElement("input"), { type: "text", placeholder: "Preset name", maxLength: 32 });
  const list = document.createElement("select");
  const status = document.createElement("p");
  const listPresets = () => {
    list.replaceChildren(new Option("Load preset…", ""), ...Object.keys(readPresets()).map((n) => new Option(n, n)));
  };
  list.addEventListener("change", () => {
    const preset = readPresets()[list.value];
    if (preset) {
      assignNumbers(groups, preset);
      refreshAll();
      status.textContent = `Loaded ${list.value}`;
    }
    list.blur();
  });
  listPresets();

  const buttons = document.createElement("div");
  buttons.append(
    button("Reset", () => {
      assignNumbers(groups, defaults);
      refreshAll();
      status.textContent = "Reset to file values";
    }),
    button("Copy JSON", () => {
      navigator.clipboard.writeText(JSON.stringify(groups, null, 2)).then(
        () => (status.textContent = "Copied"),
        () => (status.textContent = "Copy was blocked by the browser"),
      );
    }),
    name,
    button("Save", () => {
      const key = name.value.trim();
      if (!key) return void (status.textContent = "Type a preset name first");
      try {
        localStorage.setItem(PRESETS, JSON.stringify({ ...readPresets(), [key]: groups }));
        status.textContent = `Saved ${key}`;
        listPresets();
      } catch {
        status.textContent = "This browser would not store the preset";
      }
    }),
    list,
  );

  // Blind comparison: two saved presets load as X and Y, in random order, until revealed.
  const blind = document.createElement("div");
  let hidden: [string, string] | null = null;
  const pick = (i: 0 | 1) => {
    if (!hidden) return;
    assignNumbers(groups, readPresets()[hidden[i]]);
    refreshAll();
    sliderGroups.hidden = true;
    status.textContent = `Driving ${"XY"[i]}`;
  };
  const sliderGroups = document.createElement("div");
  blind.append(
    button("Blind test", () => {
      const names = Object.keys(readPresets()).sort(() => Math.random() - 0.5);
      if (names.length < 2) return void (status.textContent = "Save two presets first");
      hidden = [names[0]!, names[1]!];
      pick(0);
    }),
    button("X", () => pick(0)),
    button("Y", () => pick(1)),
    button("Reveal", () => {
      if (!hidden) return;
      status.textContent = `X = ${hidden[0]}, Y = ${hidden[1]}`;
      sliderGroups.hidden = false;
    }),
  );

  root.append(stats, buttons, blind, status, sliderGroups);
  for (const [title, tree] of Object.entries(groups)) {
    const group = document.createElement("details");
    group.open = title === "vehicle";
    group.append(Object.assign(document.createElement("summary"), { textContent: title }), ...section(title, tree as Tree));
    sliderGroups.append(group);
  }
  container.append(root);

  return {
    get open() {
      return !root.hidden;
    },
    toggle() {
      root.hidden = !root.hidden;
    },
    show(summary: string, state: VehicleState) {
      const wheels = ["FL", "FR", "RL", "RR"].map((n, i) => {
        const w = state.wheels[i]!;
        return `${n} load ${w.load.toFixed(0).padStart(5)} N  slip ${((w.slipAngle * 180) / Math.PI).toFixed(1).padStart(6)}°`;
      });
      stats.textContent = [summary, `rpm ${state.rpm.toFixed(0)}  gear ${state.gear}`, ...wheels].join("\n");
    },
  };
}
