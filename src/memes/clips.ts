/** Which recording to play: pure rules, so they can be tested without audio. */
export const GLOBAL_COOLDOWN = 8;
export const REPEAT_AFTER = 30;

export interface Clip {
  /** The same audio has the same key, even if it is assigned to two events. */
  key: string;
  event: string;
  /** File name. One that starts with a subtitle line's id (`crash.05 …`) belongs to that line. */
  name: string;
}

export const isAudioFile = (name: string): boolean => /\.(mp3|wav)$/i.test(name);

const LINE_ID = /^[a-z]+\.\d+/i;

export function createClipPicker(rng: () => number) {
  const played = new Map<string, number>();
  let last = -Infinity;
  return {
    /** `now` is in seconds. Null means stay quiet and leave the subtitle to speak. */
    pick<T extends Clip>(clips: readonly T[], event: string, lineId: string, now: number): T | null {
      if (now - last < GLOBAL_COOLDOWN) return null;
      const ready = clips.filter((c) => c.event === event && now - (played.get(c.key) ?? -Infinity) >= REPEAT_AFTER);
      const own = ready.filter((c) => c.name.startsWith(lineId));
      // A recording of the line on screen first; otherwise one not tied to any line.
      const from = own.length ? own : ready.filter((c) => !LINE_ID.test(c.name));
      if (!from.length) return null;
      const clip = from[Math.floor(rng() * from.length)]!;
      played.set(clip.key, now);
      last = now;
      return clip;
    },
  };
}
