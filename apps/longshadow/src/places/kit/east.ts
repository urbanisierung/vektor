/** What the eastern places share: their materials, and the held things that are not of a place alone. */
import type { Engine, MeshData } from "@vektor/engine";
import {
  EastLook,
  HELD_STRIDE,
  THING_STRIDE,
  THINGS_AT,
  type Valley,
} from "@vektor/longshadow-wasm";
import type { Sim, V3 } from "@vektor/shell";
import type { Part } from "../../game";
import { thingMatrix } from "../matrix";
import { material, type Stuff } from "./index";
import { boulder, luck } from "./ruin";
import { Stock } from "./stock";

const WHITE = [1, 1, 1] as const;
/** Colours are in the surfaces; tiling is repeats per metre. */
export const EAST: Readonly<Record<string, Stuff>> = {
  crag: { surface: "r_crag", baseColor: [0.62, 0.6, 0.57], roughness: 1, tiling: 1 / 6 },
  ashlar: { surface: "r_ashlar", baseColor: [0.72, 0.69, 0.64], roughness: 1, tiling: 1 / 4 },
  paving: { surface: "r_paving", baseColor: WHITE, roughness: 1, tiling: 1 / 3 },
  red: { surface: "r_red", baseColor: WHITE, roughness: 1, tiling: 1 / 4 },
  rubble: { surface: "r_rubble", baseColor: WHITE, roughness: 1, tiling: 1 / 2 },
  bronze: { surface: "r_bronze", baseColor: WHITE, roughness: 1, metallic: 0.55, tiling: 1 / 1.5 },
  wood: { surface: "r_oldwood", baseColor: [0.75, 0.72, 0.68], roughness: 1 },
  hay: { surface: "r_hay", baseColor: WHITE, roughness: 1, tiling: 1 / 0.8 },
  frost: { surface: "r_frost", baseColor: WHITE, roughness: 1, tiling: 1 / 1.2 },
  ice: { surface: "r_ice", baseColor: WHITE, roughness: 0.6, tiling: 1 / 2.5 },
  linen: { baseColor: [0.62, 0.55, 0.42], roughness: 0.95 },
  iron: { baseColor: [0.06, 0.055, 0.05], roughness: 0.6, metallic: 0.6 },
  gold: { baseColor: [0.75, 0.5, 0.2], roughness: 0.32, metallic: 1 },
  glass: { baseColor: [0.75, 0.82, 0.84], roughness: 0.05, metallic: 0.9 },
};

type Make = (stock: (stuff: string) => Stock, size: V3, seed: number) => void;

const ROCKS = 3;
/** Rocks come in few shapes, stretched to their size; everything else is built to its own. */
const rocky: Readonly<Record<number, string>> = {
  [EastLook.boulder]: "crag",
  [EastLook.heap]: "rubble",
  [EastLook.hanging]: "crag",
  [EastLook.slide]: "crag",
};

const bars = (stock: Stock, size: V3, gap: number, thick: number): void => {
  const [w, h] = [size[0] / 2, size[1] / 2];
  const n = Math.max(2, Math.round(size[0] / gap));
  for (let i = 0; i <= n; i++) stock.box([-w + (2 * w * i) / n, 0, 0], [thick, 2 * h, thick], 1);
  for (const y of [-0.8, 0, 0.8]) stock.box([0, y * h, 0], [2 * w, thick * 1.3, thick * 1.4], 1);
};

/** Boards side by side in a panel whose thinnest side is its thickness, with two battens across. */
function panel(stock: Stock, size: V3, wide = 0.24): void {
  const order = [0, 1, 2].toSorted((a, b) => size[a]! - size[b]!) as [number, number, number];
  const [thin, across, long] = order;
  const n = Math.max(1, Math.round(size[across]! / wide));
  for (let i = 0; i < n; i++) {
    const at = [0, 0, 0];
    const box = [0, 0, 0];
    at[across] = size[across]! * ((i + 0.5) / n - 0.5);
    box[across] = size[across]! / n - 0.012;
    box[thin] = size[thin]! * 0.6;
    box[long] = size[long]! - 0.06 * luck(i, n);
    stock.box(at as unknown as V3, box as unknown as V3, 1);
  }
  for (const s of [-0.36, 0.36]) {
    const at = [0, 0, 0];
    const box = [0, 0, 0];
    at[long] = size[long]! * s;
    box[long] = 0.18;
    box[across] = size[across]! * 0.96;
    box[thin] = size[thin]!;
    stock.box(at as unknown as V3, box as unknown as V3, 1);
  }
}

