/**
 * Speaks reaction lines with the device's own speech voices: no recordings, nobody's real voice. Which
 * voices exist differs by device, so `say` reports when there is none and the caller can fall back.
 */
export interface Spoken {
  text: string;
  /** Devanagari spelling of a romanised line, for an Indian-language voice. */
  say?: string;
  lang: string;
}

export function createVoice() {
  const synth = typeof speechSynthesis === "undefined" ? null : speechSynthesis;
  // iOS lets a page speak only after it has spoken once from a tap or key.
  const gestures = ["keydown", "pointerup", "touchend"] as const;
  const stopListening = () => {
    for (const type of gestures) removeEventListener(type, unlock);
  };
  const unlock = () => {
    stopListening();
    synth?.speak(new SpeechSynthesisUtterance(""));
  };
  if (synth) {
    for (const type of gestures) addEventListener(type, unlock);
    synth.getVoices(); // the list loads in the background after the first request
  }

  const find = (voices: SpeechSynthesisVoice[], lang: string) =>
    voices.find((v) => v.lang.replace("_", "-").toLowerCase().startsWith(lang));

  return {
    say(line: Spoken): boolean {
      if (!synth) return false;
      const voices = synth.getVoices();
      // Hindi and Marathi share a script, so either can read the other's line.
      let voice = find(voices, line.lang) ?? find(voices, line.lang === "mr" ? "hi" : "mr");
      let words = line.say ?? line.text;
      // An Indian English voice can read a romanised line, but not Devanagari.
      if (!voice && /^[\x20-\x7e]+$/.test(line.text)) [voice, words] = [find(voices, "en-in"), line.text];
      if (!voice) return false;
      const speech = new SpeechSynthesisUtterance(words);
      speech.voice = voice;
      speech.lang = voice.lang;
      speech.rate = 1.1;
      synth.cancel(); // the newest moment wins
      synth.speak(speech);
      return true;
    },
    stop(): void {
      synth?.cancel();
    },
    dispose(): void {
      stopListening();
      synth?.cancel();
    },
  };
}
