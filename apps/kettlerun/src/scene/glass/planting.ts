/** Who grows where: low and calm behind the way, taller further back, crowns under the roof; water, creepers, the park outside. */
import { isLean, type MeshData } from "@vektor/engine";
import { growBush, growTree } from "@vektor/plants";
import { breathe, type V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { ball } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import { hills } from "../../look/noise";
import { limb } from "../foes/shape";
import { STAIRS } from "./house";
import { Grown } from "./leaf";
import { banana, beard, bush, crane, creepers, fern, nest, orchid, palm, pitchers } from "./plants";
import { can, tag, terracotta } from "./props";
import { BACK, FRONT, POOL, type Stock, terraces, WALL } from "./stock";

type Spot = [number, number, number, number, number];
interface Kind {
  model: Grown;
  spots: Spot[];
}
const TAU = Math.PI * 2;
const kind = (model: Grown): Kind => ({ model, spots: [] });
/** Whether nothing hides a stair there. */
const free = (x: number): boolean => STAIRS.every((q) => Math.abs(q - x) > 4.6);

export async function plant(
  kit: Kit,
  level: Level,
  s: Stock,
  floor: (x: number) => number,
): Promise<void> {
  const lean = isLean(kit.engine.context.quality.tier);
  const luck = random(2024);
  const pick = <T>(of: readonly T[]): T => of[Math.floor(luck() * of.length)]!;
  const put = (k: Kind, x: number, y: number, z: number, size = 1, turn = 0.7): void => {
    k.spots.push([x, y, z, (luck() - 0.5) * turn, size]);
  };
  const low = {
    ferns: [kind(fern(s, 1.9, 1)), kind(fern(s, 1.5, 2, s.young))],
    nest: kind(nest(s, 1.7, 3)),
    pink: kind(bush(s, "heart", s.pink, 9, 1.35, 0.85, 4)),
    wine: kind(bush(s, "heart", s.wine, 9, 1.5, 0.9, 5)),
    orchids: [kind(orchid(s, 2.9, 6, s.orchid)), kind(orchid(s, 3.3, 7, s.pale))],
  };
  await breathe();
  const middle = [
    kind(bush(s, "split", s.deep, 8, 4.4, 2.6, 8)),
    kind(bush(s, "split", s.green, 7, 3.6, 2.4, 9)),
    kind(bush(s, "heart", s.green, 9, 3.9, 2.3, 10)),
    kind(crane(s, 5.6, 11)),
    kind(fern(s, 4.2, 12)),
    kind(crane(s, 4.8, 13)),
  ];
  await breathe();
  const tall = {
    bananas: [kind(banana(s, 8.4, 14)), kind(banana(s, 13, 15, false))],
    palms: [kind(palm(s, 15, 16)), kind(palm(s, 20, 17))],
    ferns: [kind(palm(s, 6.4, 18, true)), kind(palm(s, 10.5, 19, true))],
  };
  await breathe();
  const hung = {
    long: kind(creepers(s, 2.4, 3.4, 6, 20)),
    short: kind(creepers(s, 1.5, 1.7, 4, 21)),
    beard: kind(beard(s, 3.6, 22)),
    jugs: kind(pitchers(s, 4, 23)),
  };

  await breathe();
  const beds = terraces(level);
  const taken = (x: number, y: number, z: number): boolean =>
    level.solids.some(
      (b) => x > b.x - 0.5 && x < b.x + b.w + 0.5 && b.y + b.h > y + 0.2 && z > -5.2,
    ) ||
    level.candles.some(([cx, cy]) => Math.abs(cx - x) < 1.1 && Math.abs(cy - y) < 1 && z > -2.8) ||
    (Math.abs(x - level.goal[0] - 4) < 8.5 && Math.abs(y - level.goal[1]) < 1 && z > -7);
  const high = level.solids
    .filter((b) => b.stuff === "bed" && b.y > -8)
    .map((b) => [b.x, b.x + b.w, b.y + b.h] as const);
  for (const [a, b, y] of [...beds, ...high]) {
    const deep = y === 6.4 ? -4.2 : BACK;
    let drift = Math.floor(luck() * 5);
    for (let x = a + 0.9; x < b - 0.7; x += 1.25 + luck() * 1.1) {
      if (luck() < 0.3) drift = Math.floor(luck() * 5);
      const z = -2.7 - luck() * 1.3;
      if (taken(x, y, z)) continue;
      const k =
        drift === 0 ? low.nest : drift === 1 ? low.pink : drift === 2 ? low.wine : pick(low.ferns);
      put(k, x, y - 0.1, z, 0.7 + luck() * 0.45, TAU);
      if (luck() < 0.22) put(pick(low.orchids), x + 0.7, y - 0.05, z - 0.5, 0.8 + luck() * 0.35);
    }
    if (deep > -6) continue;
    for (let x = a + 1.2; x < b - 1; x += 2.6 + luck() * 2) {
      const z = -5.6 - luck() * 3.4;
      if (!taken(x, y, z)) put(pick(middle), x, y - 0.1, z, 0.75 + luck() * 0.4);
    }
    for (let x = a + 1.6 + luck() * 3; x < b - 1; x += 12 + luck() * 9) {
      if (taken(x, y, -6.5)) continue;
      put(
        luck() < 0.5 ? tall.bananas[0]! : pick(tall.ferns),
        x,
        y - 0.1,
        -8.2 - luck() * 2,
        0.8 + luck() * 0.3,
        TAU,
      );
    }
    // Over the bricks: creepers, a fern in a joint. Not much, or the edge would be lost.
    for (let x = a + 1.2 + luck() * 2; x < b - 1; x += 4 + luck() * 5) {
      const size = 0.7 + luck() * 0.5;
      put(pick([hung.long, hung.short]), x, y - 0.38, FRONT + 0.16, size, 0.1);
    }
  }
  // Before the picture, out of focus: only as high as the bricks.
  const [from, to] = [level.left - 4, level.right + 4];
  for (let x = from; x < to; x += 6.5 + luck() * 6) {
    const bed = beds.find(([a, b]) => x > a + 0.5 && x < b - 0.5);
    if (!bed) continue;
    const [k, y] = luck() < 0.5 ? [middle[4]!, bed[2] - 2.4] : [middle[1]!, bed[2] - 2.75];
    put(k, x, y, 4.7 + luck() * 0.6, 0.62 + luck() * 0.12);
  }
  // The garden floor behind the beds.
  for (let x = from - 16; x < to + 16; x += (lean ? 3.4 : 2.3) + luck() * 1.6) {
    const wet = !beds.some(([a, b]) => x > a - 0.5 && x < b + 0.5);
    const z = wet ? -14.4 - luck() * 2.4 : -12.6 - luck() * 4;
    put(pick(middle), x, floor(x) - 0.2, z, 0.95 + luck() * 0.5);
  }
  for (let x = from - 20; x < to + 20; x += 3.4 + luck() * 3.2) {
    // Openings through which one sees the wall and the sky.
    if (!free(x) || Math.sin(x * 0.26) > 0.1) continue;
    const z = -19 - luck() * 5.5;
    const k = luck();
    const y = floor(x) - 0.2;
    if (k < 0.34) put(tall.bananas[1]!, x, y, z, 0.75 + luck() * 0.4, TAU);
    else if (k < 0.62) put(pick(tall.palms), x, y, z, 0.7 + luck() * 0.4, TAU);
    else if (k < 0.85) put(tall.ferns[1]!, x, y, z, 0.8 + luck() * 0.5, TAU);
    else put(middle[0]!, x, y, z, 1.7);
  }
  // From above, beside and between the ways, and from the undersides of the iron floors.
  for (const l of level.ledges)
    if (l.stuff === "iron") {
      put(hung.jugs, l.x + l.w * 0.3, l.y - 0.32, -1.35, 0.8, 0.4);
      put(hung.beard, l.x + l.w * 0.72, l.y - 0.3, -1.4, 0.55, 1);
    }
  const roof = new Model();
  for (let x = from; x < to; x += 9 + luck() * 7) {
    const y = floor(x) * 1.7 + 14.5 + luck() * 2.5;
    const z = -6 - luck() * 5;
    if (level.solids.some((b) => b.y + b.h > 12 && x > b.x - 3 && x < b.x + b.w + 3)) continue;
    const k = pick([hung.jugs, hung.beard, hung.long]);
    put(k, x, y, z, 1.25 + luck() * 0.5, 1);
    // They hang from a basket on a wire.
    limb(
      roof.round(s.dark),
      [
        [x, y, z],
        [x, y + 24, z],
      ],
      [0.035, 0.035],
      4,
    );
    ball(roof.round(s.moss), [x, y + 0.25, z], [1.05, 0.6, 0.8], 12);
    put(low.ferns[0]!, x, y + 0.5, z, 0.85, TAU);
  }
  kit.place(roof);

  const all = [
    ...low.ferns,
    low.nest,
    low.pink,
    low.wine,
    ...low.orchids,
    ...middle,
    ...tall.bananas,
    ...tall.palms,
    ...tall.ferns,
    hung.long,
    hung.short,
    hung.beard,
    hung.jugs,
  ];
  for (const { model, spots } of all) {
    await breathe();
    kit.many(model, spots, { far: 80, crease: 50 });
  }
  await breathe();

  props(kit, level, s, floor, beds, luck);
  await breathe();
  water(kit, level, s, floor, beds);
  await breathe();
  park(kit, level, s, luck, lean);
}

function props(
  kit: Kit,
  level: Level,
  s: Stock,
  floor: (x: number) => number,
  beds: readonly (readonly [number, number, number])[],
  luck: () => number,
): void {
  const model = new Grown();
  const clear = (x: number, y: number): boolean =>
    level.candles.every(([cx, cy]) => Math.abs(cx - x) > 1.6 || Math.abs(cy - y) > 1) &&
    level.solids.every((b) => x < b.x - 0.8 || x > b.x + b.w + 0.8 || b.y + b.h <= y + 0.1) &&
    level.thorns.every((t) => x < t.x - 1.5 || x > t.x + t.w + 1.5) &&
    Math.abs(x - level.goal[0]) > 4;
  beds.forEach(([a, b, y], i) => {
    for (let x = a + 2 + luck() * 3; x < b - 1.5; x += 7 + luck() * 6)
      if (clear(x, y)) tag(model, s, [x, y, -1.75], (luck() - 0.5) * 0.5);
    const x = a + (b - a) * (0.3 + 0.35 * luck());
    if (!clear(x, y)) return;
    if (i % 3 === 1) can(model, s, [x, y, -2.7], 1.05);
    else {
      terracotta(model, s, [x, y, -2.5], 0.72, 1.15, i);
      terracotta(model, s, [x + 1.3, y, -2.9], 0.55, 0.9, i + 1);
    }
  });
  // Tubs with palms on the garden's floor, big as barrels.
  for (let x = -6; x < level.right; x += 26 + luck() * 9)
    terracotta(model, s, [x, floor(x), -13.4], 2.1, 3.6, Math.floor(luck() * 3));
  kit.place(model, true, 45);
}

const level2 = (y: number, x0: number, x1: number, z0: number, z1: number): MeshData => ({
  vertices: new Float32Array(
    [
      [x0, z0],
      [x0, z1],
      [x1, z1],
      [x1, z0],
    ].flatMap(([x, z]) => [x!, y, z!, 0, 1, 0, x!, z!]),
  ),
  indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
});

/** Basins between the beds with lilies on them, and the ground behind. */
function water(
  kit: Kit,
  level: Level,
  s: Stock,
  floor: (x: number) => number,
  beds: readonly (readonly [number, number, number])[],
): void {
  const model = new Model();
  const luck = random(31);
  const [x0, x1] = [level.left - 40, level.right + 40];
  const nx = Math.round((x1 - x0) / 2.5);
  const zs = [BACK - 1.2, -14, -17, -20, -24, WALL + 0.4];
  model.round(s.moss).grid(
    zs.map((z) =>
      Array.from({ length: nx + 1 }, (_, i): V3 => {
        const x = x0 + ((x1 - x0) * i) / nx;
        return [x, floor(x) + 0.35 * hills(x * 0.3, z * 0.3, 4), z];
      }),
    ),
  );
  kit.raw(s.water, level2(POOL, x0, x1, BACK - 1.6, 9), false);
  for (let i = 0; i <= beds.length; i++) {
    const [a, b] = [beds[i - 1]?.[1] ?? x0, beds[i]?.[0] ?? x1];
    // The far rim of the basin: stones in a row over a low wall.
    const steps = Math.max(1, Math.round((b - a) / 2.1));
    const w = (b - a) / steps;
    for (let k = 0; k < steps; k++) {
      const x = a + w * (k + 0.5);
      const top = Math.max(floor(x) + 0.35, POOL + 0.7);
      model.flat(s.stone).box([x, top - 0.2, BACK - 0.9], [w / 2 - 0.03, 0.2, 0.75], 0.06);
      model
        .flat(s.brick)
        .box(
          [x, (top - 0.4 + POOL - 1.5) / 2, BACK - 1.05],
          [w / 2, (top - 0.4 - POOL + 1.5) / 2, 0.55],
        );
    }
    if (b - a > 40) continue;
    // Pads with a turned up rim, a bloom here and there.
    for (let k = 0; k < (b - a) / 1.5; k++) {
      const [x, z] = [a + 0.9 + luck() * (b - a - 1.8), -9.5 + luck() * 10];
      const r = 0.55 + 0.75 * luck();
      const cut = luck() * TAU;
      const rows = [0, 0.5, 0.93, 1, 1.02].map((q, j) =>
        Array.from({ length: 25 }, (_, n): V3 => {
          const t = cut + 0.12 + (n / 24) * (TAU - 0.24);
          return [
            x + Math.sin(t) * r * q,
            POOL + 0.03 + (j > 2 ? 0.1 * (j - 2) : 0),
            z + Math.cos(t) * r * q,
          ];
        }),
      );
      const m = model.round(k % 3 ? s.lilies : s.liliesPale);
      m.grid(rows);
      m.grid(rows.toReversed());
      if (luck() < 0.35) lily(model, s, [x + 0.3, POOL + 0.15, z], 0.5 + 0.2 * luck());
    }
  }
  kit.place(model, true, 45);
}

function lily(model: Model, s: Stock, at: V3, q: number): void {
  for (const [n, out, up] of [
    [9, 1, 0.35],
    [8, 0.75, 0.7],
    [6, 0.42, 0.9],
  ] as const)
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + up;
      const [c, d] = [Math.sin(a), Math.cos(a)];
      limb(
        model.round(up > 0.8 ? s.pale : s.orchid),
        [
          at,
          [at[0] + c * q * out * 0.55, at[1] + q * up * 0.55, at[2] + d * q * out * 0.55],
          [at[0] + c * q * out, at[1] + q * up, at[2] + d * q * out],
        ],
        [0.03 * q, 0.15 * q, 0.005],
        5,
      );
    }
  ball(model.round(s.gold), [at[0], at[1] + q * 0.3, at[2]], [0.16 * q, 0.2 * q, 0.16 * q], 10);
}

