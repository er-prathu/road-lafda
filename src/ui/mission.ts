/** The time trial's screen parts: start button, countdown, clock and arrow, and the result. */
import { formatTime, loadBest, saveBest, type TimeTrial } from "../missions/timeTrial";
import "./mission.css";

export interface MissionActions {
  start(): void;
  quit(): void;
  /** Returns whether meme sounds are now on. */
  memes(): boolean;
}

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement) => {
  const out = document.createElement(tag);
  out.className = className;
  parent.append(out);
  return out;
};

const storage = (): Storage | null => {
  try {
    return localStorage;
  } catch {
    return null;
  }
};

export function createMissionUi(container: HTMLElement, trial: TimeTrial, actions: MissionActions, memesOn: boolean) {
  const root = make("div", "mission", container);
  const button = (text: string, parent: HTMLElement, run: (self: HTMLButtonElement) => void) => {
    const out = make("button", "", parent);
    out.type = "button";
    out.textContent = text;
    out.addEventListener("click", () => {
      out.blur(); // or Space and Enter would press it again while driving
      run(out);
    });
    return out;
  };
  const memeText = (on: boolean) => `Meme sounds: ${on ? "on" : "off"}`;

  const idle = make("div", "mission-idle", root);
  button(`▶ ${trial.spec.name}`, idle, actions.start).classList.add("go");
  const memes = button(memeText(memesOn), idle, () => setMemes(actions.memes()));
  const idleBest = make("span", "best", idle);
  const setMemes = (on: boolean) => (memes.textContent = memeText(on));

  const count = make("div", "mission-count", root);
  count.setAttribute("role", "status");

  const strip = make("div", "mission-strip", root);
  const arrow = make("span", "arrow", strip);
  arrow.textContent = "▲";
  const clock = make("b", "clock", strip);
  const info = make("span", "info", strip);
  button("Restart", strip, actions.start);
  button("Quit", strip, actions.quit);

  const result = make("div", "mission-result", root);
  result.setAttribute("role", "dialog");
  const card = make("div", "card", result);
  const headline = make("h2", "", card);
  const detail = make("p", "", card);
  button("Retry", card, actions.start).classList.add("go");
  button("Free drive", card, actions.quit);

  const set = (node: HTMLElement, value: string) => {
    if (node.textContent !== value) node.textContent = value;
  };
  let shown = "", goLeft = 0, best = loadBest(trial.spec, storage());

  const show = () => {
    idle.hidden = trial.phase !== "idle";
    strip.hidden = trial.phase !== "running" && trial.phase !== "countdown";
    result.hidden = trial.phase !== "success" && trial.phase !== "failed";
    count.hidden = trial.phase !== "countdown" && goLeft <= 0;
    set(idleBest, best === null ? "" : `Best ${formatTime(best)}`);
    container.dataset["mission"] = trial.phase;
  };

  /** Fills the result screen, and records a finished time. */
  const finish = () => {
    if (trial.phase === "success") {
      const record = saveBest(trial.spec, trial.result, storage());
      if (record) best = trial.result;
      headline.textContent = "Ek number!";
      detail.textContent = `Time ${formatTime(trial.result)}${trial.bonus ? ` (clock ${formatTime(trial.time)}, bonus −${trial.bonus.toFixed(1)} s)` : ""}. ` +
        (record ? "New personal best!" : `Best ${formatTime(best!)}.`);
    } else {
      headline.textContent = "Bhau, local sutli!";
      detail.textContent = (trial.reason === "wrecked" ? "The car is too battered to go on." : "Time ran out.") +
        ` Checkpoint ${trial.gate} of ${trial.spec.checkpoints.length}.` +
        (best === null ? "" : ` Best ${formatTime(best)}.`);
    }
  };
  show();

  return {
    setMemes,
    /** `x`, `z`, `dx`, `dz` are the car's position and nose direction. */
    update(dt: number, x: number, z: number, dx: number, dz: number): void {
      if (trial.phase !== shown) {
        if (trial.phase === "success" || trial.phase === "failed") finish();
        goLeft = shown === "countdown" && trial.phase === "running" ? 0.8 : 0;
        shown = trial.phase;
        show();
      }
      if (trial.phase === "countdown") set(count, String(trial.count));
      else if (goLeft > 0) {
        set(count, "GO!");
        if ((goLeft -= dt) <= 0) count.hidden = true;
      }
      if (strip.hidden) return;
      const gate = trial.spec.checkpoints[trial.gate]!;
      const gx = gate.x - x, gz = gate.z - z;
      // Positive when the checkpoint is to the right of the nose.
      const turn = Math.atan2(dx * gz - dz * gx, dx * gx + dz * gz);
      arrow.style.transform = `rotate(${turn.toFixed(2)}rad)`;
      set(clock, formatTime(trial.spec.limit - trial.time + trial.bonus));
      set(info, `${trial.gate + 1}/${trial.spec.checkpoints.length} · ${Math.round(Math.hypot(gx, gz))} m` +
        (trial.bonus ? ` · +${trial.bonus.toFixed(1)} s` : ""));
    },
    dispose: () => root.remove(),
  };
}
