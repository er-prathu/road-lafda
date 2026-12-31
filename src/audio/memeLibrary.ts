/** Recorded meme dialogue: the shipped clips plus the player's imports, played over a ducked engine. */
import shipped from "../../content/memes/clips.json";
import { createClipPicker, isAudioFile, type Clip } from "../memes/clips";
import { addClip, listClips, removeClip } from "./clipStore";

export interface MemeClip extends Clip {
  /** Set for imported clips, which can be removed. */
  id?: number;
  bytes(): Promise<ArrayBuffer>;
}

interface Output {
  decode(bytes: ArrayBuffer): Promise<AudioBuffer | null>;
  playClip(buffer: AudioBuffer): void;
  stopClip(): void;
}

export function createMemeLibrary(output: Output, rng: () => number) {
  const picker = createClipPicker(rng);
  const buffers = new Map<string, AudioBuffer>();
  const bundled: MemeClip[] = (shipped.clips as { event: string; file: string }[]).map((c) => ({
    key: c.file, event: c.event, name: c.file,
    bytes: async () => {
      const response = await fetch(`${import.meta.env.BASE_URL}assets/audio/memes/${c.file}`);
      if (!response.ok) throw new Error(c.file);
      return response.arrayBuffer();
    },
  }));
  let clips = bundled;
  /** Bumped by `stop`, so a clip still loading does not start after a pause or mute. */
  let turn = 0;
  const now = () => performance.now() / 1000;

  /** Fetches at once and decodes as soon as the audio starts, so a moment plays without delay. */
  const load = async (list: readonly MemeClip[]) => {
    await Promise.all(list.map(async (clip) => {
      if (buffers.has(clip.key)) return;
      try {
        const decoded = await output.decode(await clip.bytes());
        if (!decoded) throw new Error("not audio");
        buffers.set(clip.key, decoded);
      } catch {
        console.warn(`Meme clip ${clip.name} could not be loaded; its line stays text only.`);
      }
    }));
  };
  const loaded = () => clips.filter((c) => buffers.has(c.key));

  const reload = async () => {
    try {
      const stored = await listClips();
      clips = bundled.concat(stored.map((c) => ({
        key: `${c.name}:${c.data.size}`, event: c.event, name: c.name, id: c.id!,
        bytes: () => c.data.arrayBuffer(),
      })));
    } catch {
      // No storage (private browsing): shipped clips only.
    }
    void load(clips);
  };

  /** Plays one clip now. False if it cannot be read or decoded. */
  const play = async (clip: MemeClip): Promise<boolean> => {
    const mine = ++turn;
    try {
      let buffer = buffers.get(clip.key);
      if (!buffer) {
        const decoded = await output.decode(await clip.bytes());
        if (!decoded) return false;
        buffers.set(clip.key, (buffer = decoded));
      }
      if (mine === turn) output.playClip(buffer);
      return true;
    } catch {
      return false;
    }
  };

  return {
    list: (): readonly MemeClip[] => clips,
    play,
    /** Call once where reactions are used. */
    preload: reload,
    has: (event: string, lineId: string, urgent: boolean): boolean => picker.has(loaded(), event, lineId, now(), urgent),
    /** For a gameplay moment. Returns the seconds of dialogue started, 0 when staying quiet. */
    react(event: string, lineId: string, urgent: boolean): number {
      const clip = picker.pick(loaded(), event, lineId, now(), urgent);
      if (!clip) return 0;
      const buffer = buffers.get(clip.key)!;
      turn++;
      output.playClip(buffer);
      return buffer.duration;
    },
    /** Returns the names that were refused: not MP3 or WAV, not audio, or not storable. */
    async add(event: string, files: Iterable<File>): Promise<string[]> {
      const refused: string[] = [];
      for (const file of files) {
        try {
          if (!isAudioFile(file.name) || !(await output.decode(await file.arrayBuffer()))) throw new Error();
          await addClip({ event, name: file.name, data: file });
        } catch {
          refused.push(file.name);
        }
      }
      await reload();
      return refused;
    },
    async remove(id: number): Promise<void> {
      try {
        await removeClip(id);
      } catch {
        return;
      }
      await reload();
    },
    stop(): void {
      turn++;
      output.stopClip();
    },
  };
}

export type MemeLibrary = ReturnType<typeof createMemeLibrary>;
