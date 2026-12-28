import type { Engine, MaterialId, PictureDetail, Tier } from "@vektor/engine";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { around, createDetail, finest, limitsOf, plan, type View } from "./detail";
import { SHEETS } from "./sizes";

const TIERS: readonly Tier[] = ["phone", "low", "medium", "high", "ultra"];
const limits = (id: string, tier: Tier) => limitsOf(id, tier, tier === "phone");

/** The views of someone who goes over the whole work, at four distances. */
function* views(id: string): Generator<View> {
  for (const part of [1, 0.5, 0.2, 0.07])
    for (const u of [0, 0.31, 0.5, 1 - part])
      for (const v of [0, 0.47, 1 - part]) {
        const window = [u, v, Math.min(1, u + part), Math.min(1, v + part)] as const;
        yield { id, window: [...around(window)], pixels: 1300 / part };
      }
}

test.each(TIERS)("%s: the pieces of every view of every work fit together", (tier) => {
  const { most, side } = {
    phone: { most: 0.98e6, side: 1016 },
    low: { most: 2.1e6, side: 1016 },
    medium: { most: 4.1e6, side: 1016 },
    high: { most: 6.1e6, side: 1016 },
    ultra: { most: 8.1e6, side: 1016 },
  }[tier];
  // Collected: an `expect` for each of the many numbers takes ten seconds in CI.
  const wrong: string[] = [];
  let plans = 0;
  for (const id of Object.keys(SHEETS)) {
    const { grid } = SHEETS[id]!;
    const own = limits(id, tier);
    for (const view of views(id)) {
      const made = plan(view, own);
      if (!made) continue;
      plans++;
      const { pieces, size, window } = made;
      const check = (ok: boolean, what: string): void => {
        if (!ok) wrong.push(`${id} ${view.window.join()}: ${what}`);
      };
      check(pieces.length <= 16, "too many pieces");
      let texels = 0;
      for (const p of pieces) {
        texels += p.width * p.height;
        check(Math.max(p.width, p.height) <= side, "a piece too long");
        check(Math.min(p.width, p.height) > 0, "an empty piece");
        check(
          p.window.every((c) => c > -0.002 && c < 1.002),
          "a piece outside its tile",
        );
        check(p.material < grid[0] * grid[1], "no such tile");
      }
      // No gaps, no overlaps: together they are as large as what they cover, and that is the view.
      const covered = (window[2] - window[0]) * size[0] * (window[3] - window[1]) * size[1];
      check(Math.abs(texels - covered) < 0.5, "gaps");
      check(texels < most, "too large");
      const from = Math.max(window[0] - view.window[0], window[1] - view.window[1]);
      const to = Math.min(window[2] - view.window[2], window[3] - view.window[3]);
      check(from < 1e-6, "begins too late");
      check(to > -1e-6, "ends too early");
      check(size[0] > own.kept, "no finer");
    }
  }
  expect(wrong).toEqual([]);
  expect(plans).toBeGreaterThan(500);
});

test("close by, a phone gets all that the museum's file holds", () => {
  const window = around([0.4, 0.3, 0.7, 0.4]);
  const made = plan(
    { id: "chanler", window: [...window], pixels: 4000 },
    limits("chanler", "phone"),
  )!;
  expect(finest("chanler")).toBe(2456);
  expect(made.size).toEqual([2456, 3000]);
});

test("on one canvas a phone gets every pixel of its screen", () => {
  const one = { budget: 2.6e6, piece: Infinity, kept: 0, grid: [1, 1] as const };
  // The whole portrait, 1056 lines high.
  const whole = plan({ id: "chanler", window: [0, 0, 1, 1], pixels: 744 }, one)!;
  expect([whole.pieces.length, whole.size[0]]).toEqual([1, 744]);
  // Its face from close by: as fine as the museum's file.
  const face = plan({ id: "chanler", window: [0.2, 0.2, 0.8, 0.4], pixels: 4300 }, one)!;
  expect([face.pieces.length, face.size[0]]).toEqual([1, 2456]);
  expect(face.pieces[0]!.window).toEqual(face.window);
});

test("where the sharp picture is enough nothing more is made", () => {
  expect(
    plan({ id: "chanler", window: [0, 0, 1, 1], pixels: 800 }, limits("chanler", "phone")),
  ).toBeNull();
  expect(
    plan({ id: "locomotive", window: [0, 0, 1, 1], pixels: 9000 }, limits("locomotive", "high")),
  ).toBeNull();
});

/** An engine that keeps count, and files that can fail. */
function fake() {
  const state = { alive: 0, details: [] as readonly PictureDetail[], files: 0, fail: false };
  vi.stubGlobal("fetch", async () => {
    state.files++;
    return { ok: !state.fail, status: 404, blob: async () => "" };
  });
  vi.stubGlobal("createImageBitmap", async () => ({ width: 1024, height: 1024, close() {} }));
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      constructor(
        public width: number,
        public height: number,
      ) {}
      getContext = () => ({ drawImage() {} });
    },
  );
  const engine = {
    context: { quality: { tier: "phone", lean: true } },
    createPicture(width: number, height: number) {
      state.alive++;
      return { width, height, update() {}, destroy: () => void state.alive-- };
    },
    setPictureDetails: (details: readonly PictureDetail[]) => void (state.details = details),
  } as unknown as Engine;
  const detail = createDetail(engine, () => [7 as MaterialId]);
  const look = async (view: View | null): Promise<void> => {
    for (let i = 0; i < 20; i++) {
      detail.update(0.05, view);
      await new Promise((done) => setTimeout(done));
    }
  };
  return { state, detail, look };
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("it comes, moves along, and goes with the visitor", async () => {
  const { state, detail, look } = fake();
  await look({ id: "chanler", window: [0.4, 0.3, 0.7, 0.4], pixels: 4000 });
  expect(state.details.length).toBe(state.alive);
  expect(state.alive).toBeGreaterThan(0);
  expect(state.details[0]!.material).toBe(7);
  const files = state.files;
  await look({ id: "chanler", window: [0.41, 0.3, 0.71, 0.4], pixels: 4000 });
  expect(state.files).toBe(files); // a small step finds it there
  await look({ id: "chanler", window: [0.1, 0.7, 0.4, 0.8], pixels: 4000 });
  expect(detail.shown!.window[1]).toBeGreaterThan(0.6);
  expect(state.details.length).toBe(state.alive);
  await look(null);
  expect([state.alive, state.details.length]).toEqual([0, 0]);
});

test("without a connection what hangs there stays", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { state, look } = fake();
  state.fail = true;
  await look({ id: "chanler", window: [0.4, 0.3, 0.7, 0.4], pixels: 4000 });
  expect(state.alive).toBe(0);
  expect(state.files).toBe(1); // not again and again
});
