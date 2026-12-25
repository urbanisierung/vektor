import type { Character, Engine } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { createMaterials } from "./actor";
import { figure, NAMES } from "./cast";
import { mouldFigure } from "./figures";
import { BONES } from "@vektor/people";
import { type Around, Villager } from "./villager";
import { STANCES } from "./work";

let skins = 0;
/** Takes everything and draws nothing. */
function nowhere(): Engine {
  let id = 0;
  const count = (): number => id++;
  return {
    addMaterial: count,
    addMesh: count,
    addSkin: () => (skins++, id++),
    removeSkin: () => void skins--,
    addBatch: () => ({ visible: true }),
    addCharacter: (_skin: unknown, _material: unknown, like?: Character) => ({
      visible: true,
      matrices: like?.matrices ?? new Float32Array(BONES * 16),
    }),
    createTransforms: () => ({ write() {} }),
  } as unknown as Engine;
}
const around = (): Around => ({
  dt: 1 / 60,
  time: 0,
  tam: new Float32Array([0, 1.6, -40]),
  light: new Float32Array([0, 1, -40]),
  lamp: true,
  busy: false,
  midnight: false,
});
const engine = nowhere();
const materials = createMaterials(engine);
const people = NAMES.map((name) => {
  const built = mouldFigure(figure(name), 0.12);
  const who = new Villager(engine, materials, name, built, () => 0);
  who.dress(0, built);
  who.put(0, 0, 0, 0);
  return who;
});

test("whoever is held stands still until a lamp comes, and is held again without it", () => {
  for (const who of people) {
    if (STANCES[who.name].held === undefined) continue;
    const a = around();
    const step = (n: number): Float32Array => {
      for (let i = 0; i < n; i++) who.update(a, true, 5);
      return who.rig.at.slice();
    };
    const before = step(3);
    expect(step(60), who.name).toEqual(before);
    a.tam[2] = a.light[2] = -2;
    expect(step(60), who.name).not.toEqual(before);
    expect(who.awake).toBe(1);
    a.tam[2] = a.light[2] = -40;
    const after = step(400);
    expect(who.awake).toBe(0);
    // In the moment in which the hour caught them, give or take the hang of the clothes.
    for (let i = 0; i < 6 * 3; i++) expect(after[i], who.name).toBeCloseTo(before[i]!, 1);
  }
});

test("everybody works, listens and talks without a jump, within half a millisecond", () => {
  let spent = 0;
  let frames = 0;
  for (const who of people) {
    const a = around();
    let last = new Float32Array(0);
    for (let i = 0; i < 600; i++) {
      if (i === 200) {
        a.tam[0] = 1.5;
        a.tam[2] = -1.5;
      }
      a.busy = i > 300 && i < 500;
      a.time = i / 60;
      const start = performance.now();
      who.update(a, false, 5);
      spent += performance.now() - start;
      frames++;
      const { at } = who.rig;
      if (last.length)
        for (let c = 0; c < at.length; c++) {
          const v = Math.abs(at[c]! - last[c]!);
          if (!(v < 0.12))
            throw new Error(`${who.name}: bone ${Math.floor(c / 3)} jumps ${v} m at ${i}`);
        }
      last = at.slice();
    }
  }
  console.log("ms a person and frame", spent / frames);
  expect(spent / frames).toBeLessThan(0.5);
});

test("bodies come and go, and what one does goes on in the next", () => {
  const built = mouldFigure(figure(NAMES[0]!), 0.12);
  const before = skins;
  const who = new Villager(engine, materials, NAMES[0]!, built, () => 0);
  who.put(0, 0, 0, 0);
  const a = around();
  who.update(a, false, 5);
  who.dress(1, built);
  who.dress(1, built);
  const one = skins - before;
  who.update(a, false, 5);
  who.dress(0, built);
  expect([skins - before, who.has(0), who.has(1)]).toEqual([2 * one, true, true]);
  who.update(a, false, 5);
  who.undress(0);
  who.undress(0);
  who.update(a, false, 5);
  expect([skins - before, who.has(0), who.has(1)]).toEqual([one, false, true]);
  who.undress(1);
  who.update(a, false, 5);
  expect(skins).toBe(before);
});
