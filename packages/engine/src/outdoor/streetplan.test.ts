import { describe, expect, it } from "vite-plus/test";
import { lookAt, mat4, multiply, perspective } from "../math";
import { frustumPlanes } from "../renderer/cull";
import {
  createPages,
  createSpace,
  entryOf,
  FINEST,
  LEVELS,
  markLakes,
  NONE,
  pageSize,
  TABLE,
  worldHalf,
} from "./streetplan";

const HALF = 20480;
function viewFrom(eye: [number, number, number], at: [number, number, number]) {
  const view = mat4();
  const proj = mat4();
  lookAt(view, new Float32Array(eye), new Float32Array(at), 0);
  perspective(proj, 1, 16 / 9, 0.1);
  const planes = new Float32Array(24);
  frustumPlanes(planes, 0, multiply(mat4(), proj, view));
  return { eye, height: eye[1], planes, pixel: (2 * Math.tan(0.5)) / 1440 };
}
const settle = (pages: ReturnType<typeof createPages>, view: ReturnType<typeof viewFrom>) => {
  for (let frame = 0; frame < 200; frame++) {
    pages.look(view);
    for (let n = 0; pages.take(n); n++);
  }
};
const covers = (pages: ReturnType<typeof createPages>, x: number, z: number) => {
  for (let level = 0; level < LEVELS; level++) {
    const [px, pz] = [x, z].map((v) => Math.floor((v + HALF) / pageSize(level)));
    const entry = pages.table[(level * TABLE + (pz! % TABLE)) * TABLE + (px! % TABLE)]!;
    if (entry !== NONE && entry === entryOf(entry & 0xff, px!, pz!)) return level;
  }
  return -1;
};

describe("the pages of the painted ground", () => {
  it("are as fine as a pixel below the camera and coarser far away", () => {
    const pages = createPages(225, HALF);
    const view = viewFrom([0, 300, 0], [600, 0, 0]);
    settle(pages, view);
    expect(pages.missing).toBe(0);
    expect(FINEST * 2 ** covers(pages, 300, 5)).toBeLessThanOrEqual(
      425 * view.pixel * 1.01 * pages.bias,
    );
    expect(covers(pages, 12000, 0)).toBeGreaterThan(covers(pages, 1500, 0));
    expect(covers(pages, -20000, 20000)).toBeGreaterThanOrEqual(0);
  });

  it.each([2, 30, 300, 1500, 5000])("fit into their slots from %i m up", (height) => {
    const pages = createPages(225, HALF);
    settle(pages, viewFrom([100, height, 50], [3000, 0, 400]));
    expect(pages.missing).toBe(0);
    expect(pages.bias).toBeLessThan(2.6);
    const slots = [...pages.table].filter((e) => e !== NONE).map((e) => e & 0xff);
    expect(new Set(slots).size).toBe(slots.length);
  });

  // A phone's 25 slots: with a page's three needless sisters the bias ran to its end, and roads lost their markings.
  it.each([
    [1.5, 4096],
    [1.5, 8192],
    [1.5, HALF],
    [40, HALF],
    [300, HALF],
  ])("fit into a phone's few slots from %i m up in a world of %i m", (height, half) => {
    const pages = createPages(25, half, 3);
    const view = viewFrom([100, height, 50], [3000, 0, 400]);
    settle(pages, { ...view, pixel: (2 * Math.tan(0.5)) / 540 });
    expect(pages.missing).toBe(0);
    expect(pages.bias).toBeLessThan(7);
  });

  it("are painted again where something changed, and only there", () => {
    const pages = createPages(225, HALF);
    const view = viewFrom([0, 300, 0], [600, 0, 0]);
    settle(pages, view);
    pages.look(view);
    expect(pages.take(0)).toBeNull();
    pages.touch(500, 10, 510, 20);
    pages.look(view);
    const page = pages.take(0)!;
    const size = pageSize(page.level);
    expect(page.x * size - HALF).toBeLessThan(510);
    expect((page.x + 1) * size - HALF).toBeGreaterThan(500);
  });

  it("give way to newer ones when the camera flies on", () => {
    const pages = createPages(120, HALF);
    for (let x = 0; x < 6000; x += 100) {
      const view = viewFrom([x, 200, 0], [x + 600, 0, 0]);
      for (let i = 0; i < 6; i++) {
        pages.look(view);
        for (let n = 0; n < 20 && pages.take(n); n++);
      }
    }
    expect(covers(pages, 6200, 0)).toBeLessThan(5);
  });
});

describe("space in a buffer", () => {
  it("is used again and grows together", () => {
    const space = createSpace(100);
    const [a, b, c] = [space.take(30), space.take(30), space.take(40)];
    expect(space.take(1)).toBe(-1);
    space.give(a, 30);
    space.give(c, 40);
    expect(space.largest).toBe(40);
    space.give(b, 30);
    expect(space.largest).toBe(100);
  });
});

it("water with no way to the edge of the map is a lake", () => {
  const cover = [2, 1, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 2, 2, 2, 2, 2, 2, 2];
  const out = markLakes(new Uint8Array(cover), 5);
  expect([out[1], out[7], out[16], out[17], out[0]]).toEqual([1, 1, 129, 129, 2]);
});

describe("a smaller world", () => {
  it("has the half side of its terrain, which is centred on the origin", () => {
    expect(worldHalf({ side: 2049, spacing: 20, min: [-20480, -20480] })).toBe(20480);
    expect(worldHalf({ side: 1025, spacing: 8, min: [-4096, -4096] })).toBe(4096);
    expect(() => worldHalf({ side: 1025, spacing: 8, min: [0, -4096] })).toThrow("centred");
    expect(() => worldHalf({ side: 1025, spacing: 8, min: [-4096, 0] })).toThrow("centred");
  });

  it("is paged as a whole and repainted where a tile is replaced", () => {
    const pages = createPages(225, 4096);
    const view = viewFrom([0, 300, 0], [600, 0, 0]);
    settle(pages, view);
    expect(pages.missing).toBe(0);
    pages.touch(256, 0, 512, 256);
    pages.look(view);
    const page = pages.take(0)!;
    const size = pageSize(page.level);
    expect(page.x * size - 4096).toBeLessThan(512);
    expect((page.x + 1) * size - 4096).toBeGreaterThan(256);
  });
});
