/** Thirty-one marbles, lost all at once on a staircase, and where they have rolled to. None lies where one cannot go again after the end. */
import type { State } from "./rules";
import type { SceneId } from "./story";

type At = readonly [x: number, y: number, z: number];
const LIE: Partial<Record<SceneId, readonly At[]>> = {
  office: [[-2.35, 1.13, -1.0], [3.95, 0.05, 2.35], [-6.3, 0.05, -3.4]],
  shelves: [[-3.35, 0.05, -2.2], [3.62, 0.98, -2.86], [5.7, 0.05, 2.9]],
  platform: [[-8.9, 0.05, -2.6], [-1.9, 0.05, 3.5], [3.5, 0.05, 1.4]],
  waiting: [[-3.0, 0.05, -2.2], [2.55, 1.15, -1.2], [4.95, 0.78, 2.15]],
  square: [[1.35, 0.35, -0.1], [-5.05, 0.05, 2.7], [5.6, 0.05, 0.9], [-7.4, 0.05, -2.9]],
  bank: [[-4.3, 0.05, -2.9], [3.0, 0.05, 2.0], [2.3, 0.05, -3.2]],
  tower: [[1.95, 1.0, -1.95], [3.2, 0.05, 2.8]],
  opera: [[1.75, 0.78, -1.15], [-2.7, 0.05, 1.7]],
  lobby: [[-2.2, 0.67, 2.3], [3.3, 1.13, -1.3], [-0.75, 0.05, -3.1]],
  garden: [[4.65, 0.8, 0.5], [-3.35, 0.83, -0.55]],
  corridor: [[4.1, 0.05, -2.75], [5.35, 0.85, -2.25]],
  room31: [[1.1, 0.85, -2.35]],
}; // prettier-ignore

export interface Marble {
  n: number;
  scene: SceneId;
  at: At;
}
export const MARBLES: readonly Marble[] = Object.entries(LIE)
  .flatMap(([scene, all]) => all.map((at) => ({ scene: scene as SceneId, at })))
  .map((m, n) => ({ n, ...m }));

/** False when one has it already. */
export function pick(s: State, n: number): boolean {
  if (s.marbles.has(n)) return false;
  s.marbles.add(n);
  s.facts.add(`m.${n}`);
  return true;
}
/** What the clerk thinks of it, by how many there are. */
export function thought(n: number): string {
  if (n === MARBLES.length) return "Thirty-one. That's all of them. I should tell the bag.";
  if (n === 1) return "A marble. Somebody must be missing it. Possibly all of them.";
  const left = MARBLES.length - n;
  return [`Another marble. ${n} so far.`, `Number ${n}. It was rather enjoying itself here.`, `${n} marbles. ${left} still at large.`, `Got you. ${n}.`][n % 4]!; // prettier-ignore
}
