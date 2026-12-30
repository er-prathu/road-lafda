/** Short subtitle reactions from the street. A small first slice of MEME_ENGINE.md: timing, no repeats. */
import lines from "../../content/memes/street.json";

export type Trigger = "giveWay" | "honkBack" | "nearMiss" | "crash" | "dodged";
export interface Line { id: string; text: string; translation: string }

/** Higher wins the screen. */
const PRIORITY: Record<Trigger, number> = { nearMiss: 1, giveWay: 1, honkBack: 1, dodged: 2, crash: 3 };
const CHANCE: Record<Trigger, number> = { nearMiss: 0.7, giveWay: 1, honkBack: 1, dodged: 1, crash: 1 };
const GAP = 4, SHOWN = 2.6, REMEMBER = 8;

/** Chooses what to say, or nothing. Free of the DOM so it can be tested. */
export function createPicker(rng: () => number) {
  const recent: string[] = [];
  let clock = 0, last = -Infinity, lastPriority = 0;
  return {
    tick(dt: number): void {
      clock += dt;
    },
    pick(trigger: Trigger): Line | null {
      const priority = PRIORITY[trigger];
      if (clock - last < GAP && priority <= lastPriority) return null;
      if (rng() >= CHANCE[trigger]) return null;
      const all: Line[] = lines[trigger];
      const fresh = all.filter((l) => !recent.includes(l.id));
      const from = fresh.length ? fresh : all;
      const line = from[Math.floor(rng() * from.length)]!;
      recent.push(line.id);
      if (recent.length > REMEMBER) recent.shift();
      last = clock;
      lastPriority = priority;
      return line;
    },
  };
}

export function createSubtitles(container: HTMLElement, rng: () => number) {
  const picker = createPicker(rng);
  const box = document.createElement("div");
  box.className = "subtitle";
  box.setAttribute("role", "status");
  box.hidden = true;
  const text = document.createElement("b"), translation = document.createElement("small");
  box.append(text, translation);
  container.append(box);
  let left = 0;
  return {
    say(trigger: Trigger): void {
      const line = picker.pick(trigger);
      if (!line) return;
      text.textContent = line.text;
      translation.textContent = line.translation;
      box.hidden = false;
      left = SHOWN;
    },
    tick(dt: number): void {
      picker.tick(dt);
      if (left > 0 && (left -= dt) <= 0) box.hidden = true;
    },
  };
}
