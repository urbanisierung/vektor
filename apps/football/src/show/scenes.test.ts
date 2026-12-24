import { readFile } from "node:fs/promises";
import {
  About,
  Body,
  Flag,
  LAYOUT,
  Match,
  Now,
  openBoard,
  options,
  PLAYER_FLOATS,
  PLAYER_WORDS,
} from "@vektor/football-wasm";
import { loadSim } from "@vektor/shell";
import { describe, expect, test } from "vite-plus/test";
import { clubOf } from "../clubs/list";
import { sheetOf } from "../clubs/squads";
import { type Places, StageAct } from "../part";
import { createScene, type SceneName } from "./scenes";
import { createShot, person } from "./shot";

const NAMES: SceneName[] = [
  "arrival",
  "walkout",
  "lineup",
  "toss",
  "halftime",
  "fulltime",
  "cup",
  "menu",
];
const PLACES: Places = {
  gantry: [0, 24, 82],
  tunnel: [0, 0, -43],
  benches: [
    [-14, 0, -39.5],
    [14, 0, -39.5],
  ],
  free: { x: 61, z: 42, roof: 26 },
  top: 30,
  radius: 110,
};
const SMALL: Places = { ...PLACES, free: { x: 58, z: 39.5, roof: 18 } };

/** A kick-off, or people strewn about, at least 0.7 m apart, some of them running. */
function match(count: number, seed: number): [Float32Array, Uint32Array] {
  const floats = new Float32Array(Match.players + count * PLAYER_FLOATS);
  const words = new Uint32Array(Now.players + count * PLAYER_WORDS);
  let s = seed;
  const next = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const taken: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    let x = 0;
    let z = 0;
    do {
      x = (next() - 0.5) * (seed % 2 ? 100 : 30);
      z = (next() - 0.5) * (seed % 2 ? 62 : 20);
    } while (taken.some(([a, b]) => Math.hypot(a - x, b - z) < 0.7));
    taken.push([x, z]);
    const f = person(i);
    floats.set([x, 0, z, next() * 4 - 2, 0, next() * 4 - 2], f);
    floats[f + Body.yaw] = next() * 6 - 3;
    floats[f + Body.meetIn] = 99;
  }
  return [floats, words];
}

const real = async (): Promise<[Float32Array, Uint32Array]> => {
  const wasm = new URL("../../../../packages/football-wasm/dist/sim.wasm", import.meta.url);
  const sim = await loadSim(await readFile(wasm), LAYOUT);
  openBoard(sim).teams(sheetOf(clubOf("lanterns")), sheetOf(clubOf("tramuntana")));
  sim.solo(0, 1, options(1, 1, "none"), 3);
  for (let i = 0; i < 3000; i++) sim.step();
  sim.view(1);
  return [sim.floats.slice(), sim.words.slice()];
};

/** Plays a scene at 30 pictures a second and hands each to `see`. */
function run(
  name: SceneName,
  places: Places,
  live: [Float32Array, Uint32Array],
  see: (
    t: number,
    cut: boolean,
    f: Float32Array,
    w: Uint32Array,
    shot: ReturnType<typeof createShot>,
  ) => void,
  winner: 0 | 1 | -1 = 0,
): void {
  const count = (live[0].length - Match.players) / PLAYER_FLOATS;
  const scene = createScene(name, { places, winner, captains: [6, 17], count, calm: false });
  const shot = createShot();
  const seconds = Math.min(scene.seconds, 100);
  const dt = 1 / 30;
  for (let k = 0; k * dt <= seconds; k++) {
    const floats = live[0].slice();
    const words = live[1].slice();
    const cut = scene.play(k * dt, dt, floats, words, live[0], shot);
    see(k * dt, cut, floats, words, shot);
  }
}

const shown = (w: Uint32Array, i: number) =>
  !(w[Now.players + i * PLAYER_WORDS + About.flags]! & Flag.gone);

