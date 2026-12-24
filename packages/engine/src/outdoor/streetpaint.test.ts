import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { STREET_CELLS, type StreetTileDesc } from "../api";
import { createStreetPainter } from "./streetpaint";

/** Stands for any GPU object: every property is it, every call returns it. */
const calls: { name: string; args: unknown[] }[] = [];
const any = (name: string): never =>
  new Proxy(function () {}, {
    get: (_, key) => any(String(key)),
    apply: (_, __, args: unknown[]) => {
      calls.push({ name, args });
      return any(name);
    },
  }) as never;

beforeAll(() => {
  vi.stubGlobal("GPUShaderStage", { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 });
  vi.stubGlobal("GPUBufferUsage", { UNIFORM: 1, STORAGE: 2, COPY_DST: 4 });
  vi.stubGlobal("GPUTextureUsage", {
    TEXTURE_BINDING: 1,
    COPY_DST: 2,
    COPY_SRC: 4,
    RENDER_ATTACHMENT: 8,
  });
  vi.stubGlobal("GPUColorWrite", { RED: 1, BLUE: 4, ALPHA: 8 });
});

/** A tile with one street in each cell; the pieces of cell n are instance n. */
function tile(x: number, z: number, size: number): StreetTileDesc {
  const cells = STREET_CELLS ** 2;
  const roadCells = new Uint32Array(2 * (cells + 1));
  for (let c = 0; c <= cells; c++) roadCells[cells + 1 + c] = c;
  const none = new Uint32Array(0);
  return {
    origin: [x, z],
    size,
    areas: none,
    water: [0, 0],
    roads: new Uint32Array(6 * cells),
    paths: 0,
    roadCells,
    fields: none,
    walls: none,
    wallCells: new Uint32Array(cells + 1),
    shores: none,
    decks: none,
    tops: new Uint8Array(0),
    roofs: none,
  };
}
const instances = (): number[] =>
  calls.filter((c) => c.name === "draw" && c.args.length === 4).map((c) => c.args[3] as number);

describe("the painter of streets", () => {
  it.each([256, 1024])("finds the cells of a tile of %i m", (size) => {
    const painter = createStreetPainter(
      any("device"),
      272,
      4096,
      4096,
      new Uint8Array(1),
      () => {},
    );
    painter.add(tile(0, 0, size));
    calls.length = 0;
    painter.begin();
    // Far enough into the last cell that no other one reaches here.
    painter.paint(any("encoder"), size - 2, size - 2, 1 / 16);
    expect(instances().length).toBeGreaterThan(0);
    const margin = 72;
    const first = Math.floor((size - 2 - margin) / (size / STREET_CELLS));
    expect(Math.min(...instances())).toBe(first * STREET_CELLS + first);
  });

  it("has the square painted again when a tile is replaced", () => {
    const touched: number[][] = [];
    const painter = createStreetPainter(
      any("device"),
      272,
      4096,
      4096,
      new Uint8Array(1),
      (...box) => touched.push(box),
    );
    const old = painter.add(tile(-512, 256, 256));
    touched.length = 0;
    painter.add(tile(-512, 256, 256));
    old.remove();
    expect(touched).toHaveLength(2);
    for (const [x0, z0, x1, z1] of touched) {
      expect(x0).toBeLessThanOrEqual(-512);
      expect(z0).toBeLessThanOrEqual(256);
      expect(x1).toBeGreaterThanOrEqual(-256);
      expect(z1).toBeGreaterThanOrEqual(512);
    }
  });
});
