/** The meshes of the panes: windscreen, side windows, rear window. uv in metres, v the way the air drives drops. */
import { type Cut, Skin, steps } from "../shape";
import { fuselage, WINDOWS } from "./shape";

const pane = (
  from: number,
  to: number,
  t: readonly [number, number],
  openings: readonly Cut[],
  uv: (z: number, t: number, p: readonly [number, number, number]) => readonly [number, number],
): Skin =>
  new Skin().patch(fuselage, steps(from, to, 40), steps(t[0], t[1], 56), {
    offset: -0.006,
    // To under the seal's middle.
    keep: [(p) => 0.022 - Math.min(...openings.map((w) => w(p)))],
    uv,
  });

/** The sides' uv: up, and back. */
const backwards = (z: number, _t: number, p: readonly [number, number, number]) =>
  [p[1], z] as const;

export const windscreen = (): Skin =>
  pane(-1.1, -0.4, [0.2, 0.8], [WINDOWS.screen], (_z, _t, p) => [p[0], (p[1] + p[2]) * 0.71]);
export const sideWindows = (): Skin => {
  const openings = [WINDOWS.door, WINDOWS.rearSide];
  const left = pane(-0.92, 1.86, [0.12, 0.45], openings, backwards);
  return left.append(pane(-0.92, 1.86, [0.55, 0.88], openings, backwards), (p) => p);
};
export const rearWindow = (): Skin =>
  pane(1.3, 2.34, [0.3, 0.7], [WINDOWS.rear], (z, _t, p) => [p[0], z]);
