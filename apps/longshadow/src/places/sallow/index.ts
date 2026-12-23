/**
 * Sallow, one second long. Everything here was moving when the clock stopped: linen in a gust, birds that had just gone up,
 * a skipping rope at its highest, and over the roofs the slope. The frost came later, and only grows.
 */
import type { Engine } from "@vektor/engine";
import { PartKind, Place, type Valley } from "@vektor/longshadow-wasm";
import { add, type Sim, scale, type V3 } from "@vektor/shell";
import type { Part } from "../../game";
import { type Piece, piecesOf, Site, type Stuff } from "../kit";
import { EAST, masonryPile } from "../kit/east";
import { drawHouse } from "../kit/house";
import { drawProp } from "../kit/props";
import { type Job, jobFor, rope } from "../kit/props-wood";
import { type Block, blocksOf, type Dress, dress, luck, underground } from "../kit/ruin";
import { STUFFS } from "../kit/stuffs";
import { birds, icicles, leaves, linen, motes, tuft } from "./instant";
import { createLamps } from "./lamps";
import { createRubble } from "./rubble";

/** Roles in crates/longshadow/src/places/sallow.rs; 0 are the houses. */
const Role = {
  house: 0,
  roof: 2,
  floor: 3,
  furniture: 4,
  post: 5,
  oldWall: 6,
  bridge: 7,
  well: 8,
  hay: 9,
  rail: 10,
  rope: 11,
  wash: 12,
  crag: 13,
  barn: 14,
  lamp: 15,
} as const;

/** Colours under rime: paler and bluer, the more the rougher the stuff is. */
const RIME = [0.62, 0.72, 0.84] as const;
const rimed = (stuff: Stuff, much: number): Stuff => ({
  ...stuff,
  baseColor: stuff.baseColor.map((c, i) => c + (RIME[i]! - c) * much) as [number, number, number],
});
const bare = new Set(["glass", "curtain", "cloth"]);
const STUFF: Readonly<Record<string, Stuff>> = {
  ...Object.fromEntries(
    Object.entries(STUFFS).map(([name, stuff]) => [
      name,
      bare.has(name) ? stuff : rimed(stuff, name === "slate" || name === "thatch" ? 0.36 : 0.2),
    ]),
  ),
  crag: rimed(EAST.crag!, 0.12),
  hay: rimed(EAST.hay!, 0.12),
  // Rime itself, on everything that looks up, and what hangs from the eaves.
  rime: { surface: "r_frost", baseColor: [0.78, 0.88, 1], roughness: 0.9, tiling: 1 / 1.2 },
  icicle: { baseColor: [0.5, 0.64, 0.76], roughness: 0.12 },
  feather: { baseColor: [0.05, 0.05, 0.055], roughness: 0.7 },
};

const DRESS: Readonly<Record<number, Dress>> = {
  [Role.house]: { as: "nothing" },
  [Role.roof]: { as: "nothing" },
  [Role.floor]: { as: "nothing" },
  [Role.furniture]: { as: "nothing" },
  [Role.post]: { as: "timber", stuff: "timber" },
  [Role.oldWall]: { as: "nothing" },
  [Role.bridge]: { as: "nothing" },
  [Role.well]: { as: "nothing" },
  [Role.hay]: { as: "masonry", stuff: "hay", round: 0.4, rough: 0.16, cell: 0.3 },
  [Role.rail]: { as: "nothing" },
  [Role.rope]: { as: "nothing" },
  [Role.wash]: { as: "nothing" },
  [Role.crag]: { as: "rock", stuff: "crag" },
  [Role.barn]: { as: "boards", stuff: "planks" },
  [Role.lamp]: { as: "nothing" },
};

const STONE = 0;

/** Stones in courses in the block's own directions; both levels. */
function laid(site: Site, block: Block, yaw: number): void {
  const [w, h, d] = block.half;
  masonryPile(site.stock("rubbleStone").stand(block.at, yaw), [2 * w, 2 * h, 2 * d]);
  site
    .stock("rubbleStone", "far")
    .stand(block.at, yaw)
    .box([0, 0, 0], [2 * w, 2 * h, 2 * d], 2.4);
}

const yawOf = (block: Block): number => {
  const [x, , z] = block.turn([0, 0, 1]);
  return Math.atan2(x, z);
};

/** The prop that a box of furniture stands for, by the order in the simulation. */
const FURNITURE = [
  "bed",
  "stove",
  "table",
  "desk",
  "bench",
  "bench",
  "table",
  "workbench",
  "cart",
] as const;

