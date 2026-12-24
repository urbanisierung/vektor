import { describe, expect, test } from "vite-plus/test";
import { defaultSettings, loadSettings, saveSettings } from "./settings";

const shelf = (text: string | null) => ({ getItem: () => text });

const broken = () => {
  throw new Error("private");
};

describe("settings", () => {
  test("goes there and back", () => {
    let kept = "";
    const s = defaultSettings();
    s.quality = "phone";
    s.palette = "tritan";
    s.units = "imperial";
    s.music = 0;
    s.quietVoices = true;
    s.reducedMotion = true;
    s.locale = "de-DE";
    saveSettings(s, { setItem: (_, v) => (kept = v) });
    expect(loadSettings(shelf(kept))).toEqual(s);
  });

  test("tolerates junk", () => {
    for (const text of [null, "{", "7", "null", '{"quality":"best","master":2,"locale":"!!"}']) {
      expect(loadSettings(shelf(text))).toEqual(defaultSettings());
    }
    expect(loadSettings({ getItem: broken })).toEqual(defaultSettings());
    expect(() => saveSettings(defaultSettings(), { setItem: broken })).not.toThrow();
    expect(loadSettings(null)).toEqual(defaultSettings());
  });

  test("takes reduced motion from the system", () => {
    expect(defaultSettings(() => ({ matches: true })).reducedMotion).toBe(true);
    expect(defaultSettings().reducedMotion).toBe(false);
  });
});
