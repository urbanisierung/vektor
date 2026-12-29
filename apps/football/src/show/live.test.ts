import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import {
  LAYOUT,
  Match,
  NONE,
  Now,
  openBoard,
  options,
  Phase,
  type Skills,
  SKILLS,
  SQUAD,
} from "@vektor/football-wasm";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import type { Places, View } from "../part";
import { createLive, type Live } from "./live";
import { project } from "./shot";

const places: Places = {
  gantry: [0, 24, 82],
  tunnel: [0, 0, -43],
  benches: [
    [-10, 0, -37],
    [10, 0, -37],
  ],
  free: { x: 61, z: 42, roof: 26 },
  top: 40,
  radius: 120,
};
const view = (kind: View["kind"], more: Partial<View> = {}): View => ({
  kind,
  zoom: 0.5,
  height: 0.5,
  replays: "all",
  calm: false,
  yaw: 0,
  skippable: false,
  photo: false,
  ...more,
});
const scene = (x: number, z: number) => {
  const floats = new Float32Array(LAYOUT.floats);
  const words = new Uint32Array(LAYOUT.words);
  floats.set([x, 0.11, z], Match.pos);
  words[Now.phase] = Phase.play;
  words[Now.owner] = words[Now.last] = words[Now.leads] = NONE;
  return { floats, words };
};
const out = new Float32Array(3);
const inFree = (live: Live) => {
  const { eye } = live.shot;
  expect(eye[1]).toBeGreaterThan(0.5);
  expect(eye[1]).toBeLessThan(places.free.roof);
  expect(Math.abs(eye[0]!)).toBeLessThanOrEqual(places.free.x);
  expect(Math.abs(eye[2]!)).toBeLessThanOrEqual(places.free.z);
};

test("television looks across, the end camera along, a cut is at once", () => {
  const live = createLive();
  const a = scene(10, 5);
  live.update(1 / 60, a.floats, a.words, view("tele"), places, 16 / 9, 1080, true);
  expect(live.yaw).toBe(0);
  expect(live.shot.eye[2]).toBeCloseTo(82);
  project(live.shot, 16 / 9, 10, 0.11, 5, out);
  expect(Math.abs(out[0]!)).toBeLessThan(0.5);
  live.update(1 / 60, a.floats, a.words, view("end"), places, 16 / 9, 1080, false);
  expect(live.yaw).toBeCloseTo(-Math.PI / 2); // home defends -x, looks to +x
  inFree(live);
  a.words[Now.half] = 1;
  live.update(1 / 60, a.floats, a.words, view("end"), places, 16 / 9, 1080, true);
  expect(live.yaw).toBeCloseTo(Math.PI / 2);
  const b = scene(-45, -20);
  live.update(1 / 60, b.floats, b.words, view("tele"), places, 16 / 9, 1080, true);
  expect(live.shot.at[0]).toBeLessThan(-35);
});

test("the lowest camera height stays over the heads of the stand", () => {
  const live = createLive();
  const { floats, words } = scene(0, 0);
  const [, high, back] = places.gantry;
  for (const height of [0, 0.25, 0.5, 1]) {
    live.update(1 / 60, floats, words, view("tele", { height }), places, 16 / 9, 1080, true);
    const { eye } = live.shot;
    expect(eye[1]! / eye[2]!).toBeGreaterThanOrEqual(high / back - 1e-4);
  }
});

test("a ball put elsewhere is reached by gliding", () => {
  const live = createLive();
  const still = view("tele", { calm: true });
  const a = scene(-30, 0);
  const b = scene(30, 0);
  live.update(1 / 60, a.floats, a.words, still, places, 16 / 9, 1080, true);
  let last = live.shot.at[0]!;
  let step = 0;
  for (let i = 0; i < 60; i++) {
    live.update(1 / 60, b.floats, b.words, still, places, 16 / 9, 1080, false);
    step = Math.max(step, Math.abs(live.shot.at[0]! - last));
    last = live.shot.at[0]!;
  }
  expect(step).toBeLessThan(4);
  expect(last).toBeGreaterThan(25);
});

