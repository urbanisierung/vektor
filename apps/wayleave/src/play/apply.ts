import type { Settings } from "./saves/settings";
import type { Palette } from "./views";

const PALETTE: Readonly<Record<Settings["palette"], Palette>> = {
  usual: "standard",
  deutan: "redgreen",
  protan: "redgreen",
  tritan: "blueyellow",
};
export const paletteOf = (s: Settings): Palette => PALETTE[s.palette];

/** The settings, each to the part that obeys it. */
export function apply(
  settings: Settings,
  sound: { volume(master: number, music: number, effects: number): void },
  voices: { quiet: boolean },
  root: { dataset: DOMStringMap },
  hands: { palette: Palette },
  camera: { calm: boolean },
): void {
  sound.volume(settings.master, settings.music, settings.effects);
  voices.quiet = settings.quietVoices;
  hands.palette = paletteOf(settings);
  camera.calm = settings.reducedMotion;
  root.dataset["motion"] = settings.reducedMotion ? "reduced" : "full";
}
