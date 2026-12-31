/** Synthesised engine, tyre and crash sounds. Starts on the first key or tap, as browsers require. */
export function createEngineSound(idleRpm: number) {
  let context: AudioContext | null = null;
  let parts: ReturnType<typeof build> | null = null;
  let muted = false;
  let paused = false;
  let clip: AudioBufferSourceNode | null = null;
  let started: () => void = () => {};
  /** Settles once the first tap or key has created the audio context. */
  const ready = new Promise<void>((done) => (started = done));

  const build = (ctx: AudioContext) => {
    const master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ctx.destination);

    // Engine and tyres go through `bed`, which drops while dialogue plays.
    const bed = ctx.createGain();
    bed.connect(master);
    // Plain gain for dialogue: no filtering, and clips play at their own speed and pitch.
    const voice = ctx.createGain();
    voice.gain.value = 1.4;
    voice.connect(master);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    const engine = ctx.createGain();
    engine.gain.value = 0;
    filter.connect(engine).connect(bed);
    const oscillators = (["sawtooth", "square"] as const).map((type) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.connect(filter);
      osc.start();
      return osc;
    });

    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 2;
    const tyres = ctx.createGain();
    tyres.gain.value = 0;
    source.connect(band).connect(tyres).connect(bed);
    source.start();
    // Distant town noise, silent until a street asks for it.
    const town = ctx.createBiquadFilter();
    town.type = "lowpass";
    town.frequency.value = 420;
    const hum = ctx.createGain();
    hum.gain.value = 0;
    source.connect(town).connect(hum).connect(master);
    return { master, bed, voice, filter, engine, oscillators, noise, band, tyres, hum };
  };

  const unlock = () => {
    if (!context) {
      context = new AudioContext();
      parts = build(context);
      started();
    }
    if (context.state !== "running" && !paused) void context.resume();
  };
  // iOS only counts the end of a touch as permission to play sound.
  const gestures = ["keydown", "pointerdown", "pointerup", "touchend"] as const;
  for (const type of gestures) addEventListener(type, unlock);

  /** One short tone that slides from `from` to `to` hertz. */
  const tone = (type: OscillatorType, from: number, to: number, seconds: number, volume: number, delay = 0) => {
    if (!context || !parts) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator(), gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.linearRampToValueAtTime(to, start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
    gain.gain.setValueAtTime(volume, start + seconds * 0.8);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(parts.master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  };
  let chirp = 3, farHorn = 6;
  const duck = (level: number, seconds: number) => {
    if (context && parts) parts.bed.gain.setTargetAtTime(level, context.currentTime, seconds);
  };
  const stopClip = () => {
    const playing = clip;
    clip = null;
    playing?.stop();
    duck(1, 0.2);
  };

  return {
    /** The player's two-note horn. */
    horn(): void {
      tone("square", 415, 415, 0.45, 0.09);
      tone("square", 520, 520, 0.45, 0.07);
    },
    /** A rickshaw's thinner beep, twice; `closeness` 0..1. */
    beep(closeness: number): void {
      if (closeness <= 0.02) return;
      tone("square", 760, 720, 0.12, 0.08 * closeness, 0.25);
      tone("square", 760, 720, 0.16, 0.08 * closeness, 0.45);
    },
    /** Street sound: a low hum that swells near engines, birds and far-off horns. */
    ambience(dt: number, nearby: number, random: () => number): void {
      if (!context || !parts || context.state !== "running") return;
      parts.hum.gain.setTargetAtTime(0.06 + Math.min(1, nearby) * 0.16, context.currentTime, 0.3);
      if ((chirp -= dt) <= 0) {
        chirp = 2 + random() * 6;
        const pitch = 2400 + random() * 1400;
        for (let i = 0; i < 3; i++) tone("sine", pitch, pitch * 1.3, 0.07, 0.025, i * 0.11);
      }
      if ((farHorn -= dt) <= 0) {
        farHorn = 7 + random() * 14;
        const pitch = 330 + random() * 260;
        tone("triangle", pitch, pitch, 0.25 + random() * 0.4, 0.02);
      }
    },
    update(rpm: number, throttle: number, slide: number, boosting: boolean): void {
      if (!context || !parts) return;
      const now = context.currentTime;
      const firing = Math.max(rpm, idleRpm) / 30; // four cylinders
      parts.oscillators[0]!.frequency.setTargetAtTime(firing, now, 0.03);
      parts.oscillators[1]!.frequency.setTargetAtTime(firing * 0.5, now, 0.03);
      parts.filter.frequency.setTargetAtTime(300 + rpm * 0.25 + throttle * 700, now, 0.05);
      parts.engine.gain.setTargetAtTime(0.09 + throttle * 0.11, now, 0.08);
      parts.band.frequency.setTargetAtTime(boosting ? 2600 : 900, now, 0.05);
      parts.tyres.gain.setTargetAtTime(Math.min(0.25, slide * 0.4) + (boosting ? 0.12 : 0), now, 0.05);
    },
    /** The race's beeps: countdown, go, checkpoint and bonus. */
    cue(kind: string): void {
      if (kind === "count") tone("square", 440, 440, 0.16, 0.12);
      else if (kind === "go") tone("square", 880, 880, 0.4, 0.14);
      else if (kind === "gate") {
        tone("triangle", 660, 660, 0.09, 0.16);
        tone("triangle", 990, 990, 0.14, 0.16, 0.09);
      } else if (kind === "drift" || kind === "nearMiss") tone("sine", 900, 1500, 0.14, 0.1);
    },
    /** Waits for the audio to start. Null if the bytes are not audio. */
    async decode(bytes: ArrayBuffer): Promise<AudioBuffer | null> {
      await ready;
      try {
        return (await context?.decodeAudioData(bytes)) ?? null;
      } catch {
        return null;
      }
    },
    /** One dialogue clip at a time, with the engine turned down under it. */
    playClip(buffer: AudioBuffer): void {
      if (!context || !parts) return;
      stopClip();
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(parts.voice);
      source.onended = () => {
        if (clip !== source) return;
        clip = null;
        duck(1, 0.2);
      };
      duck(0.7, 0.08); // engine and tyres down by 30%
      source.start();
      clip = source;
    },
    stopClip,
    crash(severity: number): void {
      if (!context || !parts) return;
      const source = context.createBufferSource();
      source.buffer = parts.noise;
      const gain = context.createGain();
      const now = context.currentTime;
      gain.gain.setValueAtTime(0.2 + severity * 0.6, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      source.connect(gain).connect(parts.master);
      source.start(now, Math.random() * 0.5, 0.4);
    },
    toggleMute(): boolean {
      muted = !muted;
      if (context && parts) parts.master.gain.setTargetAtTime(muted ? 0 : 0.6, context.currentTime, 0.02);
      return muted;
    },
    /** A hidden tab or a paused game makes no sound. */
    setPaused(value: boolean): void {
      paused = value;
      void (paused ? context?.suspend() : context?.resume());
    },
    dispose(): void {
      for (const type of gestures) removeEventListener(type, unlock);
      clip = null;
      void context?.close();
      context = parts = null;
    },
  };
}