const share = (n: number, r: Rig) => ((100 * n) / r.ticks).toFixed(3);

// Ten whole matches of the computer against itself.
const long = !process.env.CI || !!process.env.FOOTBALL;

interface Rig {
  name: string;
  live: Live;
  view: View;
  aspect: number;
  screen: number;
  hz: number;
  ticks: number;
  seen: number;
  big: number;
  /** Largest acceleration of the aim, m/s², away from cuts and glides. */
  jerk: number;
  at: Float64Array;
  calm: number;
  /** Fastest turn of the stick's yaw, rad/s, away from cuts and glides. */
  spin: number;
  yaw: number;
  /** How many frames the aim was pushed harder than 40 m/s². */
  hard: number;
  frames: number;
}
const rig = (name: string, kind: View["kind"], aspect: number, screen: number, hz = 60): Rig => ({
  name,
  live: createLive(),
  view: view(kind),
  aspect,
  screen,
  hz,
  ticks: 0,
  seen: 0,
  big: 0,
  jerk: 0,
  at: new Float64Array(6),
  calm: 0,
  spin: 0,
  yaw: 0,
  hard: 0,
  frames: 0,
});

function frame(r: Rig, floats: Float32Array, words: Uint32Array, cut: boolean, jumped: boolean) {
  const dt = 1 / r.hz;
  r.live.update(dt, floats, words, r.view, places, r.aspect, r.screen, cut);
  const { shot } = r.live;
  // glides (0.6 s) and cuts are meant to be fast
  r.calm = cut || jumped ? 0 : r.calm + dt;
  // the first owner of a match takes `behind` there from the television: a cut
  if (r.view.kind === "behind" && r.yaw === 0 && r.live.yaw !== 0) r.calm = 0;
  const turn = r.live.yaw - r.yaw;
  r.yaw = r.live.yaw;
  if (r.calm > 0.7)
    r.spin = Math.max(r.spin, Math.abs(turn - 2 * Math.PI * Math.round(turn / 2 / Math.PI)) / dt);
  let most = 0;
  for (let k = 0; k < 3; k++) {
    const speed = (shot.at[k]! - r.at[k]!) / dt;
    if (r.calm > 0.7) most = Math.max(most, Math.abs(speed - r.at[k + 3]!) / dt);
    r.at[k + 3] = speed;
    r.at[k] = shot.at[k]!;
  }
  r.jerk = Math.max(r.jerk, most);
  r.frames++;
  if (most > 40) r.hard++;
  if (r.view.kind === "tele" || r.view.kind === "wide") expect(r.live.yaw).toBe(0);
  if (words[Now.phase] !== Phase.play) return;
  const x = floats[Match.pos]!;
  const y = floats[Match.pos + 1]!;
  const z = floats[Match.pos + 2]!;
  project(shot, r.aspect, x, y, z, out);
  const limit = r.view.kind === "tele" ? 0.8 : 1;
  r.ticks++;
  if (out[2]! > 0 && Math.abs(out[0]!) <= limit && Math.abs(out[1]!) <= limit) r.seen++;
  project(shot, r.aspect, x, 0, z, out);
  const foot = out[1]!;
  project(shot, r.aspect, x, 1.8, z, out);
  if (((out[1]! - foot) / 2) * r.screen >= 45) r.big++;
}

