/** The materials of the old town, and small helpers for its shapes. */
import type { MaterialId } from "@vektor/engine";
import { add, scale, type V3 } from "@vektor/shell";
import { ball } from "../../look/forms";
import { type Kit, type Model, random } from "../../look/kit";

export interface Stock {
  readonly tiles: readonly MaterialId[];
  readonly farTiles: readonly MaterialId[];
  readonly plasters: readonly MaterialId[];
  readonly brick: MaterialId;
  readonly soot: MaterialId;
  readonly sandstone: MaterialId;
  /** Edges that are stood on. */
  readonly pale: MaterialId;
  readonly mortar: MaterialId;
  readonly pots: MaterialId;
  readonly zinc: MaterialId;
  readonly iron: MaterialId;
  readonly copper: MaterialId;
  readonly beam: MaterialId;
  readonly boards: MaterialId;
  readonly moss: MaterialId;
  readonly rope: MaterialId;
  readonly pane: MaterialId;
  readonly dim: MaterialId;
  readonly ember: MaterialId;
  readonly shutters: readonly MaterialId[];
}

export function createStock({ stuff }: Kit): Stock {
  const { of } = stuff;
  const wood = (colour: number) => of("board", colour);
  return {
    tiles: [0xc47c5a, 0xb56a4c, 0xcf9470, 0x9f5a45, 0xb89078, 0x8c6a5c].map((c) => of("clay", c)),
    farTiles: [0xb5654a, 0xa85a44].map((c) => of("clay", c)),
    plasters: [0xf2dcae, 0xeabc88, 0xf2e8d4, 0xe2ac90, 0xccd0b8].map((c) =>
      of("clay", c, { tiling: 0.13 }),
    ),
    brick: of("brick", 0xc79678),
    soot: of("brick", 0x7a5f54),
    sandstone: of("clay", 0xdcc096, { tiling: 0.22 }),
    pale: of("clay", 0xf6e4c0, { tiling: 0.22 }),
    mortar: of("limestone", 0xcbbfa8, { tiling: 0.4 }),
    pots: of("clay", 0xd98a5e),
    zinc: of("metal", 0xb4c0c4, { metallic: 0.55 }),
    iron: of("metal", 0x34322f, { metallic: 0.5 }),
    copper: of("metal", 0x7fb09a, { metallic: 0.2 }),
    beam: wood(0x8a6446),
    boards: wood(0xe0c094),
    moss: of("clay", 0x7d8638, { tiling: 0.7 }),
    rope: of("cloth", 0xe2cfa4, { tiling: 2 }),
    pane: stuff.glow(2.6, 1.25, 0.42),
    dim: stuff.glow(1.1, 0.5, 0.18),
    ember: stuff.glow(1.5, 0.42, 0.1),
    shutters: [0x5f8a7c, 0x54708c, 0x8c4a3c].map(wood),
  };
}

/** A flat cushion of moss. */
export function moss(model: Model, s: Stock, at: V3, r: number, seed: number): void {
  const luck = random(seed);
  const n = 2 + Math.floor(luck() * 3);
  for (let i = 0; i < n; i++) {
    const a = luck() * 6.28;
    const k = r * (0.45 + 0.5 * luck());
    const [p, q] = [luck() * 6, luck() * 6];
    ball(
      model.round(s.moss),
      add(at, [Math.cos(a) * r * 0.6, 0, Math.sin(a) * r * 0.6]),
      [k, k * 0.42, k * 0.9],
      9,
      1,
      (v) => scale(v, 1 + 0.16 * Math.sin(v[0] * 17 + p) * Math.cos(v[2] * 19 + q)),
    );
  }
}

/** A window in a wall that faces the camera; `at` is the middle of its sill, on the wall. */
export function window(
  model: Model,
  s: Stock,
  [x, y, z]: V3,
  w: number,
  h: number,
  {
    lit = true,
    shutters = -1,
    stone = true,
  }: { lit?: boolean; shutters?: number; stone?: boolean } = {},
): void {
  const frame = model.flat(s.boards);
  const surround = model.flat(stone ? s.sandstone : s.beam);
  const cy = y + h / 2;
  if (lit) {
    // Curtains, drawn aside.
    const cloth = model.flat(s.dim);
    for (const k of [-1, 1])
      cloth.prism(
        [
          [k * w * 0.5, 0],
          [k * w * 0.36, 0],
          [k * w * 0.33, h * 0.35],
          [k * w * 0.12, h * 0.96],
          [k * w * 0.5, h * 0.96],
        ],
        [x, y, z + 0.035],
        [1, 0, 0],
        [0, 1, 0],
        0.005,
      );
  }
  model.flat(lit ? s.pane : s.dim).box([x, cy, z + 0.02], [w / 2, h / 2, 0.01]);
  for (const k of [-1, 1]) {
    surround.box([x + k * (w / 2 + 0.14), cy, z + 0.1], [0.15, h / 2 + 0.05, 0.13], 0.02);
    frame.box([x + k * (w / 2 - 0.07), cy, z + 0.09], [0.07, h / 2, 0.06], 0.015);
    frame.box([x, cy + k * (h / 2 - 0.07), z + 0.09], [w / 2, 0.07, 0.06], 0.015);
  }
  frame.box([x, cy, z + 0.1], [0.06, h / 2, 0.07], 0.015);
  for (const k of [0.36, 0.68]) frame.box([x, y + h * k, z + 0.08], [w / 2, 0.035, 0.05]);
  surround.box([x, y + h + 0.17, z + 0.12], [w / 2 + 0.36, 0.17, 0.17], 0.03);
  model.flat(s.pale).box([x, y - 0.12, z + 0.2], [w / 2 + 0.4, 0.12, 0.28], 0.04);
  if (shutters < 0) return;
  for (const k of [-1, 1]) {
    const leaf = model.flat(s.shutters[shutters]!);
    const cx = x + k * (w / 2 + 0.3 + w * 0.25);
    leaf.box([cx, cy, z + 0.12], [w * 0.25, h / 2, 0.05], 0.02);
    for (let i = 0; i < 9; i++)
      leaf.box([cx, y + h * (0.08 + i * 0.105), z + 0.18], [w * 0.2, 0.05, 0.03]);
  }
}
