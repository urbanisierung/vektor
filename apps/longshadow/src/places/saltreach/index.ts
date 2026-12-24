/** Saltreach: see crates/longshadow/src/places/saltreach.rs. */
import type { Batch, Engine } from "@vektor/engine";
import {
  awake,
  Flag,
  flag,
  HELD_STRIDE,
  PartKind,
  Place,
  THING_STRIDE,
  THINGS_AT,
  type Valley,
} from "@vektor/longshadow-wasm";
import type { Sim, V3 } from "@vektor/shell";
import type { Part } from "../../game";
import { materialOf, type Piece, piecesOf, Site, Stock } from "../kit";
import { drawHouse } from "../kit/house";
import { createMoving } from "../kit/moving";
import { drawProp } from "../kit/props";
import { STUFFS } from "../kit/stuffs";
import { thingMatrix } from "../matrix";
import { breaker, motes } from "./sea";
import * as things from "./things";
import { flight, lighthouse } from "./tower";
import * as wreck from "./wreck";

/** Mirrors `look` in crates/longshadow/src/places/saltreach.rs. */
const Look = {
  wave: 40,
  hatch: 41,
  mirror: 42,
  windlass: 43,
  lift: 44,
  draught: 45,
  vane: 46,
  oldMirror: 47,
} as const;
const Own = {
  mast: 0,
  tower: 1,
  flight: 2,
  fore: 3,
  aft: 4,
  nest: 6,
  flagstaff: 7,
  upturned: 8,
  nets: 9,
  anchor: 10,
  stump: 11,
  pen: 12,
  thing: 13,
  crate: 14,
  extra: 15,
} as const;
/** `TAKEN` and `PLACED` in saltreach.rs. */
const TAKEN = 180;
const PLACED = 184;

const OWN: Readonly<Record<number, (site: Site, piece: Piece) => void>> = {
  [Own.mast]: wreck.mast,
  [Own.tower]: lighthouse,
  [Own.flight]: flight,
  [Own.fore]: wreck.fore,
  [Own.aft]: wreck.aft,
  [Own.nest]: wreck.nest,
  [Own.flagstaff]: things.flagstaff,
  [Own.upturned]: things.upturned,
  [Own.nets]: things.nets,
  [Own.anchor]: things.anchor,
  [Own.stump]: things.stump,
  [Own.pen]: things.pen,
  // Those with `style >> 4` 0 hold the lens, and are drawn apart.
  [Own.crate]: wreck.chest,
  [Own.extra]: (site, piece) => (piece.style >> 4 === 2 ? wreck.house : things.extra)(site, piece),
};

const at16 = (x: number, y: number, z: number, yaw = 0) => {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1]);
};

export function createSaltreach(engine: Engine, sim: Sim, valley: Valley): Part {
  const pieces = piecesOf(valley, Place.saltreach);
  const site = new Site(engine, [215, 30, 840], STUFFS, 230);
  /** One thing of its own, so that it can be hidden or moved. */
  const single = (name: string, stock: Stock, matrix: Float32Array<ArrayBuffer>, far = 90) => {
    const transforms = engine.createTransforms(1);
    transforms.write(matrix);
    const batch: Batch = engine.addBatch({
      mesh: engine.addMesh(stock.build()),
      material: materialOf(engine, name, STUFFS),
      transforms,
      instances: new Uint32Array([0]),
      far,
    });
    return { batch, transforms };
  };

  const keep: { batch: Batch; shown: () => boolean }[] = [];
  const tables: Piece[] = [];
  let tower: Piece | undefined;
  for (const piece of pieces) {
    const what = piece.style & 15;
    if (piece.kind === PartKind.house) drawHouse(site, piece);
    else if (piece.kind !== PartKind.own) drawProp(site, piece);
    else if (what === Own.thing) {
      const i = piece.style >> 4;
      const which = i & 3;
      const { name, stock } = things.keepsake(which);
      const { batch } = single(name, stock, at16(...piece.at, piece.yaw), 50);
      if (i >= 4) {
        keep.push({ batch, shown: () => flag(sim, PLACED + which) });
        tables.push(piece);
      } else keep.push({ batch, shown: () => !flag(sim, TAKEN + which) });
    } else if (what === Own.crate && piece.style >> 4 === 0) {
      wreck.lensCrate(site, piece);
      const { batch } = single(
        "sea",
        lens(0.22),
        at16(piece.at[0], piece.at[1] + 0.66, piece.at[2]),
        60,
      );
      keep.push({ batch, shown: () => !flag(sim, Flag.LENS) });
    } else {
      if (what === Own.tower) tower = piece;
      OWN[what]?.(site, piece);
    }
  }
  // The dust on the cabin table.
  for (const piece of tables) {
    const t = wreck.tool(site, { ...piece, at: [0, 0, 0], yaw: 0 }, "linen", 0.6);
    t.stock.stand([0, 0, 0], 0);
    things.dust(t, piece.at[0], piece.at[1] + 0.004, piece.at[2], (piece.style >> 4) & 3);
  }
  // The lens in its place, and the light going out over the valley.
  const lamp: V3 = [tower!.at[0], tower!.at[1] + tower!.size[1] + 0.55, tower!.at[2]];
  const set = [
    single("sea", lens(0.55), at16(...lamp), 900),
    single("beam", lens(0.34), at16(...lamp), 2000),
  ];
  for (const { batch } of set) keep.push({ batch, shown: () => flag(sim, Flag.LIGHTHOUSE) });

  const moving = createMoving(
    engine,
    sim,
    valley,
    STUFFS,
    {
      [Look.hatch]: things.cargo,
      [Look.mirror]: things.looking,
      [Look.windlass]: things.windlass,
      [Look.lift]: things.pallet,
      [Look.vane]: things.vane,
      [Look.oldMirror]: things.looking,
    },
    230,
  );

  const { held } = valley;
  const waves: number[] = [];
  const moveds = new Float32Array(16);
  let draught: { i: number; air: ReturnType<typeof single>; base: V3 } | undefined;
  let mirror: number | undefined;
  for (let i = 0; i * HELD_STRIDE < held.length; i++) {
    const look = held[i * HELD_STRIDE + 8]!;
    const [x, y, z, w, h, d] = [1, 2, 3, 5, 6, 7].map((k) => held[i * HELD_STRIDE + k]!) as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    if (look === Look.wave) {
      // The sea stands in the site's own meshes; only its spray moves.
      const piece = { kind: 0, at: [x, y, z] as V3, yaw: 0, size: [w, h, d] as V3, style: 0 };
      breaker(
        wreck.tool(site, piece, "sea", 1).stock,
        wreck.tool(site, piece, "linen", 0.6).stock,
        w,
        i + 3,
      );
      waves.push(i);
    } else if (look === Look.draught) {
      const stock = new Stock();
      motes(stock, [w, h, d], 5);
      draught = { i, air: single("linen", stock, at16(x, y, z), 200), base: [x, y, z] };
    } else if (look === Look.mirror) mirror = i;
  }

  site.finish();

  // The beam of the mirror in the hold, a shaft one metre long that is stretched.
  const shaft = new Stock();
  shaft.beam([0, 0, 0], [0, 0, -1], 0.07, 0.07, 1, 0);
  const beam = single("beam", shaft, at16(0, -50, 0), 60);
  const windlassAt = moving.things.find((i) => held[i * HELD_STRIDE + 8] === Look.windlass)!;
  const ray = new Float32Array(16);

  return {
    update(dt, time) {
      moving.update();
      for (const { batch, shown } of keep) batch.visible = shown();
      // Running water throws spray off its lip.
      for (const i of waves) {
        if (!awake(sim, i)) continue;
        const [x, y, z, w] = [1, 2, 3, 5].map((k) => held[i * HELD_STRIDE + k]!) as [
          number,
          number,
          number,
          number,
        ];
        const along = x + Math.sin(time * 31 + i) * w * 0.45;
        engine.effects.emit(2, along, y + 0.8, z - 1, 0, 0.8, -3, 70 * dt);
        engine.effects.emit(2, 2 * x - along, y - 0.9, z - 1.1, 0, 0.3, -2, 50 * dt);
      }
      if (draught && awake(sim, draught.i)) {
        const [x, y, z] = draught.base;
        draught.air.transforms.write(at16(x, y + ((time * 3) % 5), z));
      }
      if (mirror !== undefined) {
        const lit = awake(sim, mirror);
        beam.batch.visible = lit;
        if (lit) {
          thingMatrix(moveds, 0, sim.floats, THINGS_AT + mirror * THING_STRIDE);
          aim(ray, moveds, valley, mirror, windlassAt);
          beam.transforms.write(ray);
        }
      }
    },
  };
}

