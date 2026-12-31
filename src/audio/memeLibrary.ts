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
  };
  void reload();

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
    /** For a gameplay moment; stays quiet when nothing suitable is ready. */
    react(event: string, lineId: string): void {
      const clip = picker.pick(clips, event, lineId, performance.now() / 1000);
      if (clip) void play(clip);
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
