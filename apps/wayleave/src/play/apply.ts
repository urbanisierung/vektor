import type { Settings } from "./saves/settings";

/** The settings, each to the part that obeys it. */
export function apply(
  settings: Settings,
  sound: { volume(master: number, music: number, effects: number): void },
  voices: { quiet: boolean },
  root: { dataset: DOMStringMap },
): void {
  sound.volume(settings.master, settings.music, settings.effects);
  voices.quiet = settings.quietVoices;
  root.dataset["motion"] = settings.reducedMotion ? "reduced" : "full";
}
