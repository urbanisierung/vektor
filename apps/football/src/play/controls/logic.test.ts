import {
  About,
  Body,
  Button,
  Flag,
  LAYOUT,
  Match,
  Now,
  PLAYER_FLOATS,
} from "@vektor/football-wasm";
import { PLAYER_WORDS } from "@vektor/football-wasm";
import { describe, expect, it } from "vite-plus/test";
import { DEFAULTS } from "../settings";
import {
  attacking,
  keyBits,
  nearerMate,
  padBits,
  steer,
  swipeShot,
  trickStick,
  turn,
  captured,
} from "./logic";

const out = () => ({ x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 });

describe("turn", () => {
  it("passes through when the camera looks along -z", () => {
    const o = out();
    turn(o, 1, 0, 0);
    expect([o.x, o.y]).toEqual([1, 0]);
  });
  it("turns up to -x when the camera looks left by a quarter", () => {
    const o = out();
    turn(o, 0, 1, Math.PI / 2);
    expect(o.x).toBeCloseTo(-1);
    expect(o.y).toBeCloseTo(0);
  });
});

describe("trick stick", () => {
  it("gives direction on the pitch and push", () => {
    const o = out();
    trickStick(o, 1, 0, 0);
    expect(o.yaw).toBeCloseTo(-Math.PI / 2);
    expect(o.pitch).toBeCloseTo(Math.PI / 2);
    trickStick(o, 0, 1, 1);
    expect(o.yaw).toBeCloseTo(1);
  });
  it("is zero when idle", () => {
    const o = out();
    trickStick(o, 0.1, 0.05, 1);
    expect([o.yaw, o.pitch]).toEqual([0, 0]);
  });
});

describe("keys and pad", () => {
  it("maps keys to bits and a direction", () => {
    const held = new Set(["KeyD", "ShiftLeft", "ArrowUp", "ArrowLeft"]);
    expect(keyBits(held, DEFAULTS.keys)).toBe(Button.shoot | Button.sprint);
    const s = [0, 0];
    steer(s, held, DEFAULTS.keys);
    expect(s[0]).toBeCloseTo(-Math.SQRT1_2);
    expect(s[1]).toBeCloseTo(Math.SQRT1_2);
  });
  it("maps pad buttons by the settings", () => {
    const buttons = Array.from({ length: 16 }, (_, i) => ({ pressed: i === 0 || i === 7 }));
    expect(padBits(buttons, DEFAULTS.pad)).toBe(Button.pass | Button.sprint);
    expect(padBits(buttons, { ...DEFAULTS.pad, pass: -1 })).toBe(Button.sprint);
  });
});

describe("swipe", () => {
  it("ignores a tap", () => {
    expect(swipeShot([0, 0, 10, 0], 2)).toBeNull();
  });
  it("shoots where it goes, longer is harder, capped", () => {
    const short = swipeShot([0, 100, 0, 40], 2)!;
    expect([short.x, short.y]).toEqual([0, 1]);
    const long = swipeShot([0, 600, 0, 0], 2)!;
    expect(long.ticks).toBe(42);
    expect(long.ticks).toBeGreaterThan(short.ticks);
    expect(long.curved).toBe(false);
  });
  it("sees a curve", () => {
    expect(swipeShot([0, 0, 40, -60, 0, -120], 3)!.curved).toBe(true);
  });
});

describe("the match", () => {
  const floats = new Float32Array(LAYOUT.floats);
  const words = new Uint32Array(LAYOUT.words);
  const place = (p: number, x: number): void => {
    floats[Match.players + p * PLAYER_FLOATS + Body.pos] = x;
  };
  for (let p = 0; p < 22; p++) place(p, 40);

  it("takes the nearer mate only when clearly nearer, never the keeper or the gone", () => {
    place(0, 0);
    place(5, 20);
    place(6, 18);
    expect(nearerMate(floats, words, 0, 5)).toBe(false);
    place(6, 4);
    expect(nearerMate(floats, words, 0, 5)).toBe(true);
    words[Now.players + 6 * PLAYER_WORDS + About.flags] = Flag.gone;
    expect(nearerMate(floats, words, 0, 5)).toBe(false);
  });

  it("knows who has the ball", () => {
    words[Now.phase] = 1;
    words[Now.owner] = 14;
    expect(attacking(words, 0)).toBe(false);
    expect(attacking(words, 1)).toBe(true);
    words[Now.owner] = 255;
    words[Now.last] = 3;
    expect(attacking(words, 0)).toBe(true);
    words[Now.phase] = 4;
    words[Now.taking] = 1;
    expect(attacking(words, 0)).toBe(false);
  });
});

describe("a new key or button", () => {
  it("is not the one that pauses the match", () => {
    expect(captured("key", "KeyP")).toBeNull();
    expect(captured("key", "Escape")).toBeNull();
    expect(captured("pad", 9)).toBeNull();
    expect(captured("key", "KeyJ")).toBe("KeyJ");
    expect(captured("pad", 0)).toBe(0);
  });
});
