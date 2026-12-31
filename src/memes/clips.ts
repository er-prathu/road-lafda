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
  /** `urgent` moments (mission results) skip the global cooldown, never the repeat rule. */
  const ready = <T extends Clip>(clips: readonly T[], event: string, now: number, urgent: boolean): T[] =>
    !urgent && now - last < GLOBAL_COOLDOWN ? []
      : clips.filter((c) => c.event === event && now - (played.get(c.key) ?? -Infinity) >= REPEAT_AFTER);
  return {
    /** Whether a recording of this very line could play now. */
    has(clips: readonly Clip[], event: string, lineId: string, now: number, urgent = false): boolean {
      return ready(clips, event, now, urgent).some((c) => c.name.startsWith(lineId));
    },
    /** `now` is in seconds. Null means stay quiet and leave the subtitle to speak. */
    pick<T extends Clip>(clips: readonly T[], event: string, lineId: string, now: number, urgent = false): T | null {
      const free = ready(clips, event, now, urgent);
      const own = free.filter((c) => c.name.startsWith(lineId));
      // A recording of the line on screen first; otherwise one not tied to any line.
      const from = own.length ? own : free.filter((c) => !LINE_ID.test(c.name));
      if (!from.length) return null;
      const clip = from[Math.floor(rng() * from.length)]!;
      played.set(clip.key, now);
      last = now;
      return clip;
    },
  };
}
