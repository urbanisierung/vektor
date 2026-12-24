import type { Settings } from "./saves/settings";
import type { Palette } from "./views";

/** The setting's names are by the sight, the ramps' by the colours they avoid. */
export const paletteOf = (sight: Settings["palette"]): Palette =>
  sight === "usual" ? "standard" : sight === "tritan" ? "blueyellow" : "redgreen";

/** The settings, each to the part that obeys it. */
export function apply(
  settings: Settings,
  sound: { volume(master: number, music: number, effects: number): void },
  voices: { quiet: boolean },
  root: { dataset: DOMStringMap },
  hands: { palette: Palette },
): void {
  hands.palette = paletteOf(settings.palette);
  sound.volume(settings.master, settings.music, settings.effects);
  voices.quiet = settings.quietVoices;
  root.dataset["motion"] = settings.reducedMotion ? "reduced" : "full";
}
