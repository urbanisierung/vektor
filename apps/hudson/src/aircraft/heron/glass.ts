/** The meshes of the panes: windscreen, side windows, rear quarter windows. uv in metres, v the way the air drives drops. */
import { type Cut, Skin, steps } from "../shape";
import { fuselage, WINDOWS } from "./shape";

const pane = (
  from: number,
  to: number,
  t: readonly [number, number],
  openings: readonly Cut[],
  uv: (z: number, t: number, p: readonly [number, number, number]) => readonly [number, number],
): Skin =>
  new Skin().patch(fuselage, steps(from, to, 34), steps(t[0], t[1], 52), {
    offset: -0.007,
    // To under the seal's middle.
    keep: [(p) => 0.022 - Math.min(...openings.map((w) => w(p)))],
    uv,
  });

/** The sides' uv: up, and back. */
const backwards = (z: number, _t: number, p: readonly [number, number, number]) =>
  [p[1], z] as const;

const both = (from: number, to: number, openings: readonly Cut[]): Skin => {
  return pane(from, to, [0.14, 0.46], openings, backwards).append(
    pane(from, to, [0.54, 0.86], openings, backwards),
    (p) => p,
  );
};

export const windscreen = (): Skin =>
  pane(-1.18, -0.42, [0.2, 0.8], [WINDOWS.screen], (_z, _t, p) => [p[0], (p[1] + p[2]) * 0.71]);
export const sideWindows = (): Skin => both(-0.88, 1.16, [WINDOWS.door, WINDOWS.midSide]);
export const rearWindows = (): Skin => both(1.2, 1.94, [WINDOWS.rearSide]);