const teeth = (stock: Stock, radius: number, deep: number, count: number, axis: 0 | 2): void => {
  const spin = (a: number, r: number, along: number): V3 =>
    axis === 0
      ? [along, Math.cos(a) * r, Math.sin(a) * r]
      : [Math.cos(a) * r, Math.sin(a) * r, along];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const b = ((i + 1) / count) * Math.PI * 2;
    stock.beam(spin(a, radius * 0.92, 0), spin(b, radius * 0.92, 0), deep, radius * 0.14, 1.5);
    stock.beam(spin(a, radius * 0.94, 0), spin(a, radius * 1.02, 0), deep * 0.9, radius * 0.1, 1.5);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    stock.beam(spin(a, radius * 0.1, 0), spin(a, radius * 0.9, 0), deep * 0.5, radius * 0.09, 1.5);
  }
  stock.beam(spin(0, 0, -deep), spin(0, 0, deep), radius * 0.24, radius * 0.24, 1.5);
};

const MAKES: Readonly<Record<number, Make>> = {
  [EastLook.slab]: (s, size) => panel(s("wood"), size),
  [EastLook.planks]: (s, size) => panel(s("wood"), size, 0.27),
  [EastLook.cloth]: (s, [w, , d]) => {
    // Hangs through between its corners.
    const rows = Array.from({ length: 13 }, (_, j) =>
      Array.from({ length: 13 }, (_p, i): V3 => {
        const [a, b] = [i / 6 - 1, j / 6 - 1];
        const sag = (1 - a * a) * (1 - b * b) * 0.34 + 0.05 * Math.sin(a * 5 + b * 3);
        return [(a * w) / 2, 0.06 - sag, (b * d) / 2];
      }),
    );
    s("linen").grid(rows.toReversed(), (r, i) => [i, r]);
    s("linen").grid(rows, (r, i) => [i, r]);
  },
  [EastLook.door]: (s, [w, h, d]) => {
    s("bronze").box([0, 0, 0], [w, h, d * 0.6], 1.5, 0.03);
    for (const x of [-0.42, 0, 0.42]) s("bronze").box([x * w, 0, 0], [0.2, h, d], 1.5, 0.03);
    for (const y of [-0.45, -0.15, 0.15, 0.45])
      s("bronze").box([0, y * h, 0], [w, 0.18, d * 0.92], 1.5, 0.03);
    // A dial with one hand at twenty to five on both sides.
    for (const z of [-1, 1]) {
      const at = (a: number, r: number): V3 => [
        Math.sin(a) * r * -z,
        h * 0.1 + Math.cos(a) * r,
        (z * d) / 2,
      ];
      for (let i = 0; i < 24; i++)
        s("gold").beam(
          at((i * Math.PI) / 12, 1.05),
          at(((i + 1) * Math.PI) / 12, 1.05),
          0.07,
          0.07,
          1,
        );
      s("gold").beam(at(0, 0), at((Math.PI * 2 * 4.667) / 12, 0.9), 0.06, 0.1, 1);
    }
  },
  [EastLook.weight]: (s, [w, h, d]) => {
    s("bronze").box([0, 0, 0], [w, h * 0.7, d], 1.5, 0.05);
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        s("bronze").box([x * (w / 2 - 0.1), 0, 0], [0.16, h, d], 1.5, 0.02);
        s("bronze").box([0, 0, z * (d / 2 - 0.1)], [w, h, 0.16], 1.5, 0.02);
        s("iron").beam([x * (w / 2 - 0.15), h / 2, z * (d / 2 - 0.15)], [0, 4.2, 0], 0.05, 0.05, 1);
      }
    s("iron").beam([0, 4.1, 0], [0, 26, 0], 0.07, 0.07, 1);
  },
  [EastLook.ice]: (s, size, seed) => {
    // A curtain of columns, each its own width and length.
    const [w, h, d] = size;
    const n = Math.max(3, Math.round(w / 0.45));
    for (let i = 0; i < n; i++) {
      const x = w * ((i + 0.5) / n - 0.5);
      const r = (w / n) * (0.55 + 0.35 * luck(seed, i));
      const deep = d * (0.35 + 0.15 * luck(seed, i, 1));
      const rows = 7;
      const low = -h / 2 + h * 0.1 * luck(seed, i, 2);
      const ring = (k: number): V3[] => {
        const t = k / rows;
        const fat = 0.72 + 0.28 * Math.sin(t * 9 + i) * 0.5 + 0.25 * t;
        return Array.from({ length: 9 }, (_, q): V3 => {
          const a = (q / 8) * Math.PI * 2;
          const sway = 0.06 * Math.sin(t * 7 + seed + i * 2);
          return [
            x + sway + Math.sin(a) * r * fat,
            low + (h / 2 - low) * t,
            Math.cos(a) * deep * fat,
          ];
        });
      };
      s("ice").grid(
        Array.from({ length: rows + 1 }, (_, k) => ring(k)),
        (r2, q) => [q / 4, r2],
      );
      s("ice").sheet(ring(rows).slice(0, 8), [1, 0, 0], [0, 0, 1], 1);
    }
  },
  [EastLook.wheel]: (s, size) => {
    const axis = size[0] < size[2] ? 0 : 2;
    teeth(
      s("bronze"),
      Math.max(size[1], size[2 - axis]!) / 2,
      Math.min(size[0], size[2]),
      28,
      axis,
    );
  },
  [EastLook.mirror]: (s, [w, h, d]) => {
    s("glass").box([0, 0, 0], [w * 0.92, h * 0.92, d * 0.5], 1, 0.01);
    for (const x of [-1, 1]) s("bronze").box([(x * w) / 2, 0, 0], [0.12, h, d], 1.5, 0.03);
    for (const y of [-1, 1]) s("bronze").box([0, (y * h) / 2, 0], [w, 0.12, d], 1.5, 0.03);
  },
  [EastLook.grate]: (s, size) => bars(s("bronze"), size, 0.42, 0.1),
  [EastLook.milk]: (s, [w, h, d], seed) => {
    // One tongue of milk in the air, thick at its front, with drops that got away.
    const m = s("milk");
    const profile: [number, number][] = [];
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      profile.push([(-Math.cos(a) * h) / 2, (Math.sin(a) * w) / 2 + 0.001]);
    }
    m.lathe([0, 0, 0], profile, 14, 1);
    for (let i = 0; i < 9; i++) {
      const a = luck(seed, i) * 6.28;
      const r = 0.03 + 0.05 * luck(seed, i, 1);
      const at: V3 = [
        Math.sin(a) * w * (0.5 + 0.3 * luck(seed, i, 2)),
        h * (luck(seed, i, 3) - 0.2),
        Math.cos(a) * d * (0.6 + 0.3 * luck(seed, i, 4)),
      ];
      m.lathe(
        at,
        [
          [-r, 0.001],
          [-r * 0.7, r * 0.7],
          [0, r],
          [r * 0.7, r * 0.7],
          [r, 0.001],
        ],
        8,
        1,
      );
    }
  },
  [EastLook.fill]: (s, size) => masonryPile(s("ashlar"), size),
  [EastLook.capstone]: (s, [w, h, d]) => {
    s("ashlar").box([0, 0, 0], [w, h, d], 4, 0.07);
    // The ropes of the hoist.
    for (const x of [-0.35, 0.35]) {
      s("wood").box([x * w, 0, 0], [0.06, h + 0.06, d + 0.06], 1, 0.02);
      s("wood").beam([x * w, h / 2, 0], [0, h / 2 + 2.2, 0], 0.05, 0.05, 1);
    }
  },
};

