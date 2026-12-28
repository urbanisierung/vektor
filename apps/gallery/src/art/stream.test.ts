import type { Engine, MaterialId, Picture, Tier } from "@vektor/engine";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { SHEETS } from "./sizes";
import { createStream } from "./stream";

const HERE = 0;
const always = (): boolean => true;
let failing = "";

/** An engine that only keeps which picture each material shows. */
function fake(tier: Tier, lean = false) {
  const shown = new Map<MaterialId, Picture | null>();
  let texels = 0;
  let most = 0;
  const engine = {
    context: {
      quality: { tier, lean },
      device: { queue: { onSubmittedWorkDone: async () => {} } },
    },
    createPicture(width: number, height: number) {
      texels += width * height;
      most = Math.max(most, texels);
      return { width, height, update() {}, destroy: () => void (texels -= width * height) };
    },
    setPicture: (m: MaterialId, p: Picture | null) => void shown.set(m, p),
  } as unknown as Engine;
  return {
    stream: createStream(engine),
    /** Width of what the first tile of a work shows. */
    width: (material: number) => shown.get(material as MaterialId)?.width,
    texels: () => texels,
    most: () => most,
  };
}

beforeEach(() => {
  failing = "";
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (url: string) => ({ ok: true, blob: async () => url }));
  vi.stubGlobal("createImageBitmap", async (url: string, resize?: ImageBitmapOptions) => {
    if (failing && url.endsWith(failing)) throw new Error("cannot be decoded");
    const [, id, tile] = /art\/(.+?)(-\d+)?\.avif$/.exec(url)!;
    const [width, height] = tile ? SHEETS[id!]!.sharp : SHEETS[id!]!.small;
    return {
      width: resize?.resizeWidth ?? width,
      height: resize?.resizeHeight ?? height,
      close() {},
    };
  });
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
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Faked = ReturnType<typeof fake>;
const hang = async ({ stream }: Faked, id: string, first: number, x: number): Promise<void> => {
  const [cols, rows] = SHEETS[id]!.grid;
  const materials = Array.from({ length: cols * rows }, (_, i) => (first + i) as MaterialId);
  await stream.hang(id, materials, [x, 1.6, 0], HERE);
};
/** A few seconds beside the works. */
const stay = async ({ stream }: Faked, x: number, focus?: string): Promise<void> => {
  for (let i = 0; i < 20; i++) {
    stream.update(0.2, x, 1.5, always, focus);
    await new Promise((done) => setTimeout(done));
  }
};

const FLAT = ["chanler", "cotopaxi", "moran-canyon", "aurora", "mimosa", "kajikazawa"];
const TIERS: readonly Tier[] = ["phone", "low", "medium", "high", "ultra"];
test.each(TIERS.flatMap((tier) => FLAT.map((id) => [tier, id] as const)))(
  "%s: whoever stands before %s sees it sharp",
  async (tier, id) => {
    const it = fake(tier);
    await hang(it, id, 0, 0);
    await stay(it, 0);
    expect(it.width(0)).toBe(SHEETS[id]!.sharp[0]);
  },
);

test("where the engine keeps half, the sharp tile is decoded at half", async () => {
  const it = fake("phone", true);
  await hang(it, "chanler", 0, 0);
  await stay(it, 0);
  expect(it.width(0)).toBe(SHEETS["chanler"]!.sharp[0] / 2);
});

test("on a phone one large work is sharp at a time, the nearest", async () => {
  const it = fake("phone");
  await hang(it, "chanler", 0, 0);
  await hang(it, "kanab", 1, 6);
  const small = it.texels();
  await stay(it, 0);
  await stay(it, 6);
  expect(it.width(1)).toBe(SHEETS["kanab"]!.sharp[0]);
  expect(it.width(0)).toBeLessThan(400);
  const [w, h] = SHEETS["kanab"]!.sharp;
  expect(it.most()).toBeLessThanOrEqual(small + w * h);
});

test("the work that one looks at closely comes before a large neighbour", async () => {
  const it = fake("phone");
  await hang(it, "moran-canyon", 0, 0);
  await hang(it, "valparaiso", 4, 1.6);
  await stay(it, 0.8);
  expect(it.width(0)).toBe(SHEETS["moran-canyon"]!.sharp[0]);
  await stay(it, 0.8, "valparaiso");
  expect(it.width(4)).toBe(SHEETS["valparaiso"]!.sharp[0]);
});

test("a tile that fails gives back the ones before it", async () => {
  const it = fake("high");
  await hang(it, "aurora", 0, 0);
  const small = it.texels();
  failing = "aurora-1.avif";
  await stay(it, 0);
  expect(it.texels()).toBe(small);
  failing = "";
  // It waits five seconds before it tries again.
  for (let i = 0; i < 3; i++) await stay(it, 0);
  expect(it.width(0)).toBe(SHEETS["aurora"]!.sharp[0]);
});
