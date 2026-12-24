import { describe, expect, it, vi } from "vite-plus/test";
import { apply } from "./apply";
import { defaultSettings } from "./saves/settings";

describe("apply", () => {
  it("hands every setting to its part", () => {
    const sound = { volume: vi.fn() };
    const voices = { quiet: false };
    const root = { dataset: {} as Record<string, string> };
    const hands = { palette: "standard" as const };
    const camera = { calm: false };
    const s = { ...defaultSettings(), master: 0.5, music: 0, effects: 1, quietVoices: true };
    apply({ ...s, reducedMotion: true, palette: "tritan" }, sound, voices, root, hands, camera);
    expect(sound.volume).toHaveBeenCalledWith(0.5, 0, 1);
    expect([hands.palette, camera.calm]).toEqual(["blueyellow", true]);
    expect(voices.quiet).toBe(true);
    expect(root.dataset["motion"]).toBe("reduced");
    apply({ ...s, reducedMotion: false }, sound, voices, root, hands, camera);
    expect(root.dataset["motion"]).toBe("full");
  });
});
