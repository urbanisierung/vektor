import { expect, test } from "vite-plus/test";
import { apply, Foot, FOOT, HAND, P, standing } from "./pose";
import { AVERAGE, bone, createRig, restPose } from "./skeleton";

const make = () => createRig(restPose(AVERAGE));
const at = (rig: ReturnType<typeof make>, name: string): number[] => [
  ...rig.at.subarray(bone(name) * 3, bone(name) * 3 + 3),
];

test("hands and feet come to where the pose wants them, whichever way it faces", () => {
  const rig = make();
  const pose = standing(rig);
  pose.set([0.25, 1.2, -0.35], P.hand + HAND);
  pose.set([-0.1, 0.3, -0.25], P.foot);
  for (const yaw of [0, 1, -2.5]) {
    apply(rig, pose, [100, 20, -300], yaw);
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    const world = (x: number, y: number, z: number) => [
      100 + c * x + s * z,
      20 + y,
      -300 - s * x + c * z,
    ];
    world(0.25, 1.2, -0.35).forEach((x, i) => expect(at(rig, "handR")[i]).toBeCloseTo(x, 3));
    world(-0.1, 0.3, -0.25).forEach((x, i) => expect(at(rig, "footL")[i]).toBeCloseTo(x, 3));
  }
});

test("knees bend forward and elbows out", () => {
  const rig = make();
  const pose = standing(rig);
  pose[P.hips + 1]! -= 0.25;
  pose.set([0.2, 1.05, -0.2], P.hand + HAND);
  apply(rig, pose, [0, 0, 0], 0);
  expect(at(rig, "shinR")[2]).toBeLessThan(at(rig, "footR")[2]! - 0.1);
  expect(at(rig, "foreR")[0]).toBeGreaterThan(0.28);
});

test("out of reach, a leg stretches out and keeps its length", () => {
  const rig = make();
  const pose = standing(rig);
  pose[P.foot + Foot.at + 1] = -3;
  apply(rig, pose, [0, 0, 0], 0);
  const [a, b, c] = ["thighL", "shinL", "footL"].map((n) => at(rig, n));
  const d = (p: number[], q: number[]) => Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!);
  expect(d(a!, c!)).toBeGreaterThan((d(a!, b!) + d(b!, c!)) * 0.99);
  expect(FOOT).toBe(8);
});