/** Courses of single stones, as people lay them. */
export function masonryPile(stock: Stock, [w, h, d]: V3, at: V3 = [0, 0, 0]): void {
  const courses = Math.max(1, Math.round(h / 0.42));
  for (let c = 0; c < courses; c++) {
    let x = -w / 2;
    for (let i = 0; x < w / 2 - 0.05; i++) {
      const long = Math.min(w / 2 - x, 0.55 + 0.7 * luck(c, i));
      const out = 0.05 * luck(c, i, 1);
      stock.box(
        [at[0] + x + long / 2, at[1] - h / 2 + ((c + 0.5) * h) / courses, at[2]],
        [long - 0.015, h / courses - 0.012, d - out],
        4,
        0.035,
      );
      x += long;
    }
  }
}

const MILK: Stuff = { baseColor: [0.86, 0.84, 0.78], roughness: 0.25 };

/** Everything held whose look is one of `EastLook`. */
export function createHeld(engine: Engine, sim: Sim, valley: Valley): Part {
  const { held } = valley;
  const things: { i: number; look: number; size: V3 }[] = [];
  for (let i = 0; i * HELD_STRIDE < held.length; i++) {
    const at = i * HELD_STRIDE;
    const look = held[at + 8]!;
    if (look in rocky || look in MAKES)
      things.push({ i, look, size: [held[at + 5]!, held[at + 6]!, held[at + 7]!] });
  }
  const transforms = engine.createTransforms(things.length);
  const matrices = new Float32Array(things.length * 16);
  const batch = (mesh: MeshData, stuff: string, slots: number[], loose = false): void => {
    const own = stuff === "milk" ? MILK : EAST[stuff]!;
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      // A loose rock is a unit cube, stretched to about five metres.
      material: loose
        ? material(engine, `loose ${stuff}`, { ...own, tiling: own.tiling! * 5 })
        : material(engine, `east ${stuff}`, own),
      transforms,
      instances: Uint32Array.from(slots),
    });
  };

  // Rocks: a few shapes for all of them. Their UVs are not used; the surface sticks to each.
  for (const stuff of new Set(Object.values(rocky)))
    for (let shape = 0; shape < ROCKS; shape++) {
      const slots = things.flatMap(({ i, look }, slot) =>
        rocky[look] === stuff && i % ROCKS === shape ? [slot] : [],
      );
      if (slots.length > 0)
        batch(boulder([0.5, 0.5, 0.5], shape * 3 + 1.7, 16), stuff, slots, true);
    }
  // The rest: one mesh for each look and size.
  const kinds = new Map<string, number[]>();
  things.forEach(({ look, size }, slot) => {
    if (look in rocky) return;
    const key = `${look} ${size.map((v) => v.toFixed(2)).join()}`;
    kinds.set(key, [...(kinds.get(key) ?? []), slot]);
  });
  for (const slots of kinds.values()) {
    const { look, size, i } = things[slots[0]!]!;
    const stocks = new Map<string, Stock>();
    MAKES[look]!(
      (stuff) => {
        let stock = stocks.get(stuff);
        if (!stock) stocks.set(stuff, (stock = new Stock()));
        return stock;
      },
      size,
      i,
    );
    for (const [stuff, stock] of stocks) batch(stock.build() as MeshData, stuff, slots);
  }

  return {
    update() {
      for (let slot = 0; slot < things.length; slot++) {
        const { i, look, size } = things[slot]!;
        thingMatrix(matrices, slot * 16, sim.floats, THINGS_AT + i * THING_STRIDE);
        if (look in rocky) for (let c = 0; c < 12; c++) matrices[slot * 16 + c]! *= size[c >> 2]!;
      }
      transforms.write(matrices);
    },
  };
}
