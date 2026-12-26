import type { OutdoorEffects, Lens } from "@vektor/engine";
import { Car, CAR_STRIDE, CueKind, LAYOUT, Surface, Word } from "@vektor/formula-wasm";
import { Cue, type Sim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { createHeat } from "./heat";
import { burn, createThrower, LOOKS } from "./thrown";

/** Cars going north at `speed`, all wheels on `surface`. */
function cars(speed: number, surface: number, count = 1) {
  const floats = new Float32Array(LAYOUT.floats);
  const words = new Uint32Array(LAYOUT.words);
  words[Word.count] = count;
  for (let car = 0; car < count; car++) {
    const o = car * CAR_STRIDE;
    floats[o] = car * 10;
    floats[o + Car.rot + 3] = 1;
    floats[o + Car.vel + 2] = -speed;
    floats[o + Car.speed] = speed;
    for (let w = 0; w < 4; w++) {
      floats[o + Car.spin + w] = speed / 0.355;
      words[Word.cars + car]! |= (8 | surface) << (16 + w * 4);
    }
  }
  return { floats, words, cues: new Float32Array(90) } as unknown as Sim;
}
function thrown(sim: Sim, cues = 0) {
  const names = Object.keys(LOOKS);
  const plumes: Record<string, number> = {};
  const marks: number[] = [];
  let sparks = 0;
  const effects: OutdoorEffects = {
    emit: () => void sparks++,
    skid: (_w, _x, _y, _z, strength) => void marks.push(strength),
    plumes() {},
    undrawn() {},
    plume(look, _x, _y, _z, _vx, _vy, _vz, amount) {
      if (amount > 0) plumes[names[look]!] = (plumes[names[look]!] ?? 0) + amount;
    },
  };
  createThrower(effects, sim, 1).update(1 / 60, cues, [0, 0, 0]);
  return { plumes, marks, sparks };
}

test("a rolling tyre leaves nothing, a locked one smoke and a mark, a wet one neither", () => {
  const out = { smoke: 0, mark: 0 };
  burn(0.8, 60 / 0.355, 60, 0, out);
  expect(out).toEqual({ smoke: 0, mark: 0 });
  burn(3, 0, 40, 0, out);
  expect(out.smoke).toBeGreaterThan(0.8);
  expect(out.mark).toBe(1);
  burn(3, 0, 40, 0.6, out);
  expect(out).toEqual({ smoke: 0, mark: 0 });
});

test("clean driving on a dry road throws nothing but threads off the wing", () => {
  expect(Object.keys(thrown(cars(30, Surface.asphalt)).plumes)).toEqual([]);
  expect(Object.keys(thrown(cars(80, Surface.asphalt)).plumes)).toEqual(["thread"]);
});

test("gravel gives sand and stones, water spray, the floor sparks", () => {
  const { plumes, marks } = thrown(cars(40, Surface.gravel));
  expect(plumes["sand"]).toBeGreaterThan(0.5);
  expect(plumes["stone"]).toBeGreaterThan(1);
  expect(marks[0]).toBeGreaterThan(0.1);
  const wet = cars(70, Surface.asphalt);
  wet.floats[Car.water] = 0.8;
  expect(thrown(wet).plumes["spray"]).toBeGreaterThan(0.8);
  const low = cars(80, Surface.asphalt);
  low.floats[Car.floor] = 0.3;
  expect(thrown(low).sparks).toBe(2);
});

test("the air shimmers over the eight nearest cars, not at full speed", () => {
  const lens = { heat: new Float32Array(32), heats: 0 } as unknown as Lens;
  createHeat(lens, cars(0, 0, 12)).update([50, 0, 0]);
  expect(lens.heats).toBe(8);
  expect(lens.heat[0]).toBeCloseTo(50);
  createHeat(lens, cars(80, 0, 12)).update([50, 0, 0]);
  expect(lens.heats).toBe(0);
});

test("a blow throws pieces and sparks off the place where it was, a light touch does not", () => {
  const sim = cars(0, Surface.asphalt);
  sim.cues.set([CueKind.hit, 0, 0, 0, -2], 0);
  sim.cues[Cue.strength] = 1.2;
  expect(thrown(sim, 1).sparks).toBe(0);
  sim.cues[Cue.strength] = 8;
  const { plumes, sparks } = thrown(sim, 1);
  expect(plumes["carbon"]).toBeGreaterThan(20);
  expect(sparks).toBe(1);
  sim.cues[Cue.kind] = CueKind.break;
  sim.cues[Cue.strength] = 0;
  expect(thrown(sim, 1).plumes["carbon"]).toBeGreaterThan(50);
});
