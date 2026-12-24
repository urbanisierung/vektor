import { describe, expect, test } from "vite-plus/test";
import {
  ACTIONS,
  actionOf,
  DEFAULT_BINDINGS,
  defaultSettings,
  keyName,
  loadSettings,
  rebind,
  saveSettings,
} from "./settings";

const stored = (value: unknown): Pick<Storage, "getItem"> => ({
  getItem: () => (typeof value === "string" ? value : JSON.stringify(value)),
});

describe("settings", () => {
  test("defaults, and calm follows the device", () => {
    const settings = loadSettings(null, true);
    expect(settings).toEqual(defaultSettings(true));
    expect(settings).toMatchObject({ textSize: 15, terminalSize: 0, calm: true });
  });

  test("survives a round trip", () => {
    let raw = "";
    const settings = { ...defaultSettings(), volume: 0.3, textSize: 18, terminalSize: 14 };
    saveSettings(settings, { setItem: (_, value) => (raw = value) });
    expect(loadSettings(stored(raw))).toEqual(settings);
  });

  test("broken or wrong values fall back one by one", () => {
    expect(loadSettings(stored("{oops"))).toEqual(defaultSettings());
    const loaded = loadSettings(
      stored({
        tier: "potato",
        volume: 7,
        sensitivity: "fast",
        invertY: 1,
        textSize: 40,
        terminalSize: 3,
        calm: true,
        bindings: { use: ["KeyR"], map: "KeyM", jump: [1], crouch: ["ControlLeft"] },
      }),
    );
    expect(loaded).toEqual({
      ...defaultSettings(),
      calm: true,
      bindings: { ...defaultSettings().bindings, use: ["KeyR"] },
    });
  });

  test("Esc always pauses, whatever was stored", () => {
    const loaded = loadSettings(stored({ bindings: { pause: ["KeyO"], use: ["Escape"] } }));
    expect(loaded.bindings.pause).toEqual(["Escape", "KeyO"]);
    expect(loaded.bindings.use).toEqual([]);
  });

  test("one key does one thing", () => {
    const { bindings, refused } = rebind(DEFAULT_BINDINGS, "use", "KeyF");
    expect(refused).toBeNull();
    expect(bindings.use).toEqual(["KeyF"]);
    expect(bindings.phone).toEqual([]);
    expect(rebind(DEFAULT_BINDINGS, "pause", "KeyO").bindings.pause).toEqual(["Escape", "KeyO"]);
  });

  test("Esc, Tab and Ctrl are not for sale", () => {
    for (const code of ["Escape", "Tab", "ControlLeft", "MetaRight", "F5"]) {
      const { bindings, refused } = rebind(DEFAULT_BINDINGS, "use", code);
      expect(refused).toBeTruthy();
      expect(bindings.use).toEqual(["KeyE"]);
    }
  });

  test("names and lookups", () => {
    expect(["KeyW", "ArrowUp", "ShiftLeft", "Escape", "Space", "Digit4"].map(keyName)).toEqual([
      "W",
      "Up arrow",
      "Left Shift",
      "Esc",
      "Space",
      "4",
    ]);
    expect(actionOf("KeyB", DEFAULT_BINDINGS)).toBe("book");
    expect(actionOf("KeyZ", DEFAULT_BINDINGS)).toBeNull();
    const all = ACTIONS.flatMap((a) => DEFAULT_BINDINGS[a]);
    expect(new Set(all).size).toBe(all.length);
  });
});

test("the phone's tier is a saved value", () => {
  const storage = { getItem: () => JSON.stringify({ tier: "phone" }) };
  expect(loadSettings(storage, false).tier).toBe("phone");
});
