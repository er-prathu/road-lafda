/** Synthesised engine, tyre and crash sounds. Starts on the first key or tap, as browsers require. */
export function createEngineSound(idleRpm: number) {
  let context: AudioContext | null = null;
  let parts: ReturnType<typeof build> | null = null;
  let muted = false;
  let paused = false;

  const build = (ctx: AudioContext) => {
    const master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ctx.destination);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    const engine = ctx.createGain();
    engine.gain.value = 0;
    filter.connect(engine).connect(master);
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
    source.connect(band).connect(tyres).connect(master);
    source.start();
    return { master, filter, engine, oscillators, noise, band, tyres };
  };

  const unlock = () => {
    if (!context) {
      context = new AudioContext();
      parts = build(context);
    }
    if (context.state !== "running" && !paused) void context.resume();
  };
  // iOS only counts the end of a touch as permission to play sound.
  const gestures = ["keydown", "pointerdown", "pointerup", "touchend"] as const;
  for (const type of gestures) addEventListener(type, unlock);

  return {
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
      void context?.close();
      context = parts = null;
    },
  };
}
