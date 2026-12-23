/** Held water: hard and clear as long as it lies in shade, white threads and spray when the light lets it run. */
import type { Engine } from "@vektor/engine";
import { awake, HELD_STRIDE, type Valley } from "@vektor/longshadow-wasm";
import type { Sim, V3 } from "@vektor/shell";
import { materialOf, Stock } from "../kit";
import { STUFFS } from "../kit/stuffs";

interface Shape {
  /** While it is held. */
  still: [string, Stock][];
  /** While it runs. */
  runs: [string, Stock][];
}

let seed = 7;
const luck = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** A closed skin with vertical flutes round a box of `w` x `h` x `d`, like water that stopped in folds. */
function fluted(stock: Stock, [w, h, d]: V3, swell: number): void {
  const [round, up] = [40, Math.max(3, Math.round(h * 5))];
  const rows = Array.from({ length: up + 1 }, (_, j) => {
    const y = -h / 2 + (j / up) * h;
    return Array.from({ length: round + 1 }, (__, i): V3 => {
      const a = ((i % round) / round) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      // Between a box and an ellipse.
      const k = 1 / Math.max(Math.abs(c), Math.abs(s)) ** 0.7;
      const fold = 1 + swell * Math.sin(a * 9 + y * 1.7) + swell * 0.6 * Math.sin(a * 4 - y * 5);
      return [c * k * fold * (w / 2), y, -s * k * fold * (d / 2)];
    });
  });
  stock.grid(rows, (j, i) => [i / 8, j / 5]);
  const [top, bottom] = [rows[up]!, rows[0]!];
  for (let i = 0; i < round; i++) {
    stock.face(
      [top[i]!, top[i + 1]!, [0, h / 2 + 0.03, 0]],
      [
        [0, 0],
        [1, 0],
        [0, 1],
      ],
    );
    stock.face(
      [bottom[i + 1]!, bottom[i]!, [0, -h / 2, 0]],
      [
        [0, 0],
        [1, 0],
        [0, 1],
      ],
    );
  }
}

/** A drop that hangs in the air. */
function drop(stock: Stock, at: V3, r: number): void {
  stock.lathe(
    at,
    [
      [-r, 0],
      [-r * 0.6, r * 0.8],
      [0, r],
      [r * 0.8, r * 0.55],
      [r * 1.9, 0],
    ],
    7,
    1,
  );
}

/** Thin white threads from top to bottom. */
function threads(stock: Stock, [w, h, d]: V3, count: number): void {
  for (let i = 0; i < count; i++) {
    const [x, z] = [(luck() - 0.5) * w * 0.9, (luck() - 0.5) * d * 0.9];
    let y = h / 2;
    while (y > -h / 2) {
      const long = 0.15 + luck() * 0.5;
      const low = Math.max(-h / 2, y - long);
      stock.beam([x, y, z], [x + (luck() - 0.5) * 0.04, low, z], 0.018, 0.018, 1, 0);
      y = low - 0.08 - luck() * 0.3;
    }
  }
}

/** Falls of every shape: a sheet, a column, a spout. */
function fall(size: V3, frozen: number): Shape {
  const [w, h, d] = size;
  const [skin, drops, spray] = [new Stock(), new Stock(), new Stock()];
  fluted(skin, [w * 0.92, h, d * 0.92], 0.09);
  for (let i = 0; i < frozen; i++) {
    const a = luck() * 6.3;
    drop(
      drops,
      [Math.cos(a) * w * 0.62, (luck() - 0.5) * h, Math.sin(a) * d * 0.55],
      0.02 + luck() * 0.035,
    );
  }
  threads(spray, size, Math.round((w + d) * 12));
  return {
    still: [
      ["water", skin],
      ["water", drops],
    ],
    runs: [["linen", spray]],
  };
}

/** Where a fish went up: a crown of water, and the fish gone. */
function splash([w, h, d]: V3): Shape {
  const [skin, foam, spray] = [new Stock(), new Stock(), new Stock()];
  // A flat top one can trust, a little over the water.
  skin.lathe(
    [0, 0, 0],
    [
      [-h / 2, w * 0.36],
      [0, w * 0.44],
      [h / 2 - 0.05, w * 0.53],
      [h / 2, w * 0.45],
      [h / 2 - 0.01, 0],
    ],
    18,
    1,
  );
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2;
    const at = (r: number, y: number): V3 => [Math.cos(a) * r * w, y, Math.sin(a) * r * d];
    skin.beam(at(0.5, h / 2 - 0.08), at(0.62, h / 2 + 0.1 + luck() * 0.16), 0.07, 0.07, 1, 0.02);
    drop(skin, at(0.66, h / 2 + 0.3 + luck() * 0.25), 0.03 + luck() * 0.02);
    foam.beam(at(0.52, h / 2 - 0.04), at(0.52, h / 2), 0.2, 0.03, 1, 0);
  }
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 20; k++) {
      const on = (n: number): V3 => {
        const a = (n / 20) * Math.PI * 2;
        return [Math.cos(a) * (0.35 + i * 0.3) * w, -0.08, Math.sin(a) * (0.35 + i * 0.3) * d];
      };
      spray.beam(on(k), on(k + 1), 0.03, 0.012, 1, 0);
    }
  return {
    still: [
      ["water", skin],
      ["linen", foam],
    ],
    runs: [["water", spray]],
  };
}

