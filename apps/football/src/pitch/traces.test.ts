import { ParticleKind, TurfMark } from "@vektor/engine";
import {
  About,
  Act,
  Body,
  Flag,
  LAYOUT,
  Match,
  Now,
  PLAYER_WORDS,
  PEOPLE,
} from "@vektor/football-wasm";
import { expect, test } from "vite-plus/test";
import { createTraces } from "./traces";

const DT = 1 / 60;
const F = Match.players;
const W = Now.players;

function rig() {
  const floats = new Float32Array(LAYOUT.floats);
  const words = new Uint32Array(LAYOUT.words);
  const seen = { floats, words, replay: false };
  const marks: number[][] = [];
  const sprays: number[][] = [];
  const traces = createTraces(
    { mark: (...m) => void marks.push(m) },
    { emit: (...e) => void sprays.push(e) },
    seen,
  );
  for (let i = 1; i < PEOPLE; i++) words[W + i * PLAYER_WORDS + About.flags] = Flag.gone;
  floats[Match.pos] = 20;
  floats[Match.pos + 1] = 0.11;
  /** Player 0 runs along +x for `frames`. */
  let ran = 0;
  const run = (speed: number, frames: number, wet = 0, snow = 0) => {
    for (let n = 0; n < frames; n++) {
      floats[F + Body.pos] = floats[F + Body.pos]! + speed * DT;
      floats[F + Body.vel] = speed;
      floats[F + Body.yaw] = -Math.PI / 2;
      // A step every 12 frames, left and right in turn.
      const left = Math.floor(ran++ / 12) % 2 === 0;
      words[W + About.flags] =
        (words[W + About.flags]! & Flag.gone) | (left ? Flag.leftDown : Flag.rightDown);
      if (ran % 12 === 1) {
        floats[F + (left ? Body.left : Body.right)] = floats[F + Body.pos]!;
        floats[F + (left ? Body.left : Body.right) + 1] = left ? -0.09 : 0.09;
      }
      traces.update(DT, wet, snow);
    }
  };
  return { floats, words, seen, marks, sprays, traces, run };
}

test("steps alternate sides", () => {
  const r = rig();
  r.run(4, 120);
  const sides = r.marks.filter((m) => m[0] === TurfMark.press).map((m) => Math.sign(m[2]!));
  expect(sides.length).toBeGreaterThan(3);
  sides.slice(1).forEach((s, i) => expect(s).toBe(-sides[i]!));
  expect(r.sprays).toHaveLength(0);
});

test("a foot that stands or a player who is gone leaves nothing", () => {
  const r = rig();
  r.run(0, 10);
  r.words[W + About.flags] = Flag.gone;
  r.run(5, 60);
  expect(r.marks).toHaveLength(0);
});

test("a ball put elsewhere draws no streak", () => {
  const r = rig();
  r.floats[Match.vel] = 3;
  r.traces.update(DT, 1, 0);
  r.floats[Match.pos] = -30;
  r.traces.update(DT, 1, 0);
  expect(r.marks).toHaveLength(0);
  r.floats[Match.pos] = -29.95;
  r.traces.update(DT, 1, 0);
  expect(r.marks.map((m) => m[0])).toEqual([TurfMark.press, TurfMark.sweep]);
});

test("a slide tears, and sprays only when wet", () => {
  for (const [wet, snow] of [
    [0, 0],
    [1, 0],
    [0, 1],
  ] as const) {
    const r = rig();
    r.words[W + About.act] = Act.slide;
    r.floats[F + Body.since] = 0.3;
    r.floats[F + Body.meetIn] = 99;
    r.run(5, 10, wet, snow);
    expect(r.marks.some((m) => m[0] === TurfMark.tear && m[5] === 0.2)).toBe(true);
    const kinds = new Set(r.sprays.map((s) => s[0]));
    expect([...kinds]).toEqual(snow ? [ParticleKind.smoke] : wet ? [ParticleKind.splash] : []);
  }
});

test("a replay leaves no marks but sprays, without a streak", () => {
  const r = rig();
  r.run(6, 30, 1);
  r.seen.replay = true;
  r.marks.length = 0;
  r.sprays.length = 0;
  r.run(6, 60, 1);
  expect(r.marks).toHaveLength(0);
  expect(r.sprays.length).toBeGreaterThan(0);
  r.seen.replay = false;
  r.words[W + About.act] = Act.fall;
  r.floats[F + Body.pos] = 0;
  r.traces.update(DT, 0, 0);
  expect(r.marks).toHaveLength(0);
});

function drain() {
  const r = rig();
  r.traces.before(5400);
  expect(r.marks).toHaveLength(0);
  for (let n = 0; n < 20; n++) {
    const had = r.marks.length;
    r.traces.update(DT, 0, 0);
    expect(r.marks.length - had).toBeLessThanOrEqual(150);
  }
  return r.marks;
}

test("before is deterministic, inside the pitch and drained at most 150 a frame", () => {
  const marks = drain();
  expect(marks).toHaveLength(1674);
  expect(drain()).toEqual(marks);
  for (const [, x0, z0, x1, z1] of marks) {
    expect(Math.max(Math.abs(x0!), Math.abs(x1!))).toBeLessThan(52);
    expect(Math.max(Math.abs(z0!), Math.abs(z1!))).toBeLessThan(33.5);
  }
});