describe.each([22, 25])("with %i people", (count) => {
  const lives: [string, [Float32Array, Uint32Array]][] = [
    ["spread", match(count, 7)],
    ["crowded", match(count, 8)],
  ];
  for (const name of NAMES)
    for (const [kind, live] of lives) {
      test(`${name}, ${kind}: nobody too close, no jumps, true speeds, finite, eyes in the air`, () => {
        for (const places of [PLACES, SMALL]) {
          let before: Float32Array | null = null;
          let worst = 9;
          let jump = 0;
          let off = 0;
          run(name, places, live, (t, cut, f, w, shot) => {
            expect(f.every(Number.isFinite)).toBe(true);
            const all = [...shot.eye, ...shot.at, shot.fov, shot.focus, shot.blur, shot.roll];
            expect(all.every(Number.isFinite)).toBe(true);
            const [x, y, z] = shot.eye as unknown as number[];
            const free = places.free;
            const inside =
              Math.abs(x!) <= free.x && Math.abs(z!) <= free.z && y! > 0.25 && y! < free.roof;
            const high = y! >= places.top + 15 && (name === "arrival" || name === "menu");
            expect(inside || high, `eye ${x} ${y} ${z} at ${t}`).toBe(true);
            for (let i = 0; i < count; i++) {
              const p = person(i);
              if (!shown(w, i)) continue;
              const px = f[p]!;
              const pz = f[p + 2]!;
              expect(Math.abs(px) > 52.5 && Math.abs(pz) < 3.7).toBe(false);
              expect(Math.hypot(x! - px, y! - f[p + 1]! - 1, z! - pz)).toBeGreaterThan(1.2);
              for (let j = i + 1; j < count; j++) {
                if (!shown(w, j)) continue;
                const q = person(j);
                worst = Math.min(worst, Math.hypot(f[q]! - px, f[q + 2]! - pz));
              }
              if (before && !cut) {
                jump = Math.max(jump, Math.hypot(px - before[p]!, pz - before[p + 2]!));
                // The mean of the two speeds against the way made.
                for (const c of [0, 2]) {
                  const made = (f[p + c]! - before[p + c]!) * 30;
                  off = Math.max(off, Math.abs(made - (f[p + 3 + c]! + before[p + 3 + c]!) / 2));
                }
              }
            }
            before = f.slice();
          });
          expect(worst).toBeGreaterThanOrEqual(0.6);
          expect(jump).toBeLessThan(0.3);
          expect(off).toBeLessThan(0.6);
        }
      });
    }

  for (const name of ["halftime", "fulltime"] as const)
    test(`${name} begins where the match stands`, () => {
      const [, live] = lives[0]!;
      run(name, PLACES, live, (t, _, f) => {
        if (t > 0) return;
        for (let i = 0; i < count; i++)
          for (const c of [0, 2, 3, 5, Body.yaw])
            expect(f[person(i) + c]).toBeCloseTo(live[0][person(i) + c]!, 4);
      });
    });
});

/** How far the players are from the tunnel, on the mean. */
const far = (f: Float32Array) => {
  let sum = 0;
  for (let i = 0; i < 22; i++) sum += Math.hypot(f[person(i)]!, f[person(i) + 2]! + 43);
  return sum / 22;
};

test("at the end of a real match hands are shaken and people get nearer the tunnel", async () => {
  const live = await real();
  let shakes = 0;
  let first = 0;
  let last = 0;
  run("fulltime", PLACES, live, (t, _, f, w) => {
    for (let i = 0; i < 22; i++) if (w[Now.players + i * PLAYER_WORDS] === StageAct.shake) shakes++;
    if (t === 0) first = far(f);
    last = far(f);
  });
  expect(shakes).toBeGreaterThan(30);
  expect(last).toBeLessThan(first);
});

test("the cup goes up and the confetti starts with it, the walk-out ends in the line", () => {
  const live = match(25, 7);
  const scene = createScene("cup", {
    places: PLACES,
    winner: 1,
    captains: [6, 17],
    count: 25,
    calm: false,
  });
  const [f, w] = [live[0].slice(), live[1].slice()];
  scene.play(4, 0.1, f, w, live[0], createShot());
  const low = scene.props.cupAt[1]!;
  expect(scene.props.confetti).toBe(0);
  scene.play(6.5, 0.1, f, w, live[0], createShot());
  expect(scene.props.confetti).toBe(1);
  expect(scene.props.cupAt[1]).toBeGreaterThan(low + 0.8);
  expect(f[person(17) + Body.meetAt + 1]).toBeCloseTo(scene.props.cupAt[1]!);

  let end = new Float32Array();
  let line = new Float32Array();
  run("walkout", PLACES, live, (_, __, floats) => (end = floats.slice()));
  run("lineup", PLACES, live, (_, __, floats) => (line = floats.slice()));
  for (let i = 0; i < 25; i++)
    for (const c of [0, 2]) expect(end[person(i) + c]).toBeCloseTo(line[person(i) + c]!, 1);
});