test.runIf(long)(
  "ten matches: the ball stays in the picture, without jerks",
  { timeout: 600_000 },
  async () => {
    const wasm = createRequire(import.meta.url).resolve("@vektor/football-wasm/sim.wasm");
    const sim = await loadSim(await readFile(wasm), LAYOUT);
    const board = openBoard(sim);
    const one = Object.fromEntries(SKILLS.map((s) => [s, 0.7])) as Skills;
    const squad = Array.from({ length: SQUAD }, () => ({ ...one, height: 1.8, left: 0 }));
    const plan = { formation: 1, pressing: 0.5, width: 0.5, direct: 0.5, line: 0.5 };
    board.teams({ plan, squad }, { plan, squad });
    const rigs = [
      rig("tele desktop", "tele", 16 / 9, 1080),
      rig("tele phone", "tele", 874 / 402, 402),
      rig("wide", "wide", 16 / 9, 1080),
      rig("end", "end", 16 / 9, 1080),
      rig("behind", "behind", 16 / 9, 1080),
      rig("behind phone", "behind", 874 / 402, 402),
      rig("tele desktop 30", "tele", 16 / 9, 1080, 30),
      rig("tele phone 30", "tele", 874 / 402, 402, 30),
      rig("tele desktop 144", "tele", 16 / 9, 1080, 144),
      rig("tele phone 144", "tele", 874 / 402, 402, 144),
    ];
    const floats = new Float32Array(LAYOUT.floats);
    const before = new Float32Array(LAYOUT.floats);
    const between = new Float32Array(LAYOUT.floats);
    for (let seed = 1; seed <= 10; seed++) {
      sim.solo(0, 1, options(2, 1, "none"), seed);
      let due = 0;
      let ticks = 0;
      let jumped30 = false;
      let half = 0;
      for (; ticks < 60 * 60 * 12; ticks++) {
        sim.step();
        sim.view(1);
        before.set(ticks ? floats : sim.floats);
        floats.set(sim.floats);
        const jumped =
          Math.hypot(floats[0]! - before[0]!, floats[1]! - before[1]!, floats[2]! - before[2]!) > 4;
        // the ends swap at half time: a cut of the end camera
        const swapped = ticks > 0 && sim.words[Now.half] !== half;
        half = sim.words[Now.half]!;
        jumped30 ||= jumped;
        const first = ticks === 0;
        for (const r of rigs.slice(0, 6)) frame(r, floats, sim.words, first, jumped || swapped);
        if (ticks % 2 === 0) {
          for (const r of rigs.slice(6, 8)) frame(r, floats, sim.words, first, jumped30);
          jumped30 = false;
        }
        for (; due <= ticks * 144; due += 60) {
          const t = ticks ? due / 144 - (ticks - 1) : 1;
          for (let i = 0; i < floats.length; i++)
            between[i] = jumped ? floats[i]! : before[i]! + (floats[i]! - before[i]!) * t;
          for (const r of rigs.slice(8)) frame(r, between, sim.words, first, jumped);
        }
        if (ticks % 30 === 0) {
          inFree(rigs[3]!.live);
          if (rigs[4]!.live.yaw !== 0) inFree(rigs[4]!.live);
        }
        if (sim.words[Now.phase] === Phase.fullTime) break;
      }
      expect(sim.words[Now.phase]).toBe(Phase.fullTime);
    }
    for (const r of rigs)
      console.log(
        `${r.name}: ${r.ticks} frames of play, seen ${share(r.seen, r)}%, 45px ${share(r.big, r)}%, aim acceleration ${r.jerk.toFixed(1)}, over 40 in ${((100 * r.hard) / r.frames).toFixed(3)}%, yaw rate ${r.spin.toFixed(2)}`,
      );
    for (const r of rigs) {
      const tele = r.view.kind === "tele" || r.view.kind === "wide";
      expect(r.seen / r.ticks, r.name).toBeGreaterThanOrEqual(tele ? 0.995 : 0.9);
      if (tele || r.name === "end") expect(r.jerk, r.name).toBeLessThan(150);
      if (r.name.startsWith("behind")) {
        expect(r.jerk, r.name).toBeLessThan(250);
        expect(r.spin, r.name).toBeLessThan(2);
      }
      if (r.name.startsWith("tele phone"))
        expect(r.big / r.ticks, r.name).toBeGreaterThanOrEqual(0.99);
    }
  },
);
