import { expect, test } from "vite-plus/test";
import { AVERAGE, bone, BONES, createRig, PARENT, restPose, solve, toMatrices } from "./skeleton";

test("parents come before their children, and all fit into a byte", () => {
  expect(BONES).toBeLessThan(256);
  PARENT.forEach((p, i) => expect(p).toBeLessThan(i));
});

test("the rest pose gives identity matrices", () => {
  const rig = createRig(restPose(AVERAGE));
  const out = new Float32Array(BONES * 16);
  solve(rig);
  toMatrices(rig, out);
  for (let i = 0; i < out.length; i++) expect(out[i]).toBeCloseTo((i % 16) % 5 === 0 ? 1 : 0, 5);
});

test("a bent elbow moves the hand and nothing above it", () => {
  const rest = restPose(AVERAGE);
  const rig = createRig(rest);
  const [arm, fore, hand] = [bone("armR") * 3, bone("foreR"), bone("handR") * 3];
  // A quarter turn about x lifts what hangs down to the front.
  rig.turn.set([Math.SQRT1_2, 0, 0, Math.SQRT1_2], fore * 4);
  solve(rig);
  expect(rig.at[arm + 1]).toBeCloseTo(rest[arm + 1]!, 5);
  expect(rig.at[hand + 1]).toBeCloseTo(rest[fore * 3 + 1]!, 3);
  expect(rig.at[hand + 2]).toBeLessThan(rest[hand + 2]! - 0.2);
});

test("people of all sizes stand on the ground", () => {
  for (const height of [1.15, 1.6, 1.95]) {
    const rest = restPose({ ...AVERAGE, height });
    expect(rest[bone("head") * 3 + 1]).toBeGreaterThan(height * 0.85);
    expect(rest[bone("footL") * 3 + 1]).toBeLessThan(height * 0.08);
  }
});