function furnish(site: Site, blocks: readonly Block[]): void {
  blocks.forEach((block, i) => {
    const what = FURNITURE[i];
    const [w, h, d] = block.half.map((v) => 2 * v) as [number, number, number];
    const at: V3 = [block.at[0], block.at[1] - h / 2, block.at[2]];
    const yaw = yawOf(block);
    // Props are long along x.
    const turned = d > w;
    const piece: Piece = {
      kind: PartKind.table,
      at,
      yaw: turned ? yaw + Math.PI / 2 : yaw,
      size: turned ? [d, h, w] : [w, h, d],
      style: 0,
    };
    const job = jobFor(site, piece);
    if (what === "bench") drawProp(site, { ...piece, kind: PartKind.bench });
    else if (what === "cart")
      drawProp(site, { ...piece, kind: PartKind.cart, at: add(at, [0, -0.6, 0]) });
    else if (what === "stove") {
      const iron = job.of("iron").stock;
      iron.box([0, h * 0.45, 0], [w, h * 0.9, d], 0.5, 0.03);
      iron.box([0, h * 0.93, 0], [w + 0.08, 0.05, d + 0.08], 0.5, 0.01);
      iron.box([0, h * 0.5, -d / 2], [w * 0.5, h * 0.3, 0.05], 0.5, 0.01);
      iron.beam([w * 0.3, h, 0.2], [w * 0.3, 2.5, 0.2], 0.13, 0.13, 0.5, 0.03);
      // A kettle that had just begun to boil.
      job.of("brass").stock.lathe(
        [-0.15, h + 0.02, 0],
        [
          [0, 0.001],
          [0, 0.12],
          [0.1, 0.13],
          [0.16, 0.07],
          [0.17, 0.03],
          [0.2, 0.03],
          [0.21, 0.001],
        ],
        16,
        0.5,
      );
    } else if (what === "bed") {
      // Somebody lies in labour here: high pillows, a blanket thrown back.
      const wood = job.of("timber").stock;
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          wood.box(
            [x * (w / 2 - 0.04), 0.45, z * (d / 2 - 0.04)],
            [0.08, x < 0 ? 1.1 : 0.8, 0.08],
            1.2,
          );
      for (const z of [-1, 1]) wood.box([0, 0.3, z * (d / 2 - 0.03)], [w, 0.18, 0.05], 1.2);
      wood.box([-w / 2 + 0.03, 0.75, 0], [0.05, 0.4, d], 1.2);
      const cloth = job.of("linen").stock;
      cloth.box([0, h - 0.13, 0], [w - 0.12, 0.2, d - 0.1], 0.6, 0.05);
      cloth.box([-w / 2 + 0.35, h + 0.05, 0.1], [0.45, 0.16, 0.7], 0.6, 0.06);
      cloth.box([-w / 2 + 0.25, h + 0.18, 0.05], [0.3, 0.16, 0.62], 0.6, 0.06);
      job.of("cloth").stock.box([w * 0.28, h + 0.02, 0.08], [w * 0.4, 0.1, d + 0.04], 0.6, 0.04);
    } else drawProp(site, piece);
  });
}

/** The barn's thatch: two thick slopes, ragged at the eaves. */
function thatch(site: Site, block: Block): void {
  const [w, h, d] = block.half;
  for (const [level, n] of [
    ["near", 22],
    ["far", 1],
  ] as const) {
    const stock = site.stock("thatch", level).stand([0, 0, 0], 0);
    const bundle = (2 * w) / n;
    for (let i = 0; i < n; i++) {
      const long = level === "near" ? 0.16 * luck(block.index, i) : 0;
      const at = (z: number): V3 =>
        add(block.at, block.turn([-w + (i + 0.5) * bundle, 0.03 * luck(i, block.index), z]));
      stock.beam(at(d + long), at(-d), bundle * 1.04, 2 * h, 1.8, 0.05, block.turn([0, 1, 0]));
    }
  }
}