/** Lawns and old trees behind the panes. */
function park(kit: Kit, level: Level, s: Stock, luck: () => number, lean: boolean): void {
  const { plain, layer } = kit.stuff;
  const [x0, x1] = [level.left - 120, level.right + 120];
  kit.raw(s.lawn, level2(-5, x0, x1, -260, WALL - 1), false);
  const bark = plain({ baseColor: [0.2, 0.17, 0.13], roughness: 0.95 });
  const card = (name: "twigs" | "brush", r: number, g: number, b: number) =>
    plain({
      baseColor: [r, g, b],
      layer: layer(name),
      roughness: 1,
      cutout: 0.5,
      translucency: 0.9,
      sway: 0.2,
    });
  const [crown, hedge] = [card("twigs", 1, 1, 0.9), card("brush", 0.8, 0.95, 0.75)];
  const grown = (shape: number, asBush: boolean, spots: Spot[]): void => {
    const tree = (asBush ? growBush(shape) : growTree(0, shape)).levels[lean ? 2 : 1]!;
    for (const [data, material] of [
      [tree.wood, bark],
      [tree.leaves, asBush ? hedge : crown],
    ] as const) {
      if (!data) continue;
      const matrices = new Float32Array(spots.length * 16);
      spots.forEach(([x, y, z, yaw, q], i) => {
        const [d, c] = [Math.sin(yaw) * q, Math.cos(yaw) * q];
        matrices.set([c, 0, -d, 0, 0, q, 0, 0, d, 0, c, 0, x, y, z, 1], i * 16);
      });
      const transforms = kit.engine.createTransforms(spots.length);
      transforms.write(matrices);
      kit.engine.addBatch({
        mesh: kit.engine.addMesh(data),
        material,
        transforms,
        instances: Uint32Array.from(spots, (_, i) => i),
        castsShadow: false,
      });
    }
  };
  const at = (n: number, z0: number, z1: number, a: number, b: number): Spot[] =>
    Array.from({ length: n }, (_, i): Spot => [
      level.left - 50 + ((i + luck() * 0.9) / n) * (level.right + 110),
      -5.4,
      z0 + luck() * (z1 - z0),
      luck() * TAU,
      a + luck() * (b - a),
    ]);
  grown(0, true, at(lean ? 34 : 56, -43, -52, 4.6, 7));
  grown(1, true, at(lean ? 24 : 40, -48, -64, 5.5, 8.5));
  grown(0, false, at(lean ? 11 : 15, -66, -92, 2, 3));
  grown(1, false, at(lean ? 11 : 15, -80, -125, 2.4, 3.6));
}