/** A thick glass, ringed like a lighthouse's. */
function lens(r: number): Stock {
  const stock = new Stock();
  const profile: [number, number][] = [[-r, 0]];
  for (let i = 1; i < 12; i++) {
    const a = -Math.PI / 2 + (i / 12) * Math.PI;
    profile.push([Math.sin(a) * r, Math.cos(a) * r * (i % 2 ? 0.92 : 1.06)]);
  }
  profile.push([r, 0]);
  stock.lathe([0, 0, 0], profile, 16, 1);
  return stock;
}

/** How far from `p` going `d` to the face at `low` or `high`. */
const wall = (p: number, d: number, low: number, high: number): number =>
  d > 1e-3 ? (high - p) / d : d < -1e-3 ? (low - p) / d : 99;

/**
 * The matrix of the shaft out of the mirror: along its -z, raised by its pitch. It ends at the windlass when it
 * points there, else at the bulkhead.
 */
function aim(
  out: Float32Array,
  m: Float32Array,
  valley: Valley,
  mirror: number,
  windlass: number,
): void {
  const at = (i: number, k: number): number => valley.held[i * HELD_STRIDE + k]!;
  // travel.x of the mirror is its pitch; the page is not told, so it is taken from the line to the windlass.
  const to = [1, 2, 3].map((k) => at(windlass, k) - at(mirror, k)) as [number, number, number];
  const flatTo = Math.hypot(to[0], to[2]);
  const pitch = Math.atan2(to[1], flatTo);
  const [fx, fz] = [-m[8]!, -m[10]!];
  const dir = [fx * Math.cos(pitch), Math.sin(pitch), fz * Math.cos(pitch)];
  const hits = (fx * to[0] + fz * to[2]) / flatTo > 0.985;
  // Else the first board of the hold stops it: bulkheads and sides, from the wreck's middle.
  const inside = Math.min(
    wall(m[12]! - 300, dir[0]!, 0.15, 11.85),
    wall(m[14]! - 893, dir[2]!, -2.6, 3),
  );
  const long = hits ? Math.hypot(...to) : Math.max(0.3, inside);
  const side = [-fz, 0, fx];
  const up = [
    side[1]! * -dir[2]! - side[2]! * -dir[1]!,
    side[2]! * -dir[0]! - side[0]! * -dir[2]!,
    side[0]! * -dir[1]! - side[1]! * -dir[0]!,
  ];
  out.set([
    side[0]!,
    0,
    side[2]!,
    0,
    up[0]!,
    up[1]!,
    up[2]!,
    0,
    -dir[0]! * long,
    -dir[1]! * long,
    -dir[2]! * long,
    0,
    m[12]!,
    m[13]!,
    m[14]!,
    1,
  ]);
}