export function createSallow(engine: Engine, sim: Sim, valley: Valley): Part {
  const blocks = blocksOf(sim.solids, Place.sallow);
  const pieces = piecesOf(valley, Place.sallow);
  const houses = pieces.filter((p) => p.kind === PartKind.house);
  const of = (role: number, made?: number): Block[] =>
    blocks.filter((b) => b.role === role && (made === undefined || b.made === made));
  const deep = underground(valley);
  const { side, spacing, heights } = valley;
  const land = (x: number, z: number): number => {
    const [a, b] = [x / spacing + (side - 1) / 2, z / spacing + (side - 1) / 2];
    const [i, j] = [Math.floor(a), Math.floor(b)];
    const [u, v] = [a - i, b - j];
    const h = (p: number, q: number): number => heights[(j + q) * side + i + p]!;
    return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v;
  };

  // The street, with x along the shadow and z to the south. Its level is that of the house floors.
  const yaw = (15 * Math.PI) / 180;
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const middle: V3 = [430, houses[0]!.at[1] - 0.1, -115];
  const out = (x: number, y: number, z: number): V3 => [
    middle[0] + c * x + s * z,
    middle[1] + y,
    middle[2] - s * x + c * z,
  ];
  const ground = (x: number, z: number): V3 => {
    const p = out(x, 0, z);
    return [p[0], land(p[0], p[2]), p[2]];
  };

  const stuffs: Readonly<Record<string, Stuff>> = {
    ...STUFF,
    rubbleStone: { ...STUFF.stone!, surface: "r_ashlar" },
  };
  const village = new Site(engine, middle, stuffs, 150);
  for (const house of houses) {
    drawHouse(village, house);
    icicles(village.stock("icicle").stand(house.at, house.yaw), house.size, luck(house.at[0]));
  }
  for (const piece of pieces) if (piece.kind !== PartKind.house) drawProp(village, piece);
  dress(village, blocks, DRESS, deep);
  for (const roof of of(Role.roof)) thatch(village, roof);
  const floors = of(Role.floor);
  for (const floor of floors) {
    const [w, h, d] = floor.half.map((v) => 2 * v) as [number, number, number];
    const planks = village.stock("planks").stand(floor.at, yawOf(floor));
    const n = Math.round(d / 0.24);
    for (let i = 0; i < n; i++)
      planks.box([0, 0, -d / 2 + ((i + 0.5) * d) / n], [w, h * 0.45, d / n - 0.008], 1.6, 0.005);
    for (let x = -w / 2 + 0.4; x < w / 2; x += 1.1)
      village
        .stock("timber")
        .stand(floor.at, yawOf(floor))
        .box([x, -h * 0.55, 0], [0.12, 0.17, d], 1.2);
  }
  furnish(village, of(Role.furniture));
  for (const b of [...of(Role.bridge, STONE), ...of(Role.rail), ...of(Role.wash)])
    laid(village, b, yawOf(b));
  for (const b of of(Role.bridge).filter((x) => x.made !== STONE))
    village
      .stock("timber", "both")
      .stand([0, 0, 0], 0)
      .beam(
        add(b.at, b.turn([0, 0, b.half[2]])),
        add(b.at, b.turn([0, 0, -b.half[2]])),
        2 * b.half[0],
        2 * b.half[1],
        1.2,
      );
  for (const b of of(Role.well))
    drawProp(village, {
      kind: PartKind.well,
      at: [b.at[0], middle[1], b.at[2]],
      yaw,
      size: [2 * b.half[0], 2.6, 2 * b.half[2]],
      style: 0,
    });

  // The gust that ran before the slope: it blows along the street, away from it to the south.
  const job: Job = jobFor(village, { kind: 0, at: middle, yaw, size: [1, 1, 1], style: 0 });
  linen(job, [-28, 1.1, 7.6], [-25.2, 1.2, 15.2], ground, out);
  linen(job, [17.6, 1, -8], [24.4, 1, -6.4], ground, out);
  const ropes = of(Role.rope);
  for (const b of ropes) {
    const [a, e] = [1, -1].map((k) => add(b.at, b.turn([0, 0, k * b.half[2]]))) as [V3, V3];
    const tool = job.of("rope");
    tool.stock.stand([0, 0, 0], 0);
    for (let k = 0; k < 3; k++)
      rope(tool, add(a, [0, k * 0.02, 0]), add(e, [0, k * 0.02, 0]), -0.12, 14, job.luck);
  }
  const school = houses[2]!;
  birds(village.stock("feather", "both"), add(school.at, [0, school.size[1] + 3.6, 0]), 34);
  leaves(village.stock("cloth"), out, (x, z) => ground(x, z)[1], middle[1]);
  motes(village.stock("rime"), out);
  // Rime grows on edges, where the damp of that second was.
  const rime = village.stock("rime");
  for (const b of [...of(Role.rail), ...of(Role.wash), ...of(Role.furniture), ...of(Role.well)])
    for (let i = 0; i < 26; i++) {
      const [w, h, d] = b.half;
      const p: V3 = [w * (2 * luck(i, b.index) - 1), h, d * (2 * luck(i, b.index, 1) - 1)];
      tuft(rime, add(b.at, b.turn(p)), 0.05 + 0.07 * luck(i, 3), i + b.index);
    }
  for (let i = 0; i < 1500; i++) {
    const x = -96 + 126 * luck(i, 7);
    const z = 17 * (luck(i, 8) + luck(i, 9) - 1);
    const p = ground(x, z);
    tuft(rime, p, 0.04 + 0.1 * luck(i, 10) ** 2, i);
  }
  village.finish();

  // The old wall above the roofs, of which Bram took the middle.
  const slope = new Site(engine, add(middle, scale([-s, 0.3, -c], 45)), stuffs, 170);
  for (const b of of(Role.oldWall)) {
    const [w, h, d] = b.half;
    const top = add(b.at, b.turn([0, h, 0]));
    const facing = b.turn([1, 0, 0]);
    const way = Math.atan2(-facing[2], facing[0]);
    const high = 3.4;
    masonryPile(
      slope.stock("rubbleStone").stand(top, way),
      [2 * w, high, 2 * d],
      [0, -high / 2, 0],
    );
    slope
      .stock("rubbleStone", "far")
      .stand(top, way)
      .box([0, -high / 2, 0], [2 * w, high, 2 * d], 2.4);
  }
  slope.finish();

  const parts = [
    createLamps(engine, sim, of(Role.lamp), stuffs),
    createRubble(engine, sim, valley, stuffs.crag!),
  ];
  return {
    update(dt, time) {
      for (const part of parts) part.update(dt, time);
    },
  };
}
