import { describe, expect, it } from "vite-plus/test";
import type { Hearing } from "../play/api";
import { BARS, createMix, masterLevel, mix } from "./mix";

const base: Hearing = {
  aircraft: "kite",
  dt: 1 / 60,
  turns: 40,
  power: 0.7,
  airspeed: 50,
  height: 300,
  attack: 0.05,
  flaps: 0,
  onWater: false,
  onGround: false,
  inside: false,
  distance: 15,
  closing: 0,
  rain: 0,
  town: 1,
  coast: 1,
  sleepless: true,
  touch: 0,
  scrape: 0,
  shake: 0,
  thud: false,
  paused: false,
};
const hear = (h: Partial<Hearing> = {}, flaps = 0) => mix({ ...base, ...h }, flaps, createMix());

describe("engine", () => {
  it("rises with turns and load", () => {
    expect(hear({ turns: 45 }).engineHz).toBeGreaterThan(hear({ turns: 20 }).engineHz);
    expect(hear({ power: 1 }).engine).toBeGreaterThan(hear({ power: 0 }).engine);
    expect(hear({ turns: 0, power: 0 }).engine).toBe(0);
  });
  it("is muffled inside and open outside", () => {
    expect(hear({ inside: true }).engineCut).toBeLessThan(hear().engineCut / 3);
  });
  it("shifts and fades when passing", () => {
    expect(hear({ closing: -50 }).engineHz).toBeGreaterThan(hear().engineHz);
    expect(hear({ closing: 50 }).engineHz).toBeLessThan(hear().engineHz);
    expect(hear({ distance: 400 }).engine).toBeLessThan(hear().engine / 4);
    expect(hear({ inside: true, closing: 50 }).engineHz).toBe(hear({ inside: true }).engineHz);
  });
  it("slaps only for the Wasp", () => {
    expect(hear().slap).toBe(0);
    expect(hear({ aircraft: "wasp", turns: 7 }).slap).toBeGreaterThan(0);
    expect(hear({ aircraft: "wasp", turns: 7 }).slapHz).toBeCloseTo(21);
  });
});

it("no city over a mountain, no gull in a forest, bells where there are no sirens", () => {
  const wild = hear({ height: 60, town: 0, coast: 0 });
  expect(wild.sirens + wild.bells + wild.gulls + wild.horns + wild.train).toBe(0);
  expect(wild.hum).toBeLessThan(0.2);
  const village = hear({ height: 60, sleepless: false });
  expect(village.bells).toBeGreaterThan(0.5);
  expect(village.sirens).toBe(0);
});

describe("airframe", () => {
  it("a touch-down chirps on wheels, splashes on water and thumps by how hard it is", () => {
    const land = { touch: 1, onGround: true, airspeed: 28 };
    expect(hear().chirp + hear().thump + hear().splash).toBe(0);
    expect(hear(land).chirp).toBeGreaterThan(0.3);
    expect(hear(land).splash).toBe(0);
    expect(hear({ ...land, touch: 3 }).thump).toBeGreaterThan(1.5 * hear(land).thump);
    const water = hear({ ...land, aircraft: "heron", onGround: false, onWater: true });
    expect(water.splash).toBeGreaterThan(0.3);
    expect(water.chirp).toBe(0);
    expect(hear({ ...land, aircraft: "wasp", airspeed: 0 }).chirp).toBe(0);
  });
  it("rattles in rough air, more inside than out", () => {
    expect(hear().rattle).toBe(0);
    expect(hear({ shake: 0.4, inside: true }).rattle).toBeGreaterThan(hear({ shake: 0.4 }).rattle);
    expect(hear({ shake: 0.4 }).wind).toBeGreaterThan(hear().wind);
  });
  it("wind grows with airspeed", () => {
    expect(hear({ airspeed: 70 }).wind).toBeGreaterThan(hear({ airspeed: 30 }).wind);
    expect(hear({ airspeed: 0 }).wind).toBe(0);
  });
  it("flaps hum only while they move", () => {
    expect(hear({ flaps: 0.5 }, 0.5).flaps).toBe(0);
    expect(hear({ flaps: 0.5 }, 0.49).flaps).toBeGreaterThan(0);
    expect(hear({ flaps: 0.5, dt: 0 }, 0.49).flaps).toBe(0);
  });
  it("wheels for the Kite on ground, water for the Heron", () => {
    expect(hear({ onGround: true, airspeed: 20 }).wheels).toBeGreaterThan(0);
    expect(hear({ airspeed: 20 }).wheels).toBe(0);
    expect(hear({ aircraft: "heron", onWater: true }).water).toBeGreaterThan(0);
    expect(hear({ aircraft: "heron" }).water).toBe(0);
  });
  it("warns of a stall in the air, not on the ground or in the Wasp", () => {
    expect(hear({ attack: 0.3 }).stall).toBeGreaterThan(0);
    expect(hear().stall).toBe(0);
    expect(hear({ attack: 0.3, onGround: true }).stall).toBe(0);
    expect(hear({ attack: 0.3, aircraft: "wasp" }).stall).toBe(0);
  });
  it("rain is louder under the canopy", () => {
    expect(hear({ rain: 1, inside: true }).rain).toBeGreaterThan(hear({ rain: 1 }).rain);
    expect(hear().rain).toBe(0);
  });
});

describe("city", () => {
  it("fades with height", () => {
    const low = hear({ height: 30 });
    const high = hear({ height: 1200 });
    for (const k of ["hum", "sirens", "gulls", "horns", "train"] as const)
      expect(low[k]).toBeGreaterThan(high[k]);
    expect(high.gulls).toBe(0);
  });
});

it("never passes on a number that is not finite", () => {
  const out = hear({ turns: NaN, airspeed: Infinity, height: NaN, closing: -1e9, dt: 0 });
  for (const v of Object.values(out)) expect(Number.isFinite(v)).toBe(true);
});

it("has a tune whose melody fits its bar", () => {
  for (const bar of BARS) expect(bar.melody.length).toBe(8);
});

it("a paused phone is silent; a desktop keeps its menu music", () => {
  expect(masterLevel(0.8, true, true)).toBe(0);
  expect(masterLevel(0.8, false, true)).toBe(0.8);
  expect(masterLevel(0.8, true, false)).toBe(0.8);
});
