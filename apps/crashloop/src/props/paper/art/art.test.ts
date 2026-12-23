import { PACKS } from "@vektor/incidents/packs";
import { describe, expect, it, vi } from "vite-plus/test";
import { seeded } from "../../random";
import type { Ctx } from "../../types";
import { artFor } from "./index";
import { sheetOf } from "./kit";

/** What was written, and how high the type was in millimetres. */
const written: { text: string; size: number }[] = [];
let scale = 1;

vi.mock("../hand", () => ({
  write: (_c: unknown, text: string, o: { size: number }) =>
    written.push({ text, size: o.size / 0.7 }),
}));
vi.mock("./stitch", async (original) => ({
  ...(await original<object>()),
  stitched: (_c: unknown, _r: unknown, text: string, _x: number, _y: number, d: number) =>
    written.push({ text, size: 10 * d }),
}));

/** A canvas that draws nothing and remembers the words and their scale. */
function canvas(): Ctx {
  const stack: number[] = [];
  const gradient = { addColorStop() {} };
  const own: Record<string, unknown> = {
    save: () => stack.push(scale),
    restore: () => (scale = stack.pop() ?? 1),
    scale: (x: number) => (scale *= Math.abs(x)),
    measureText: (t: string) => ({ width: t.length * 55 }),
    fillText: (text: string) => written.push({ text, size: scale * 100 }),
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
  };
  return new Proxy(own, {
    get: (t, k: string) => (k in t ? t[k] : () => {}),
    set: () => true,
  }) as unknown as Ctx;
}

const props = PACKS.flatMap((pack) => [
  ...(pack.props ?? []),
  ...pack.incidents.flatMap((i) => [
    ...(i.props ?? []),
    ...i.problems.flatMap((p) => p.props ?? []),
  ]),
]);
const printed = props.filter((p) => ["poster", "sticker", "mug"].includes(p.kind));
const boards = props.filter(
  (p) => ["whiteboard", "sign", "screen", "letter"].includes(p.kind) && p.picture,
);
/** Ticks and rockets are drawn, not typed; a calendar needs no colons. */
const squash = (text: string): string => text.replace(/[\s:✓🚀]/gu, "");
/** The landing pad's letter is painted as bars. */
const PAINTED: Readonly<Record<string, string>> = { "rooftop-chad-helipad": "H" };

describe("art", () => {
  it.each(printed.map((p) => [p.id, p] as const))("%s has its own, with all words", (id, prop) => {
    const art = artFor(id);
    expect(art?.paint).toBeDefined();
    written.length = 0;
    scale = 1;
    art!.paint!(sheetOf(canvas(), seeded(id), prop.text ?? "", art!.width, art!.height));
    const all = squash(written.map((w) => w.text).join(""));
    for (const word of (prop.text ?? "").split(/\s+/))
      if (PAINTED[id] !== word) expect(all).toContain(squash(word));
    // Small print stays readable: capitals of 9 mm on a poster of 420 mm.
    if (prop.kind !== "poster" || art!.width !== 420) return;
    const words = squash(prop.text ?? "");
    for (const w of written)
      // Short strings are the labels of figures and seals.
      if (w.text.length > 4 && words.includes(squash(w.text)))
        expect(w.size, w.text).toBeGreaterThanOrEqual(13);
  });
  it("has a scene for every picture on a board", () => {
    for (const p of boards) expect(artFor(p.id)?.scene, p.id).toBeDefined();
  });
});
