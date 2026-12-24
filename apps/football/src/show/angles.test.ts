import { readFile } from "node:fs/promises";
import { loadSim } from "@vektor/shell";
import {
  Body,
  LAYOUT,
  Now,
  openBoard,
  options,
  Phase,
  type Skills,
  SKILLS,
  SQUAD,
} from "@vektor/football-wasm";
import { expect, test } from "vite-plus/test";
import type { Places } from "../part";
import { choose, createAngles, type Moment } from "./angles";
import { people, person, project } from "./shot";
import { createTape, type Tape } from "./tape";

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

interface Goal {
  tape: Tape;
  moment: Moment;
  ago: number;
}

/** Computer against computer until there are enough goals, each with its tape. */
async function goals(enough: number): Promise<Goal[]> {
  const sim = await loadSim(
    await readFile(new URL(import.meta.resolve("@vektor/football-wasm/sim.wasm"))),
    LAYOUT,
  );
  const board = openBoard(sim);
  const one = Object.fromEntries(SKILLS.map((s) => [s, 0.7])) as Skills;
  const squad = Array.from({ length: SQUAD }, () => ({ ...one, height: 1.8, left: 0 }));
  const plan = { formation: 1, pressing: 0.5, width: 0.5, direct: 0.5, line: 0.5 };
  const found: Goal[] = [];
  for (let seed = 1; seed <= 40 && found.length < enough; seed++) {
    board.teams({ plan, squad }, { plan, squad });
    sim.solo(0, 1, options(4, 1, "none"), seed);
    let tape = createTape(LAYOUT.floats, LAYOUT.words);
    let moment: Moment | undefined;
    let after = 0;
    for (let tick = 0; tick < 4 * 60 * 60 * 2 + 4000; tick++) {
      sim.step();
      sim.view(1);
      const before = tape.length;
      tape.record(1 / 60, sim.floats, sim.words);
      expect(tape.length).toBeGreaterThanOrEqual(before - 1e-6);
      if (moment) {
        if (++after < 90) continue;
        found.push({ tape, moment, ago: after / 60 });
        tape = createTape(LAYOUT.floats, LAYOUT.words);
        moment = undefined;
      } else if (
        sim.words[Now.phase] === Phase.goal &&
        sim.words[Now.since]! < 3 &&
        tape.length > 4
      ) {
        const [x, y, z] = [sim.floats[0]!, sim.floats[1]!, sim.floats[2]!];
        const who = sim.words[Now.scorer]!;
        moment = { kind: "goal", side: x < 0 ? -1 : 1, who, x, y, z };
        after = 0;
      }
    }
  }
  return found;
}

test.skipIf(process.env.CI && !process.env.FOOTBALL)(
  "real goals are replayed with the ball in the picture, from free air, without haste",
  async () => {
    const found = await goals(8);
    expect(found.length).toBeGreaterThanOrEqual(5);
    const angles = createAngles();
    const { shot } = angles;
    const out = new Float32Array(3);
    const worst = { shown: 1, near: 9, speed: 0, seconds: [99, 0], who: 1 };
    const used = new Set<string>();
    for (const [g, { tape, moment, ago }] of found.entries()) {
      const floats = new Float32Array(LAYOUT.floats);
      const words = new Uint32Array(LAYOUT.words);
      for (let n = 0; n < 4; n++) {
        const takes = choose(moment, tape, ago, g + n);
        expect(new Set(takes.map((t) => t.angle)).size).toBe(3);
        let seconds = 0;
        for (const take of takes) {
          used.add(take.angle);
          expect(ago - take.from).toBeLessThanOrEqual(tape.length + 1e-6);
          expect(take.to).toBeLessThanOrEqual(ago + 1e-6);
          let t = take.from;
          let frames = 0;
          let shown = 0;
          let whoShown = 0;
          const last = new Float32Array(3);
          tape.read(ago - t, floats, words);
          angles.begin(take, moment, floats, words, places, n === 3);
          while (t < take.to) {
            const speed = take.slow && t >= take.slowFrom! ? take.slow : take.speed;
            const dt = speed / 60;
            if (frames) {
              t += dt;
              tape.read(ago - t, floats, words);
              angles.update(dt, floats, words);
              const moved = Math.hypot(...[0, 1, 2].map((k) => shot.eye[k]! - last[k]!));
              worst.speed = Math.max(worst.speed, moved / dt);
            } else t += 1e-9;
            seconds += 1 / 60;
            last.set(shot.eye);
            frames++;
            project(shot, 1.6, floats[0]!, floats[1]!, floats[2]!, out);
            if (out[2]! > 0 && Math.abs(out[0]!) <= 0.95 && Math.abs(out[1]!) <= 0.95) shown++;
            const p = person(moment.who) + Body.pos;
            project(shot, 1.6, floats[p]!, floats[p + 1]! + 1, floats[p + 2]!, out);
            if (out[2]! > 0 && Math.abs(out[0]!) <= 1 && Math.abs(out[1]!) <= 1) whoShown++;
            const [x, y, z] = [shot.eye[0]!, shot.eye[1]!, shot.eye[2]!];
            expect(Math.abs(x)).toBeLessThanOrEqual(places.free.x);
            expect(Math.abs(z)).toBeLessThanOrEqual(places.free.z);
            expect(y).toBeGreaterThanOrEqual(0.25);
            expect(y).toBeLessThan(places.free.roof);
            const frame = Math.abs(x) > 52.45 && Math.abs(x) < 54.6 && Math.abs(z) < 3.8 && y < 2.6;
            if (take.angle !== "net") expect(frame, `${take.angle} in the goal`).toBe(false);
            for (let i = 0; i < people(floats); i++) {
              const q = person(i) + Body.pos;
              const up = Math.max(0, floats[q + 1]! - y, y - floats[q + 1]! - 1.85);
              const d = Math.hypot(floats[q]! - x, up, floats[q + 2]! - z);
              worst.near = Math.min(worst.near, d);
            }
          }
          if (take.angle !== "steadicam") worst.shown = Math.min(worst.shown, shown / frames);
          else expect(whoShown / frames).toBeGreaterThan(0.97);
          worst.who = Math.min(worst.who, whoShown / frames);
        }
        worst.seconds = [
          Math.min(worst.seconds[0]!, seconds),
          Math.max(worst.seconds[1]!, seconds),
        ];
      }
    }
    console.log(found.length, worst, [...used].join(" "));
    expect(worst.shown).toBeGreaterThanOrEqual(0.95);
    expect(worst.near).toBeGreaterThan(1);
    expect(worst.speed).toBeLessThanOrEqual(14);
  },
  120_000,
);