/** The culvert's stream: a long low body of water on the ground. */
function stream([w, h, d]: V3): Shape {
  const [skin, spray] = [new Stock(), new Stock()];
  const rows = Array.from({ length: 13 }, (_, j) =>
    Array.from({ length: 25 }, (__, i): V3 => {
      const [u, v] = [i / 24, j / 12];
      const crown = Math.sin(v * Math.PI);
      const wave = Math.sin(u * 23 + v * 4) * 0.035 + Math.sin(u * 9 - v * 11) * 0.03;
      return [(u - 0.5) * w, -h / 2 + crown * (h * 0.85 + wave), (0.5 - v) * d];
    }),
  );
  skin.grid(rows, (j, i) => [i / 8, j / 4]);
  for (let i = 0; i < 40; i++) {
    const [x, z] = [(luck() - 0.5) * w * 0.9, (luck() - 0.5) * d * 0.8];
    spray.beam(
      [x, -h / 2 + 0.06, z],
      [x - 0.15 - luck() * 0.3, -h / 2 + 0.05, z],
      0.03,
      0.01,
      1,
      0,
    );
  }
  return {
    still: [["water", skin]],
    runs: [
      ["water", skin],
      ["linen", spray],
    ],
  };
}

export type WaterKind = "sheet" | "splash" | "stream";

export function createWater(
  engine: Engine,
  sim: Sim,
  valley: Pick<Valley, "held">,
  looks: Readonly<Record<number, WaterKind>>,
): { update(dt: number, time: number): void } {
  const { held } = valley;
  const falls: { i: number; at: V3; size: V3 }[] = [];
  for (let i = 0; i * HELD_STRIDE < held.length; i++) {
    const [, x, y, z, , w, h, d, look] = held.subarray(
      i * HELD_STRIDE,
      (i + 1) * HELD_STRIDE,
    ) as unknown as number[];
    if (Object.hasOwn(looks, look!)) falls.push({ i, at: [x!, y!, z!], size: [w!, h!, d!] });
  }
  // Two places each: the still shape and the running one.
  const transforms = engine.createTransforms(falls.length * 2);
  const matrices = new Float32Array(falls.length * 32);
  // Falls of one shape and size share their meshes.
  const shapes = new Map<string, number[]>();
  for (const [n, { i, size }] of falls.entries()) {
    const key = `${looks[held[i * HELD_STRIDE + 8]!]!} ${size.join()}`;
    shapes.set(key, [...(shapes.get(key) ?? []), n]);
  }
  for (const same of shapes.values()) {
    const { i, size } = falls[same[0]!]!;
    const kind = looks[held[i * HELD_STRIDE + 8]!]!;
    const shape =
      kind === "splash" ? splash(size) : kind === "stream" ? stream(size) : fall(size, 24);
    for (const [slot, parts] of [shape.still, shape.runs].entries()) {
      const stocks = new Map<string, Stock>();
      // One mesh a material.
      for (const [name, part] of parts) {
        const stock = stocks.get(name);
        if (stock) stock.mesh(part.build());
        else stocks.set(name, part);
      }
      for (const [name, stock] of stocks)
        engine.addBatch({
          mesh: engine.addMesh(stock.build()),
          material: materialOf(engine, name, STUFFS),
          transforms,
          instances: Uint32Array.from(same, (n) => n * 2 + slot),
          far: 170,
        });
    }
  }
  return {
    update(dt, time) {
      matrices.fill(0);
      for (let n = 0; n < falls.length; n++) {
        const { i, at, size } = falls[n]!;
        const runs = awake(sim, i);
        const o = n * 32 + (runs ? 16 : 0);
        const shake = runs ? 1 + 0.05 * Math.sin(time * 31 + n) : 1;
        matrices[o] = matrices[o + 10] = shake;
        matrices[o + 5] = matrices[o + 15] = 1;
        matrices[o + 12] = at[0];
        matrices[o + 13] = at[1] - (runs ? (time * 1.7 + n) % 0.14 : 0);
        matrices[o + 14] = at[2];
        if (!runs) continue;
        // Spray where it lands, and some on the way.
        engine.effects.emit(2, at[0], at[1] - size[1] / 2 + 0.1, at[2], 0, 0.8, 0, 40 * dt);
        const y = at[1] + size[1] / 2 - ((time * 5 + n) % size[1]);
        engine.effects.emit(2, at[0], y, at[2], 0, -1.5, 0, 25 * dt);
      }
      transforms.write(matrices);
    },
  };
}
