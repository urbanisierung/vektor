import { readFileSync } from "node:fs";
import { LAYOUT, Match, Now, openBoard, options, Phase } from "@vektor/football-wasm";
import { loadSim, type Session } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { CLUBS } from "../clubs/list";
import { sheetOf } from "../clubs/squads";
import type { Places, Seen, View } from "../part";
import { createDirector, type Desk, type Mode } from "./director";

const WASM = new URL("../../../../packages/football-wasm/dist/sim.wasm", import.meta.url);
const places: Places = {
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

async function booth(seed: number, changes: Partial<Desk & { replays: View["replays"] }> = {}) {
  const sim = await loadSim(
    Promise.resolve(
      new Response(readFileSync(WASM), { headers: { "content-type": "application/wasm" } }),
    ),
    LAYOUT,
  );
  const board = openBoard(sim);
  const weak = sheetOf(CLUBS[1]!);
  // Without a real keeper there are goals to look at.
  board.teams(sheetOf(CLUBS[0]!), {
    ...weak,
    squad: weak.squad.map((p) => ({ ...p, keeping: 0, tackling: 0.1, pace: 0.4 })),
  });
  sim.solo(0, 1, options(2, 1, "none"), seed);
  sim.view(1);
  const session: Session = { paused: false, online: false, name: "", notice: "" };
  const seen: Seen = {
    floats: sim.floats.slice(),
    words: sim.words.slice(),
    replay: false,
    scene: false,
    dt: 0,
    cut: false,
  };
  const view: View = {
    kind: "tele",
    zoom: 0.5,
    height: 0.5,
    replays: changes.replays ?? "all",
    calm: false,
    yaw: 0,
    skippable: false,
    photo: false,
  };
  let covered: (() => void) | null = null;
  let wait = 0;
  let wipes = 0;
  const director = createDirector({
    sim,
    seen,
    session,
    view,
    places,
    goOn: () => board.goOn(),
    wipe(cut) {
      covered = cut;
      wait = 18;
      wipes++;
    },
    aspect: () => 16 / 9,
    screen: () => 900,
    intro: false,
    final: false,
    still: false,
    ...changes,
  });
  /** One frame as the shell runs it. */
  const frame = (): void => {
    if (!session.paused && !session.hold) sim.step();
    sim.view(1);
    const cues = sim.takeCues();
    if (covered && --wait === 0) {
      const cut = covered;
      covered = null;
      cut();
    }
    director.direct(1 / 60, cues);
    const { eye, at, fov } = director.shot;
    for (let k = 0; k < 3; k++)
      if (!Number.isFinite(eye[k]! + at[k]! + fov))
        throw new Error(`no camera in ${director.mode}`);
  };
  return { sim, seen, session, view, director, frame, wipes: () => wipes };
}

test("whole matches: live while the ball is in play, every goal again, and always an end", async () => {
  let goals = 0;
  let replays = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const { sim, seen, director, frame, session } = await booth(seed);
    let was: Mode = "live";
    let score = 0;
    let held = 0;
    let after = 0;
    let again = 0;
    for (let i = 0; after < 30 * 60; i++) {
      if (i > 60 * 60 * 12) throw new Error(`seed ${seed} never ends, ${director.mode}`);
      const { mode } = director;
      frame();
      const phase = sim.words[Now.phase];
      if (phase === Phase.play && !session.hold) expect(director.mode).toBe("live");
      if (phase === Phase.fullTime) after++;
      if (director.mode !== mode) expect(seen.cut).toBe(true);
      if (director.mode === "replay" && was !== "replay") again++;
      if (mode !== "replay" && director.mode === "replay" && phase === Phase.goal) replays++;
      was = director.mode;
      const all = sim.words[Now.score]! + sim.words[Now.score + 1]!;
      if (all > score) goals += all - score;
      score = all;
      held = session.hold ? held + 1 : 0;
      expect(held).toBeLessThan(60 * 30);
    }
    expect(director.mode).toBe("break");
    expect(again).toBeLessThan(12);
  }
  expect(goals).toBeGreaterThan(0);
  expect(replays).toBe(goals);
}, 120_000);

