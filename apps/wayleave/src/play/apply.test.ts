import { describe, expect, it, vi } from "vite-plus/test";
import { apply } from "./apply";
import type { Palette } from "./views";
import { defaultSettings } from "./saves/settings";

describe("apply", () => {
  it("hands every setting to its part", () => {
    const sound = { volume: vi.fn() };
    const voices = { quiet: false };
    const root = { dataset: {} as Record<string, string> };
    const hands: { palette: Palette } = { palette: "redgreen" };
    const s = { ...defaultSettings(), master: 0.5, music: 0, effects: 1, quietVoices: true };
    apply({ ...s, reducedMotion: true }, sound, voices, root, hands);
    expect(sound.volume).toHaveBeenCalledWith(0.5, 0, 1);
    expect(voices.quiet).toBe(true);
    expect(hands.palette).toBe("standard");
    expect(root.dataset["motion"]).toBe("reduced");
    apply({ ...s, reducedMotion: false }, sound, voices, root, hands);
    expect(root.dataset["motion"]).toBe("full");
  });
});
