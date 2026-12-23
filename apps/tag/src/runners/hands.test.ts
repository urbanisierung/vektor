import type { Engine } from "@vektor/engine";
import { Move, Runner, RUNNER_STRIDE, SEATS } from "@vektor/tag-wasm";
import { expect, test } from "vite-plus/test";
import { createHands, type View } from "./hands";
import { createRunners } from "./index";
import { Bone, BONES } from "./pose";

const camera: View = {
  position: new Float32Array([0, 1.65, 0]),
  target: new Float32Array([0, 1.65, -1]),
  roll: 0,
  fov: 1.2,
};

function runner(): Float32Array {
  const floats = new Float32Array(SEATS * RUNNER_STRIDE);
  floats[Runner.active] = 1;
  floats[Runner.lunge] = 1;
  return floats;
}

test("own hands stay in front of the near plane in every move", () => {
  for (const fov of [1, 1.6]) {
    for (const move of Object.values(Move)) {
      for (const lunge of [1, 0.025]) {
        const hands = createHands();
        const matrices = new Float32Array(SEATS * BONES * 16);
        const floats = runner();
        floats[Runner.move] = move;
        floats[Runner.lunge] = lunge;
        floats[Runner.vel + 2] = -7;
        for (let i = 0; i < 40; i++) {
          hands.update(matrices, floats, 0, { ...camera, fov }, (i / 40) % 1, 1 / 60, i / 60);
          for (const bone of [Bone.forearmL, Bone.forearmR, Bone.handL, Bone.handR]) {
            // The camera looks along -Z: this is the depth of the joint.
            expect(-matrices[bone * 16 + 14]!).toBeGreaterThan(0.15);
          }
        }
      }
    }
  }
});

test("a lunge punches the right hand forwards, open", () => {
  const hands = createHands();
  const matrices = new Float32Array(SEATS * BONES * 16);
  const floats = runner();
  const depth = (): number => -matrices[Bone.handR * 16 + 14]!;
  expect(hands.update(matrices, floats, 0, camera, 0, 1 / 60, 0)).toBe(false);
  const rest = depth();
  floats[Runner.lunge] = 0.025;
  expect(hands.update(matrices, floats, 0, camera, 0, 1 / 60, 0)).toBe(true);
  expect(depth()).toBeGreaterThan(rest + 0.15);
});

/** An engine that only remembers what was drawn. */
function fake() {
  const written: Float32Array[] = [];
  const batches: { transforms: number; instances: Uint32Array; visible: boolean }[] = [];
  let next = 0;
  const engine = {
    addMesh: () => next++,
    addMaterial: () => next++,
    createTransforms(capacity: number) {
      const at = written.push(new Float32Array(capacity * 16)) - 1;
      return { at, write: (m: Float32Array) => written[at]!.set(m) };
    },
    addBatch(desc: { transforms: { at: number }; instances: Uint32Array }) {
      const batch = { transforms: desc.transforms.at, instances: desc.instances, visible: true };
      batches.push(batch);
      return batch;
    },
  };
  /** Matrices that would be drawn. */
  const drawn = (): number => {
    let n = 0;
    for (const b of batches) {
      if (!b.visible) continue;
      for (const i of b.instances) if (written[b.transforms]![i * 16 + 15]) n++;
    }
    return n;
  };
  return { engine: engine as unknown as Engine, batches, drawn };
}

test("draws nothing for empty seats, only the arms for oneself, in under 60 batches", () => {
  const { engine, batches, drawn } = fake();
  const runners = createRunners(engine);
  expect(batches.length).toBeLessThan(60);
  const floats = runner();
  floats[Runner.active] = 0;
  runners.update(floats, 0, 0, camera, 1 / 60, 0, false);
  expect(drawn()).toBe(0);
  floats[Runner.active] = 1;
  runners.update(floats, 0, 0, camera, 1 / 60, 0, false);
  // Shell and dark of two upper arms, forearms and hands, and the four bands.
  expect(drawn()).toBe(16);
  runners.update(floats, 0, 0, camera, 1 / 60, 0, true);
  const whole = drawn();
  runners.update(floats, 1, 0, camera, 1 / 60, 0, true);
  expect(drawn()).toBeGreaterThan(whole + 10);
});
