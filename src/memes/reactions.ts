/**
 * Event-driven subtitle reactions from the street, with cooldowns and no quick repeats. A first slice of
 * MEME_ENGINE.md: text, plus a recording if the owner has one for the moment.
 */
import lines from "../../content/memes/street.json";

export type Trigger = "giveWay" | "honkBack" | "nearMiss" | "crash" | "dodged" | "suddenStop" | "cutIn" |
  "perfectDrift" | "success" | "failed";
export interface Line { id: string; text: string; translation: string }

/** Higher wins the screen. */
const PRIORITY: Record<Trigger, number> = {
  nearMiss: 1, giveWay: 1, honkBack: 1, dodged: 2, suddenStop: 2, cutIn: 2, perfectDrift: 2, crash: 3,
  success: 5, failed: 5,
};
const CHANCE: Partial<Record<Trigger, number>> = { nearMiss: 0.7 };
/** Seconds before the same kind of moment speaks again. A race result always speaks. */
const COOLDOWN: Record<Trigger, number> = {
  nearMiss: 9, giveWay: 8, honkBack: 6, dodged: 8, suddenStop: 12, cutIn: 12, perfectDrift: 10, crash: 6,
  success: 0, failed: 0,
};
export const TRIGGERS = Object.keys(PRIORITY) as Trigger[];
/** Mission results speak over everything else. */
export const isResult = (trigger: Trigger): boolean => trigger === "success" || trigger === "failed";
const GAP = 4, SHOWN = 2.6, REMEMBER = 8;

/** Chooses what to say, or nothing. Free of the DOM so it can be tested. */
export function createPicker(rng: () => number, voiced: (trigger: Trigger, lineId: string) => boolean = () => false) {
  const recent: string[] = [];
  const spoke = new Map<Trigger, number>();
  let clock = 0, last = -Infinity, lastPriority = 0;
  return {
    tick(dt: number): void {
      clock += dt;
    },
    pick(trigger: Trigger): Line | null {
      const priority = PRIORITY[trigger];
      if (clock - last < GAP && priority <= lastPriority) return null;
      const before = spoke.get(trigger);
      if (before !== undefined && clock - before < COOLDOWN[trigger]) return null;
      if (rng() >= (CHANCE[trigger] ?? 1)) return null;
      const all: Line[] = lines[trigger];
      const fresh = all.filter((l) => !recent.includes(l.id));
      // A line with a recording ready to play beats one that would only be read.
      const recorded = all.filter((l) => voiced(trigger, l.id));
      const from = recorded.length ? recorded : fresh.length ? fresh : all;
      // The first time, the signature line; after that, anything not heard lately.
      const line = before === undefined ? all[0]! : from[Math.floor(rng() * from.length)]!;
      recent.push(line.id);
      if (recent.length > REMEMBER) recent.shift();
      spoke.set(trigger, clock);
      last = clock;
      lastPriority = priority;
      return line;
    },
  };
}

export function createSubtitles(
  container: HTMLElement, rng: () => number,
  /** Plays the line's recording if there is one, and returns its length in seconds. */
  spoken: (trigger: Trigger, line: Line) => number,
  voiced: (trigger: Trigger, lineId: string) => boolean,
) {
  const picker = createPicker(rng, voiced);
  const box = document.createElement("div");
  box.className = "subtitle";
  box.setAttribute("role", "status");
  box.hidden = true;
  const text = document.createElement("b"), translation = document.createElement("small");
  box.append(text, translation);
  container.append(box);
  let left = 0, speaking = 0;
  return {
    say(trigger: Trigger): void {
      // While someone is talking their words stay on screen; only a result may cut in.
      if (speaking > 0 && !isResult(trigger)) return;
      const line = picker.pick(trigger);
      if (!line) return;
      text.textContent = line.text;
      translation.textContent = line.translation;
      box.hidden = false;
      speaking = spoken(trigger, line);
      left = Math.max(SHOWN, speaking + 0.3);
    },
    /** For pause and restart, where the recording is cut off too. */
    clear(): void {
      box.hidden = true;
      left = speaking = 0;
    },
    tick(dt: number): void {
      picker.tick(dt);
      if (speaking > 0) speaking -= dt;
      if (left > 0 && (left -= dt) <= 0) box.hidden = true;
    },
  };
}