test("a press ends a replay and the match goes on", async () => {
  for (let seed = 1; seed < 20; seed++) {
    const { sim, director, frame, view, session } = await booth(seed);
    for (let i = 0; i < 60 * 200 && director.mode !== "replay"; i++) frame();
    if (director.mode !== "replay") continue;
    for (let i = 0; i < 30; i++) frame();
    expect(view.skippable).toBe(true);
    director.press();
    for (let i = 0; i < 25; i++) frame();
    expect(session.hold).toBe(false);
    expect(director.mode).toBe("live");
    const before = sim.words[Now.since];
    frame();
    expect(sim.words[Now.since]).not.toBe(before);
    return;
  }
  throw new Error("no replay");
}, 60_000);

test("menu, walk-out, kick-off; one press skips it all; a pause stops it", async () => {
  const { sim, director, frame, session, seen } = await booth(1, { intro: true });
  frame();
  expect(director.mode).toBe("scene");
  expect(seen.scene && seen.replay).toBe(true);
  for (let i = 0; i < 60 * 40 && director.mode === "scene"; i++) frame();
  expect(director.mode).toBe("live");
  expect(sim.words[Now.phase]).toBe(Phase.kickOff);
  expect(seen.replay).toBe(false);

  const other = await booth(1, { intro: true });
  other.frame();
  for (let i = 0; i < 60; i++) other.frame();
  other.session.paused = true;
  const { t } = other.director;
  other.frame();
  expect(other.director.t).toBe(t);
  other.director.press();
  other.session.paused = false;
  other.frame();
  other.director.press();
  for (let i = 0; i < 30; i++) other.frame();
  expect(other.director.mode).toBe("live");
  expect(session.hold).toBe(false);
}, 60_000);

test("the cup is handed over after a final that somebody won", async () => {
  for (let seed = 1; seed < 30; seed++) {
    const { sim, director, frame, seen } = await booth(seed, { final: true, replays: "none" });
    while (sim.words[Now.phase] !== Phase.fullTime) frame();
    let cup = 0;
    for (let i = 0; i < 60 * 30; i++) {
      frame();
      if (director.props?.cup) cup++;
    }
    if (sim.words[Now.score] === sim.words[Now.score + 1]) {
      expect(cup).toBe(0);
      continue;
    }
    expect(cup).toBeGreaterThan(600);
    expect(seen.floats[Match.clock]).toBeGreaterThan(5000);
    return;
  }
}, 60_000);

test("a press during the celebration goes to the replay, and the world stands behind it", async () => {
  for (let seed = 1; seed < 20; seed++) {
    const { sim, director, frame, session, view } = await booth(seed);
    for (let i = 0; i < 60 * 200 && sim.words[Now.phase] !== Phase.goal; i++) frame();
    if (sim.words[Now.phase] !== Phase.goal) continue;
    // Just before the picture of the scorer ends by itself.
    for (let i = 0; i < 60 * 3.2; i++) frame();
    expect(view.skippable).toBe(true);
    director.press();
    let again = 0;
    for (let i = 0; i < 60 * 3; i++) {
      frame();
      if (director.mode !== "replay") continue;
      again++;
      expect(session.hold).toBe(true);
    }
    expect(again).toBeGreaterThan(100);
    return;
  }
  throw new Error("no goal");
}, 60_000);

test("a press skips the walk at half time, and then the numbers have their time", async () => {
  const { sim, director, frame, view, session } = await booth(1, { replays: "none" });
  while (sim.words[Now.phase] !== Phase.halfTime) frame();
  while (director.mode !== "scene") frame();
  frame();
  director.press();
  for (let i = 0; i < 60; i++) {
    frame();
    // Somebody hammers the key.
    director.press();
  }
  expect(director.mode).toBe("break");
  expect(view.skippable).toBe(false);
  for (let i = 0; i < 125; i++) {
    frame();
    director.press();
  }
  expect(sim.words[Now.phase]).toBe(Phase.halfTime);
  // The numbers are up and time stands: the picture behind them moves on.
  session.paused = true;
  const x = director.shot.eye[0];
  for (let i = 0; i < 60; i++) frame();
  expect(director.shot.eye[0]).not.toBe(x);
}, 60_000);
