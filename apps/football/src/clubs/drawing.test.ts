import { expect, test, vi } from "vite-plus/test";
import { circle, type Drawing, paint, poly, toSvg } from "./drawing";

const d: Drawing = [
  { d: circle(50, 50, 10), fill: "#ff0000" },
  { d: poly([0, 0, 10, 10]), stroke: "#000000", width: 4 },
];

test("svg holds every path with its paint", () => {
  const svg = toSvg(d, 24);
  expect(svg).toContain('viewBox="0 0 100 100"');
  expect(svg).toContain('width="24"');
  expect(svg).toContain(`d="${d[0]!.d}" fill="#ff0000"`);
  expect(svg).toContain('fill="none" stroke="#000000" stroke-width="4"');
});

test("canvas paints the same paths, scaled and placed", () => {
  const log: unknown[] = [];
  vi.stubGlobal(
    "Path2D",
    class {
      constructor(readonly path: string) {}
    },
  );
  const ctx = {
    save: () => log.push("save"),
    restore: () => log.push("restore"),
    translate: (x: number, y: number) => log.push(["at", x, y]),
    scale: (x: number) => log.push(["scale", x]),
    fill: (p: { path: string }) => log.push(["fill", p.path]),
    stroke: (p: { path: string }) => log.push(["stroke", p.path]),
  };
  paint(ctx as unknown as CanvasRenderingContext2D, d, 5, 6, 200);
  expect(log).toEqual([
    "save",
    ["at", 5, 6],
    ["scale", 2],
    ["fill", d[0]!.d],
    ["stroke", d[1]!.d],
    "restore",
  ]);
  vi.unstubAllGlobals();
});
