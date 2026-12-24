import { About, Body, Match, Now, PLAYER_FLOATS, PLAYER_WORDS } from "@vektor/football-wasm";
import { expect, test } from "vite-plus/test";
import { person } from "./shot";
import { createTape } from "./tape";

const F = Match.players + 2 * PLAYER_FLOATS;
const W = Now.players + 2 * PLAYER_WORDS;
const about = Now.players + About.act;

const make = () => {
  const tape = createTape(F, W);
  const floats = new Float32Array(F);
  const words = new Uint32Array(W);
  floats[Match.rot + 3] = 1;
  const out = new Float32Array(F);
  const said = new Uint32Array(W);
  return { tape, floats, words, out, said };
};

test("the ring keeps 12 s over uneven frames and is exact at what it kept", () => {
  const { tape, floats, words, out, said } = make();
  expect(tape.length).toBe(0);
  const kept: [number, number][] = [];
  let now = 0;
  for (let i = 0; i < 3000; i++) {
    const dt = [1 / 60, 1 / 30, 1 / 50, 0.04][i % 4]!;
    now += dt;
    floats[Match.clock] = i;
    words[0] = i;
    tape.record(dt, floats, words);
    kept.push([now, i]);
  }
  expect(tape.length).toBeCloseTo(12, 5);
  for (const [t, i] of kept.slice(-300)) {
    tape.read(now - t, out, said);
    expect(out[Match.clock]).toBe(i);
    expect(said[0]).toBe(i);
  }
  tape.read(100, out, said);
  expect(out[Match.clock]).toBeGreaterThan(2500);
  tape.clear();
  expect(tape.length).toBe(0);
});

test("no more than 60 pictures a second are kept", () => {
  const { tape, floats, words, out, said } = make();
  for (let i = 0; i < 144 * 20; i++) {
    floats[Match.clock] = i;
    tape.record(1 / 144, floats, words);
  }
  expect(tape.length).toBeCloseTo(12, 1);
  const seen = new Set<number>();
  for (let k = 0; k < 60; k++) {
    tape.read(k / 60, out, said);
    seen.add(Math.round(out[Match.clock]!));
  }
  expect(seen.size).toBeGreaterThan(55);
});

test("between two pictures: turns the short way, jumps and new acts are not blended", () => {
  const { tape, floats, words, out, said } = make();
  const a = person(0);
  const b = person(1);
  floats[a + Body.yaw] = 3.1;
  floats[a + Body.since] = 1;
  floats[a + Body.meetIn] = 99;
  floats[b + Body.since] = 1;
  floats[b + Body.meetIn] = 0.5;
  words[about] = 2;
  tape.record(0.1, floats, words);
  floats.set([0, 0, 0, -1], Match.rot);
  floats[Match.pos] = 10;
  floats[a + Body.pos] = 1;
  floats[a + Body.yaw] = -3.1;
  floats[a + Body.since] = 1.1;
  floats[a + Body.meetIn] = 0.4;
  floats[b + Body.since] = 0;
  floats[b + Body.meetIn] = 0.3;
  words[about] = 3;
  words[about + PLAYER_WORDS] = 2;
  tape.record(0.1, floats, words);

  tape.read(0.075, out, said);
  expect(out[Match.pos]).toBe(0);
  expect(out[a + Body.pos]).toBeCloseTo(0.25);
  expect(out[a + Body.yaw]).toBeCloseTo(3.1 + (2 * Math.PI - 6.2) * 0.25);
  expect(Math.abs(out[Match.rot + 3]!)).toBeCloseTo(1);
  expect(out[a + Body.since]).toBeCloseTo(1); // another act: from the nearer
  expect(out[a + Body.meetIn]).toBe(99);
  expect(out[b + Body.since]).toBeCloseTo(1);
  expect(said[about]).toBe(2);
  tape.read(0.025, out, said);
  expect(out[Match.pos]).toBe(10);
  expect(out[a + Body.meetIn]).toBeCloseTo(0.4);
  expect(said[about]).toBe(3);
});

test("a running act counts on evenly", () => {
  const { tape, floats, words, out, said } = make();
  floats[person(0) + Body.since] = 1;
  floats[person(0) + Body.meetIn] = 0.5;
  tape.record(0.1, floats, words);
  floats[person(0) + Body.since] = 1.1;
  floats[person(0) + Body.meetIn] = 0.4;
  tape.record(0.1, floats, words);
  tape.read(0.05, out, said);
  expect(out[person(0) + Body.since]).toBeCloseTo(1.05);
  expect(out[person(0) + Body.meetIn]).toBeCloseTo(0.45);
});
