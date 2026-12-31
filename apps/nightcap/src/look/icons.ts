/** The dreams as small pictures: outlines between -1 and 1, y up. The same ones hang over the heads and stand on the buttons. */
import { DREAMS, type Dream } from "../core/tuning";

export type Dot = readonly [number, number];
export const COLOURS: Readonly<Record<Dream, number>> = {
  statue: 0xc9d2e4,
  feather: 0xfff3d2,
  mason: 0xff9fb4,
  mole: 0xd9935a,
  pudding: 0xffd34f,
  goat: 0xd8f0a0,
  swimmer: 0x5fd0ff,
  giant: 0xff7a4a,
  song: 0xc79bff,
};
const TAU = Math.PI * 2;
const oval = (x: number, y: number, rx: number, ry = rx, n = 18, from = 0, to = TAU): Dot[] =>
  Array.from({ length: n }, (_, i): Dot => {
    const a = from + ((to - from) * i) / (to - from >= TAU ? n : n - 1);
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
  });
const box = (x: number, y: number, w: number, h: number): Dot[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
const flip = (points: readonly Dot[]): Dot[] => points.map(([x, y]): Dot => [-x, y]).toReversed();
/** A bar from a to b. */
const bar = (ax: number, ay: number, bx: number, by: number, w: number): Dot[] => {
  const l = Math.hypot(bx - ax, by - ay);
  const [nx, ny] = [((ay - by) / l) * w, ((bx - ax) / l) * w];
  return [
    [ax - nx, ay - ny],
    [bx - nx, by - ny],
    [bx + nx, by + ny],
    [ax + nx, ay + ny],
  ];
};
const horn: Dot[] = [[-0.16, 0.36], [-0.5, 0.52], [-0.72, 0.28], [-0.62, 0.02], [-0.5, 0.06], [-0.54, 0.26], [-0.44, 0.34], [-0.2, 0.16]]; // prettier-ignore
/** Each a list of outlines, counter-clockwise, that may overlap. */
export const ICONS: Readonly<Record<Dream, readonly (readonly Dot[])[]>> = {
  statue: [box(-0.62, -0.86, 1.24, 0.26), box(-0.46, -0.6, 0.92, 0.18), [[-0.42, -0.42], [0.42, -0.42], [0.5, 0], [0.3, 0.2], [-0.3, 0.2], [-0.5, 0]], oval(0, 0.5, 0.33, 0.37)], // prettier-ignore
  feather: [[[-0.8, -0.86], [-0.66, -0.9], [-0.42, -0.52], [0.02, -0.5], [0.44, -0.14], [0.72, 0.38], [0.78, 0.86], [0.3, 0.76], [-0.2, 0.42], [-0.5, -0.04], [-0.52, -0.42]]], // prettier-ignore
  mason: [box(-0.86, -0.78, 0.6, 0.34), box(-0.3, -0.78, 0.6, 0.78), box(0.26, -0.78, 0.6, 1.24), box(-0.86, -0.78, 1.72, 0.3)], // prettier-ignore
  mole: [oval(-0.14, -0.1, 0.66, 0.54), [[0.3, 0.24], [0.94, -0.06], [0.94, -0.22], [0.3, -0.46]], [[-0.1, -0.5], [0.22, -0.86], [0.4, -0.72], [0.52, -0.8], [0.5, -0.5], [0.24, -0.34]], [[-0.7, -0.44], [-0.5, -0.84], [-0.3, -0.72], [-0.16, -0.82], [-0.1, -0.5]]], // prettier-ignore
  pudding: [[...oval(0, -0.36, 0.62, 0.86, 14, 0, Math.PI)], box(-0.86, -0.62, 1.72, 0.2), oval(0, 0.6, 0.16)], // prettier-ignore
  goat: [horn, flip(horn), [[-0.26, 0.4], [-0.34, 0.1], [-0.2, -0.5], [0, -0.9], [0.2, -0.5], [0.34, 0.1], [0.26, 0.4]], [[-0.3, 0.16], [-0.72, -0.08], [-0.62, -0.2], [-0.26, -0.06]], flip([[-0.3, 0.16], [-0.72, -0.08], [-0.62, -0.2], [-0.26, -0.06]])], // prettier-ignore
  swimmer: [oval(-0.16, 0.06, 0.6, 0.38), [[0.3, 0.08], [0.86, 0.5], [0.76, 0.06], [0.86, -0.38]], [[-0.3, 0.38], [0.06, 0.78], [0.2, 0.32]], bar(-0.8, -0.7, -0.4, -0.58, 0.07), bar(-0.4, -0.58, 0, -0.7, 0.07), bar(0, -0.7, 0.4, -0.58, 0.07), bar(0.4, -0.58, 0.8, -0.7, 0.07)], // prettier-ignore
  giant: [[[-0.42, 0.84], [0.22, 0.84], [0.2, -0.1], [0.62, -0.18], [0.86, -0.44], [0.86, -0.62], [-0.46, -0.62]], box(-0.54, -0.86, 1.46, 0.26)], // prettier-ignore
  song: [oval(-0.42, -0.6, 0.3, 0.24), oval(0.46, -0.42, 0.3, 0.24), box(-0.28, -0.58, 0.16, 1.2), box(0.6, -0.4, 0.16, 1.2), [[-0.28, 0.42], [0.76, 0.6], [0.76, 0.92], [-0.28, 0.74]]], // prettier-ignore
};
export const css = (hex: number): string => `#${hex.toString(16).padStart(6, "0")}`;
/** For the page. */
export function svg(dream: Dream, size = 40): string {
  const d = ICONS[dream].map((o) => `M${o.map(([x, y]) => `${(x * 10 + 12).toFixed(1)} ${(12 - y * 10).toFixed(1)}`).join("L")}Z`).join(""); // prettier-ignore
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
}
export const dreamNames: readonly Dream[] = DREAMS;
