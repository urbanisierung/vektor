import { Move, Runner, RUNNER_STRIDE, SEATS } from "@vektor/tag-wasm";
import { expect, test } from "vite-plus/test";
import { Size } from "./mesh-parts";
import { Bone, BONES, createPoses, type Poses } from "./pose";

const DT = 1 / 60;

function runner(values: Partial<Record<keyof typeof Runner, number>> = {}): Float32Array {
  const floats = new Float32Array(SEATS * RUNNER_STRIDE);
  floats[Runner.active] = 1;
  floats[Runner.height] = 1.8;
  floats[Runner.lunge] = 1;
  for (const [key, v] of Object.entries(values)) floats[Runner[key as keyof typeof Runner]] = v;
  return floats;
}

/** A point of a bone's frame, in the world. */
function point(poses: Poses, bone: number, x = 0, y = 0, z = 0): [number, number, number] {
  const m = poses.matrices;
  const o = bone * 16;
  const at = (k: number): number =>
    m[o + k]! * x + m[o + 4 + k]! * y + m[o + 8 + k]! * z + m[o + 12 + k]!;
  return [at(0), at(1), at(2)];
}

const gap = (a: readonly number[], b: readonly number[]): number =>
  Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

/** Runs `frames` frames at `speed` forwards (-Z) with a matching stride. */
function run(
  poses: Poses,
  floats: Float32Array,
  speed: number,
  frames: number,
  each?: (i: number) => void,
): void {
  for (let i = 0; i < frames; i++) {
    floats[Runner.pos + 2] = -speed * i * DT;
    floats[Runner.vel + 2] = -speed;
    floats[Runner.stride] = (speed * i * DT) / (0.7 + speed * 0.215);
    poses.update(floats, DT, i * DT);
    each?.(i);
  }
}

test("a planted foot stays where it struck while the body runs over it", () => {
  const poses = createPoses();
  const floats = runner();
  const planted: ([number, number, number] | undefined)[] = [undefined, undefined];
  let checked = 0;
  let worst = 0;
  run(poses, floats, 7, 240, (i) => {
    for (let f = 0; f < 2; f++) {
      const phase = (poses.phase[0]! - f * 0.5 + 1) % 1;
      const ball = point(poses, Bone.footL + f, 0, -Size.ankle, -Size.ball);
      if (i < 10 || phase >= 0.35) planted[f] = undefined;
      else if (planted[f]) {
        worst = Math.max(worst, gap(ball, planted[f]!));
        checked++;
      } else if (poses.strikes[0]! & (1 << f)) planted[f] = ball;
    }
  });
  expect(checked).toBeGreaterThan(30);
  expect(worst).toBeLessThan(0.01);
});

test("each foot strikes once per stride", () => {
  const poses = createPoses();
  const count = [0, 0];
  run(poses, runner(), 7, 600, (i) => {
    if (i < 30) return;
    for (let f = 0; f < 2; f++) if (poses.strikes[0]! & (1 << f)) count[f]!++;
  });
  const strides = (7 * 570 * DT) / (0.7 + 7 * 0.215);
  for (const n of count) expect(Math.abs(n - strides)).toBeLessThanOrEqual(1);
});

test("without a stride from the sim the distance drives the steps", () => {
  const poses = createPoses();
  const floats = runner();
  let strikes = 0;
  for (let i = 0; i < 300; i++) {
    floats[Runner.pos + 2] = -7 * i * DT;
    floats[Runner.vel + 2] = -7;
    poses.update(floats, DT, i * DT);
    strikes += (poses.strikes[0]! & 1) + (poses.strikes[0]! >> 1);
  }
  expect(strikes).toBeGreaterThan(25);
});

const MOVES: readonly Partial<Record<keyof typeof Runner, number>>[] = [
  {},
  { move: Move.ground, since: 0.05 },
  { move: Move.air, vel: 3 },
  { move: Move.slide },
  { move: Move.wallLeft, lean: 0.21 },
  { move: Move.wallRight, lean: -0.21 },
  { move: Move.mantle, since: 0.1 },
  { lunge: 0.02 },
];

test("bones keep their length in every move, with and without speed", () => {
  const poses = createPoses();
  const chains = [
    [Bone.thighL, Bone.shinL, Bone.footL, Size.thigh, Size.shin],
    [Bone.thighR, Bone.shinR, Bone.footR, Size.thigh, Size.shin],
    [Bone.upperArmL, Bone.forearmL, Bone.handL, Size.upperArm, Size.forearm],
    [Bone.upperArmR, Bone.forearmR, Bone.handR, Size.upperArm, Size.forearm],
  ] as const;
  let i = 0;
  for (const speed of [0, 7]) {
    for (const move of MOVES) {
      const floats = runner({ ...move, yaw: 0.8, pitch: 0.3 });
      floats[Runner.vel] = speed;
      for (let n = 0; n < 12; n++) {
        poses.update(floats, DT, i++ * DT);
        expect(poses.matrices.every(Number.isFinite)).toBe(true);
        for (const [a, b, c, first, second] of chains) {
          // The child's joint sits at the end of the bone, along its -Y.
          expect(gap(point(poses, a, 0, -first, 0), point(poses, b))).toBeLessThan(1e-4);
          expect(gap(point(poses, b, 0, -second, 0), point(poses, c))).toBeLessThan(1e-4);
        }
      }
    }
  }
});

function leftHand(move: number): number {
  const poses = createPoses();
  poses.update(runner({ move }), DT, 0);
  return point(poses, Bone.handL)[0];
}

test("on a wall to the left the left arm goes out to it", () => {
  expect(leftHand(Move.wallLeft)).toBeLessThan(leftHand(Move.ground) - 0.05);
});

test("empty seats are all zero, also after a runner leaves", () => {
  const poses = createPoses();
  const floats = runner();
  poses.update(floats, DT, 0);
  expect(poses.matrices.subarray(BONES * 16).every((v) => v === 0)).toBe(true);
  floats[Runner.active] = 0;
  poses.update(floats, DT, DT);
  expect(poses.matrices.every((v) => v === 0)).toBe(true);
});
