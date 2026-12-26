import type { Batch, BatchDesc, Character, Engine, SkinDesc } from "@vektor/engine";
import { expect, test, vi } from "vite-plus/test";
import { createPodium } from "./podium";

/** A canvas that takes every stroke and keeps nothing. */
const ink: unknown = new Proxy(
  {},
  {
    get: (_, key) => {
      if (key === "measureText") return () => ({ width: 1 });
      if (key === "getImageData") return () => ({ data: [0, 0, 0, 0] });
      return () => ink;
    },
    set: () => true,
  },
);
vi.stubGlobal(
  "OffscreenCanvas",
  class {
    constructor(
      readonly width: number,
      readonly height: number,
    ) {}
    getContext(): unknown {
      return ink;
    }
  },
);

function fake() {
  const batches: (Batch & { desc: BatchDesc })[] = [];
  const characters: Character[] = [];
  const written: Float32Array[] = [];
  const bones: number[] = [];
  let made = 0;
  const count = () => made++;
  const engine = {
    context: { quality: { tier: "medium" } },
    addMesh: count,
    addMaterial: count,
    addSkin: (skin: SkinDesc) => bones.push(skin.bones) - 1,
    createPicture: () => ({ update() {} }),
    createTransforms: () => ({
      write: (m: Float32Array) => void (written.includes(m) || written.push(m)),
    }),
    addBatch: (desc: BatchDesc) => {
      const batch = { visible: true, desc };
      batches.push(batch);
      return batch;
    },
    addCharacter: (skin: number, _: number, like?: Character) => {
      const character = {
        visible: true,
        matrices: like?.matrices ?? new Float32Array(bones[skin]! * 16),
      };
      characters.push(character);
      return character;
    },
  } as unknown as Engine;
  const shown = () => [...batches, ...characters].filter((x) => x.visible).length;
  const finite = () =>
    written.every((m) => m.every(Number.isFinite)) &&
    characters.every((c) => c.matrices.every(Number.isFinite));
  return { engine, batches, characters, shown, finite };
}

const places = {
  tower: { x: 100, y: 5, z: -40, yaw: 1 },
  line: { x: 0, y: 2, z: 0, yaw: 0 },
};
const winners = [
  { team: 0, seat: 0 },
  { team: 3, seat: 1 },
  { team: 4, seat: 0 },
];
/** The confetti's batches: those with hundreds of instances or a quarter of them. */
const confetti = (batches: ReturnType<typeof fake>["batches"]) =>
  batches.filter((b) => b.desc.instances.length > 1);

test("nothing is drawn before the ceremony", () => {
  const { engine, shown } = fake();
  const podium = createPodium(engine, places, false);
  podium.update(5);
  expect(shown()).toBe(0);
  podium.invite(winners);
  podium.update(-1);
  expect(shown()).toBe(0);
  podium.update(1);
  expect(shown()).toBeGreaterThan(30);
  podium.update(-0.5);
  expect(shown()).toBe(0);
});

test("confetti falls and is all gone at the end", () => {
  const { engine, batches } = fake();
  const podium = createPodium(engine, places, false);
  podium.invite(winners);
  const falling = () => confetti(batches).filter((b) => b.visible).length;
  podium.update(2);
  expect(falling()).toBe(0);
  podium.update(6);
  expect(falling()).toBe(4);
  podium.update(15);
  expect(falling()).toBe(0);
});

test("any time gives numbers", () => {
  const { engine, finite } = fake();
  const podium = createPodium(engine, places, true);
  podium.invite(winners);
  for (let t = -1; t <= 60; t += 0.21) {
    podium.update(t);
    podium.wave(true, t);
    expect(finite(), `t ${t}`).toBe(true);
  }
});

test("the next race with the same three makes nothing new", () => {
  const { engine, batches, characters } = fake();
  const podium = createPodium(engine, places, false);
  podium.invite(winners);
  podium.wave(true, 0);
  podium.wave(false, 0);
  const before = [batches.length, characters.length];
  podium.invite(winners);
  podium.update(3);
  podium.wave(true, 1);
  expect([batches.length, characters.length]).toEqual(before);
});

test("the winner stands on the highest step", () => {
  const { engine } = fake();
  const { stand } = createPodium(engine, places, false);
  expect(stand.yaw).toBe(places.tower.yaw);
  expect(stand.y).toBeGreaterThan(places.tower.y + 4);
});
