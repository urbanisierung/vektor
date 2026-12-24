import { bone, createRig, solve } from "@vektor/people";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { parseAnatomy, setAnatomy } from "./anatomy";
import { express, FACE_BONES } from "./express";
import { mouldHeadOf } from "./head";
import type { Level } from "./mould";
import { BEARDS, boneRest, HAIRS, type Person, personOf } from "./person";

setAnatomy(
  parseAnatomy(new Uint8Array(readFileSync(new URL("./anatomy.bin", import.meta.url))).buffer),
);

const BUDGET = [420, 2300, 15_000] as const;
/** Every style, the beards going round with them. */
const people: Person[] = HAIRS.map((style, i) => {
  const p = personOf(1000 + 77 * i, 1.7 + 0.02 * i);
  return { ...p, hair: { ...p.hair, style }, beard: BEARDS[i % BEARDS.length]! };
});

const HEAVY: Person = {
  ...personOf(3, 1.8),
  hair: { ...personOf(3, 1.8).hair, style: "tail" },
  beard: "full",
};

describe("heads", () => {
  it.each([0, 1, 2] as const)(
    "level %i keeps its budget, with sound points and weights",
    (level) => {
      // A full level 2 head takes long to check; the heaviest ones and a few more.
      const who =
        level === 2
          ? [HEAVY, ...people.filter((_, i) => [0, 3, 6, 10].includes(i))]
          : [HEAVY, ...people];
      for (const p of who) {
        const made = mouldHeadOf(p, level as Level);
        const name = `${p.hair.style}/${p.beard}`;
        expect(made.mesh.indices.length / 3, name).toBeLessThanOrEqual(BUDGET[level]);
        expect(made.mesh.vertices.every(Number.isFinite), name).toBe(true);
        for (let i = 0; i < made.weights.length; i += 4)
          expect(
            made.weights[i]! + made.weights[i + 1]! + made.weights[i + 2]! + made.weights[i + 3]!,
          ).toBe(255);
      }
    },
  );

  it("gives different seeds different faces", () => {
    const [a, b] = [personOf(1, 1.8), personOf(2, 1.8)];
    expect(a.shape).not.toEqual(b.shape);
  });
});

const moved = (mood: readonly number[]): number[] => {
  const rig = createRig(boneRest(0, 1).map((v) => v * 1.05));
  solve(rig);
  const before = rig.at.slice();
  express(rig, mood);
  express(rig, mood);
  return FACE_BONES.map((f) =>
    Math.hypot(...[0, 1, 2].map((c) => rig.at[f.bone * 3 + c]! - before[f.bone * 3 + c]!)),
  );
};

describe("express", () => {
  it("leaves a face at rest nearly where it was", () => {
    for (const d of moved([0, 0, 0, 0])) expect(d).toBeLessThan(0.001);
  });

  it("moves it with a mood", () => {
    expect(Math.max(...moved([0, 1, 0, 0]))).toBeGreaterThan(0.004);
  });

  it("opens the jaw, the same however often it is called", () => {
    const rig = createRig(boneRest(0, 1));
    solve(rig);
    express(rig, [1, 0, 0, 0]);
    const once = rig.world.slice(bone("jaw") * 4, bone("jaw") * 4 + 4);
    express(rig, [1, 0, 0, 0]);
    expect(once[0]).toBeLessThan(0);
    expect(rig.world.slice(bone("jaw") * 4, bone("jaw") * 4 + 4)).toEqual(once);
  });
});
