/** What moves along a boulevard at night: a ring and a great wheel that turn, fountains that dance, a plane that lands, fireworks after the flag. */
import { Course, Phase, Word } from "@vektor/formula-wasm";
import type { Part, Stage } from "../part";
import type { Placed } from "./index";
import { GREAT_WHEEL } from "./models/boulevard";

/** Radians per second. */
const TURNS = { ring: 0.05, wheel: 0.035 } as const;
/** Seconds from one plane to the next; metres it flies past its place, per second, and how steeply it comes down. */
const PLANE = { every: 75, way: 5200, fast: 72, falls: 0.052 } as const;
/** Seconds of a rocket's ball, and from one to the next at the same place. */
const BALL = { lives: 2.6, every: 5.2 } as const;

/** 0..1.25: how high jet number `i` stands. The whole row plays one figure after the other, a dozen seconds each. */
export function dance(i: number, time: number): number {
  const figure = Math.floor(time / 12) % 4;
  const swell = Math.min(1, (time % 12) / 2, (12 - (time % 12)) / 2);
  const x = i * 0.42;
  const wave = [
    0.55 + 0.45 * Math.sin(time * 1.6 - x),
    0.35 + 0.9 * Math.max(0, Math.sin(time * 1.1 + x * 2)) ** 3,
    i % 2 ? 0.5 + 0.5 * Math.sin(time * 2.2) : 0.5 - 0.5 * Math.sin(time * 2.2),
    0.6 + 0.6 * Math.sin(time * 0.9) * Math.cos(x * 0.5),
  ][figure]!;
  return 0.12 + 1.1 * swell * wave;
}

export function createBoulevard(
  { engine, sim, mood }: Stage,
  models: ReadonlyMap<string, Placed>,
): Part {
  const parts: ((time: number) => void)[] = [];
  /** Hands over the matrices as they were placed, and a copy to write. */
  const move = (
    name: string,
    write: (from: Float32Array, to: Float32Array, o: number, i: number, time: number) => void,
  ): void => {
    const placed = models.get(name);
    if (!placed) return;
    const { matrices, transforms } = placed;
    const now = matrices.slice();
    parts.push((time) => {
      for (let o = 0, i = 0; o < now.length; o += 16, i++) write(matrices, now, o, i, time);
      transforms.write(now);
    });
  };
  move("orbita-ring", (from, to, o, _, time) => {
    const [c, s] = [Math.cos(time * TURNS.ring), Math.sin(time * TURNS.ring)];
    to[o] = c;
    to[o + 2] = -s;
    to[o + 8] = s;
    to[o + 10] = c;
    to[o + 13] = from[o + 13]!;
  });
  move("great-wheel-rim", (from, to, o, _, time) => {
    const [c, s] = [Math.cos(time * TURNS.wheel), Math.sin(time * TURNS.wheel)];
    for (let k = 0; k < 3; k++) {
      // Its own x and y, turned around its own z.
      const [x, y] = [from[o + k]!, k === 1 ? 1 : 0];
      to[o + k] = x * c + y * s;
      to[o + 4 + k] = y * c - x * s;
    }
    to[o + 13] = from[o + 13]! + GREAT_WHEEL.hub;
  });
  move("fountain-jet", (_, to, o, i, time) => {
    to[o + 5] = mood.lamps > 0 ? dance(i, time) : 0.5;
  });
  move("airliner", (from, to, o, i, time) => {
    const at = ((time + 40 + i * 31) % PLANE.every) * PLANE.fast;
    const left = PLANE.way / 2 - at;
    // It flies along its own -z.
    to[o + 12] = from[o + 12]! + from[o + 8]! * left;
    to[o + 13] = from[o + 13]! + 60 + (left + PLANE.way / 2) * PLANE.falls;
    to[o + 14] = from[o + 14]! + from[o + 10]! * left;
  });
  ["gold", "rose", "blue"].forEach((hue, n) =>
    move(`firework-${hue}`, (from, to, o, i, time) => {
      const { words } = sim;
      const over = (words[Word.course]! & Course.chequered) > 0 && mood.lamps > 0.5;
      const dry = engine.environment.rain < 0.2;
      const turn = time / BALL.every + n / 3 + i * 0.37;
      const age = (turn - Math.floor(turn)) * BALL.every;
      const on = over && dry && words[Word.phase] !== Phase.lights && age < BALL.lives;
      const size = on ? 1.7 * (1 - Math.exp(-age * 2.6)) : 0;
      // No two at the same place.
      const step = Math.floor(turn);
      to[o] = to[o + 5] = to[o + 10] = size;
      to[o + 2] = to[o + 8] = 0;
      to[o + 12] = from[o + 12]! + Math.sin(step * 2.4 + i) * 40;
      to[o + 13] = from[o + 13]! + 95 + Math.sin(step * 3.7 + n) * 22 - age * age * 1.6;
      to[o + 14] = from[o + 14]! + Math.cos(step * 2.4 + i) * 40;
    }),
  );
  return {
    update(_, time) {
      for (const part of parts) part(time);
    },
  };
}
