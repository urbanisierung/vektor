/** The audio guide: the browser's own voice, and the same words to read. */
import type { Work } from "../art/catalogue";

/** Sentences, so that the words on the screen keep up with the voice. */
export const sentences = (text: string): string[] =>
  (text.match(/[^.!?]+[.!?]+["”]?\s*/g) ?? [text]).map((s) => s.trim());

export interface Guide {
  readonly speaking: Work | null;
  say(work: Work): void;
  stop(): void;
  /** Reads aloud, or only shows. */
  voice: boolean;
  volume: number;
}

/** `show` gets each sentence, and "" at the end. */
export function createGuide(
  show: (sentence: string) => void,
  changed: (speaking: boolean) => void,
): Guide {
  const synth = "speechSynthesis" in globalThis ? speechSynthesis : null;
  let work: Work | null = null;
  let turn = 0;
  let timer = 0;
  const pick = (): SpeechSynthesisVoice | null => {
    const voices = synth?.getVoices().filter((v) => v.lang.startsWith("en")) ?? [];
    return (
      voices.find((v) => /natural|neural|premium|enhanced/i.test(v.name)) ??
      voices.find((v) => /google uk english female|samantha|daniel|serena/i.test(v.name)) ??
      voices.find((v) => v.lang === "en-GB") ??
      voices[0] ??
      null
    );
  };
  const stop = (): void => {
    turn++;
    clearTimeout(timer);
    synth?.cancel();
    if (!work) return;
    work = null;
    show("");
    changed(false);
  };
  const guide: Guide = {
    get speaking() {
      return work;
    },
    voice: true,
    volume: 0.9,
    say(next) {
      stop();
      work = next;
      const mine = ++turn;
      changed(true);
      const lines = sentences(next.text);
      const line = (i: number): void => {
        if (mine !== turn) return;
        const text = lines[i];
        if (text === undefined) return stop();
        show(text);
        const reading = 900 + text.length * 62;
        const voice = guide.voice ? pick() : null;
        if (!synth || !voice) {
          timer = setTimeout(() => line(i + 1), reading) as unknown as number;
          return;
        }
        const u = new SpeechSynthesisUtterance(text);
        u.voice = voice;
        u.lang = voice.lang;
        u.rate = 0.96;
        u.volume = guide.volume;
        let done = false;
        const on = (): void => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          line(i + 1);
        };
        u.addEventListener("end", on);
        u.addEventListener("error", on);
        // Some voices never say that they are finished.
        timer = setTimeout(on, reading * 2.2) as unknown as number;
        synth.speak(u);
      };
      line(0);
    },
    stop,
  };
  return guide;
}
