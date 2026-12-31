/** The waiting room, the square, the bank, the clock tower and the opera. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { type Draw, Model } from "../kit";
import { chair, dial, door, fir, hanging, heap, lampPost, pane, side, sign, table, wall, wallClock } from "../shapes"; // prettier-ignore
import type { Set } from "../stage";
import { sheet } from "./office";
import { house, snowfall } from "./outside";

/** The light that a room is seen by, from in front and above. */
export function stageLight(s: Set, hex: number, power: number, from: V3 = [-4, 7.5, 8]): void {
  s.light({ at: from, to: [0, 0.6, -1.4], hex, power, range: 26, wide: 0.68, shadow: true, dry: true }); // prettier-ignore
}
/** Flat rings one after the other: a rug. */
export function rug(
  m: Model,
  mat: MaterialId,
  x: number,
  z: number,
  r: number,
  hole = 0.01,
  y = 0.012,
): void {
  // prettier-ignore
  m.turned(mat, x, 0, z, [[y - 0.012, r + 0.02], [y, r], [y, hole], [y - 0.012, hole]], 40); // prettier-ignore
}
export function frieze(
  m: Model,
  mat: MaterialId,
  dark: MaterialId,
  x0: number,
  x1: number,
  z: number,
  high: number,
  gaps: readonly (readonly [number, number])[] = [],
): void {
  // prettier-ignore
  let x = x0;
  const put = (a: number, b: number): void => {
    if (b - a < 0.05) return;
    m.box(mat, (a + b) / 2, 0, z + 0.04, b - a, high, 0.08);
    m.box(dark, (a + b) / 2, high, z + 0.06, b - a, 0.08, 0.14, 0.02);
    m.box(dark, (a + b) / 2, 0, z + 0.06, b - a, 0.16, 0.12);
    const n = Math.max(1, Math.round((b - a) / 0.62));
    for (let i = 0; i < n; i++) m.box(dark, a + ((i + 0.5) * (b - a)) / n, 0.26, z + 0.075, (b - a) / n - 0.12, high - 0.4, 0.02, 0.008); // prettier-ignore
  };
  for (const [at, w] of gaps.toSorted((a, b) => a[0] - b[0])) {
    put(x, at - w / 2 - 0.18);
    x = at + w / 2 + 0.18;
  }
  put(x, x1);
}

export function waiting(s: Set): void {
  const { kit, m } = s;
  s.air({ ambient: 0xb0a090, ambientPower: 0.42, fog: 0x2a1c18, exposure: 1.12 });
  const paper = kit.of("wall", 0xc88a4a);
  const oak = kit.of("wood", 0x7a3a2a);
  const dark = kit.of("wood", 0x4a2218);
  const brass = kit.brass();
  const cream = kit.of("wood", 0xf0e2c4);
  m.box(kit.of("tile", 0xb8a088), 0, -0.2, 0.6, 16, 0.2, 11);
  wall(m, paper, -7, 7, -4, 5.2, [[-4.75, 1.2, 1.5, 1.7]]);
  side(m, paper, -7, -4, 4.6, 5.2, [[1, 1.4, 0, 2.5]]);
  side(m, paper, 7, -4, 4.6, 5.2);
  frieze(m, oak, dark, -7, 7, -4, 1.3);
  for (const x of [-6.93, 6.93])
    m.box(oak, x, 0, -1.9, 0.08, 1.3, 4.2).box(dark, x, 1.3, -1.9, 0.14, 0.08, 4.2);
  m.box(dark, 0, 4.86, -3.86, 14, 0.34, 0.3, 0.05);
  m.add(door(kit, { wood: kit.of("wood", 0xa83a34), frame: dark, pane: kit.glow(0x35507c, 0.7), h: 2.42 }), -7, 0, 1, Math.PI / 2); // prettier-ignore
  m.add(pane(cream, kit.glow(0x3f64a8, 0.9), 1.2, 1.7), -4.75, 1.5, -4);
  // The tea bar.
  m.box(oak, 4.5, 0, -1.45, 4.3, 1.02, 0.7).box(kit.of("stone", 0xf0e4d4), 4.5, 1.02, -1.42, 4.5, 0.08, 0.9, 0.03).box(dark, 4.5, 0, -1.42, 4.36, 0.14, 0.74); // prettier-ignore
  for (let i = 0; i < 5; i++)
    m.box(kit.of("wood", 0xb8562e), 2.78 + i * 0.86, 0.24, -1.09, 0.7, 0.62, 0.03, 0.02);
  kit.board(kit.painted(384, 96, sign(["TEA", "^there is always one left"], "#f6e2b0", "#5a1f18", "#d9a648")), 4.5, 0.56, -1.05, 1.5, 0.42); // prettier-ignore
  for (const y of [1.9, 2.55, 3.2]) m.box(dark, 4.6, y, -3.72, 3.9, 0.06, 0.4, 0.01);
  const cup = [0xf4ecd8, 0xc8433a, 0x3f8a7a, 0xe0a030, 0x4a6a9a];
  for (let i = 0; i < 33; i++) {
    const [x, y] = [2.85 + (i % 11) * 0.35, 1.96 + Math.floor(i / 11) * 0.65];
    if (i % 7 === 3) m.turned(kit.of("metal", cup[i % 5]!), x, y, -3.7, [[0, 0.01], [0, 0.11], [0.28, 0.11], [0.3, 0.07], [0.34, 0.07], [0.34, 0.01]], 12); // prettier-ignore
    else m.turned(kit.plain(cup[(i * 3) % 5]!, 0.3), x, y, -3.7, [[0, 0.01], [0, 0.05], [0.12, 0.09], [0.12, 0.075], [0.03, 0.03]], 12); // prettier-ignore
  }
  const [ux, , uz] = s.at("urn");
  const copper = kit.brass(0xd8804a, 0.25);
  m.turned(copper, ux, 1.1, uz, [[0, 0.01], [0, 0.26], [0.05, 0.27], [0.1, 0.18], [0.16, 0.3], [0.5, 0.36], [0.85, 0.3], [0.95, 0.2], [1.02, 0.22], [1.06, 0.12], [1.16, 0.05], [1.2, 0.06], [1.24, 0.01]], 24); // prettier-ignore
  m.pipe(brass, [[ux, 1.35, uz + 0.33], [ux, 1.35, uz + 0.46], [ux, 1.26, uz + 0.48]], 0.025).box(brass, ux, 1.38, uz + 0.42, 0.13, 0.02, 0.03); // prettier-ignore
  for (const a of [-1, 1]) m.ring(brass, ux + a * 0.38, 1.68, uz, 0.08, 0.017, 14);
  s.tick(({ dt }) => {
    if (Math.random() < dt * 5) s.puff(ux + 0.05, 2.35, uz, 0.05, 0.7, 0.05, 1);
  });
  const [dx, , dz] = s.at("bundish");
  m.turned(kit.plain(0xf4ecd8, 0.3), dx, 1.1, dz, [[0, 0.01], [0, 0.09], [0.12, 0.05], [0.14, 0.27], [0.16, 0.28], [0.15, 0.01]], 20); // prettier-ignore
  m.turned(kit.glass(0xe0f0f4, 0.25), dx, 1.26, dz, [[0, 0.25], [0.12, 0.25], [0.22, 0.19], [0.28, 0.08], [0.3, 0.01]], 20).ball(brass, dx, 1.58, dz, 0.025); // prettier-ignore
  const bun = new Model().ball(kit.of("sand", 0xc87a34), 0, 0.05, 0, 0.12, [1, 0.7, 1], 14).ball(kit.of("snow", 0xffffff), 0, 0.105, 0, 0.09, [1, 0.45, 1], 12).ball(kit.plain(0xc8322a, 0.3), 0, 0.16, 0, 0.022); // prettier-ignore
  s.part(bun, dx, 1.27, dz, (n) => !n.fact("bun.had"));
  for (let i = 0; i < 4; i++) m.turned(kit.plain(0xf4ecd8, 0.3), 4.0 + i * 0.24, 1.1, -1.35 + (i % 2) * 0.1, [[0, 0.01], [0, 0.1], [0.015, 0.11], [0.02, 0.04], [0.1, 0.065], [0.1, 0.05], [0.03, 0.02]], 12); // prettier-ignore
  // The bench, and the paper that is always there.
  m.box(oak, -2.5, 0.42, -2.75, 4.9, 0.09, 0.62, 0.03);
  for (let i = 0; i < 4; i++)
    m.box(oak, -2.5, 0.68 + i * 0.17, -3.08 - i * 0.02, 4.9, 0.12, 0.05, 0.015);
  for (const x of [-4.85, -3.3, -1.7, -0.15]) m.box(dark, x, 0, -2.75, 0.1, 0.44, 0.58, 0.02).box(dark, x, 0.4, -3.06, 0.1, 0.95, 0.1, 0.02).pipe(dark, [[x, 0.75, -3.05], [x, 0.78, -2.65], [x, 0.45, -2.5]], 0.035); // prettier-ignore
  kit.board(kit.painted(384, 288, (c, w, h) => {
    sign(["TIMETABLE", "^", "^", "^", "^", "^"], "#3a2430", "#f6ecd2", "#7a3a2a")(c, w, h);
    c.font = "18px Georgia, serif";
    c.textAlign = "left";
    [["Slow train", "sooner or later"], ["Fast train", "has been"], ["Night train", "at night"], ["Your train", "you'll know"]].forEach(([a, b], i) => {
      c.fillText(a!, 40, 118 + i * 38);
      c.fillText(b!, 200, 118 + i * 38);
    });
  }), -2.5, 2.9, -3.9, 1.35, 1.0); // prettier-ignore
  m.box(dark, -2.5, 2.33, -3.98, 1.5, 1.14, 0.06);
  // A grandfather clock without hands. It is really a doll of one.
  const [cx, cy] = s.at("doll");
  wallClock(kit, m, cx, cy, -3.98, 0.42, null, 0x7a3a2a);
  m.box(oak, cx, cy - 1.25, -3.86, 0.4, 0.85, 0.2, 0.02);
  const swing = kit.mover(
    new Model()
      .pipe(
        brass,
        [
          [0, 0, 0],
          [0, -0.55, 0],
        ],
        0.012,
        5,
      )
      .disc(brass, 0, -0.6, 0, 0.1, 0.03),
  );
  s.tick(({ time }) => kit.put(swing, cx, cy - 0.5, -3.72, 0, 0, 0.22 * Math.sin(time * 3)));
  // The stove.
  const [ox, , oz] = s.at("stove");
  const iron = kit.of("metal", 0x3b4048);
  m.turned(iron, ox, 0, oz, [[0.18, 0.01], [0.18, 0.4], [0.3, 0.46], [0.95, 0.42], [1.15, 0.46], [1.2, 0.36], [1.3, 0.14], [1.3, 0.01]], 22); // prettier-ignore
  for (let i = 0; i < 4; i++) m.pipe(iron, [[ox + Math.sin(i * 1.57 + 0.78) * 0.3, 0.22, oz + Math.cos(i * 1.57 + 0.78) * 0.3], [ox + Math.sin(i * 1.57 + 0.78) * 0.45, 0, oz + Math.cos(i * 1.57 + 0.78) * 0.45]], 0.04); // prettier-ignore
  m.pipe(
    iron,
    [
      [ox, 1.25, oz],
      [ox, 4, oz],
      [ox - 0.1, 4.4, oz - 0.3],
      [ox - 0.1, 4.5, oz - 1.8],
    ],
    0.13,
    12,
  );
  m.add(
    new Model().box(kit.glow(0xff7a28, 7), 0, 0, 0, 0.32, 0.22, 0.02),
    ox + 0.2,
    0.5,
    oz + 0.4,
    0.45,
  );
  for (let i = 0; i < 4; i++)
    m.add(
      new Model().box(iron, 0, 0, 0, 0.025, 0.24, 0.02),
      ox + 0.09 + i * 0.075,
      0.49,
      oz + 0.45 - i * 0.036,
      0.45,
    );
  m.turned(
    kit.of("metal", 0x3f7ab0),
    ox,
    1.3,
    oz,
    [
      [0, 0.01],
      [0, 0.17],
      [0.12, 0.18],
      [0.2, 0.08],
      [0.24, 0.01],
    ],
    16,
  );
  const fire = s.light({ at: [ox + 0.8, 0.8, oz + 1], hex: 0xff8a3a, power: 16, range: 6 });
  s.tick(({ time }) => fire(0.9 + 0.12 * Math.sin(time * 10) + 0.06 * Math.sin(time * 23)));
  // Somebody's luggage, and Dot's houses of cards.
  rug(m, kit.of("cloth", 0x3f7a78), -0.5, 1.4, 1.35);
  rug(m, kit.of("cloth", 0xe8c888), -0.5, 1.4, 1.2, 1.05, 0.017);
  s.part(new Model().box(kit.of("paper", 0xf4ecd8), 0, 0, 0, 0.13, 0.01, 0.2, 0, 0.4).box(kit.of("paper", 0xc8433a), 0.2, 0, 0.05, 0.13, 0.01, 0.2, 0, -0.3), 0.15, 0.02, 1.9, (n) => n.fact("dot.cards")); // prettier-ignore
  table(m, oak, 4.6, 0, 1.9, 1.1, 0.72, 0.9);
  m.add(chair(kit, 0x7a3a2a, 0x3f7a78), 5.6, 0, 1.9, -1.4).add(
    chair(kit, 0x7a3a2a, 0x3f7a78),
    3.6,
    0,
    2,
    1.4,
  );
  m.turned(kit.plain(0x4a6a9a, 0.3), 4.6, 0.72, 1.9, [[0, 0.01], [0, 0.07], [0.12, 0.09], [0.2, 0.04], [0.24, 0.05]], 14).ball(kit.of("leaf", 0xe8605a), 4.6, 1.02, 1.9, 0.08).ball(kit.of("leaf", 0xf0c040), 4.67, 1.0, 1.94, 0.06); // prettier-ignore
  m.add(hanging(kit, 0xc8433a, 2, 1.2), 4.5, 3.0, -0.8).add(
    hanging(kit, 0xc8433a, 2, 1.2),
    -2.5,
    3.1,
    -1,
  );
  s.light({ at: [4.5, 2.85, -0.6], hex: 0xffb866, power: 34, range: 8 });
  s.light({ at: [-2.5, 2.95, -0.8], hex: 0xffb866, power: 30, range: 8 });
  stageLight(s, 0xffdcb8, 560);
}

export function square(s: Set): void {
  const { kit, m } = s;
  s.air({ sun: [-0.4, 0.62, 0.5], sunHex: 0x9ab8ff, sunPower: 0.8, sky: 0.55, ambient: 0x7088c8, ambientPower: 0.34, fog: 0x24375e, fogDensity: 0.01, exposure: 1.12, clouds: 0.3 }); // prettier-ignore
  const snow = kit.of("snow", 0xe8eefc);
  const stone = kit.of("rock", 0xb8a8a0);
  const brass = kit.brass();
  const dark = kit.of("wood", 0x4a2c1c);
  const warm = kit.glow(0xffa848, 2.6);
  m.box(kit.of("stone", 0xa8b0c8), 0, -0.3, 0, 40, 0.3, 24);
  for (let i = 0; i < 9; i++) heap(m, snow, [-8.6, 7.8, -4.2, 1.2, 5.2, 8.6, -8.8, 0.6, -5][i]!, -0.02, [-3.6, 3.6, -4.6, -4.8, -4.7, 1.4, 4.6, 5.6, 5.4][i]!, 2.2, 0.35, 1.2, i); // prettier-ignore
  // The bank. It leans.
  const counting = new Model();
  const front = kit.of("stone", 0xc8bca8);
  counting.box(front, 0, 0, 0, 4.6, 5, 2.4).box(front, 0, 0, 1.3, 5, 0.3, 0.6, 0.02).box(front, 0, 4, 1.35, 5, 0.42, 0.7, 0.03); // prettier-ignore
  for (const x of [-2, -1.05, 1.05, 2]) counting.turned(front, x, 0.3, 1.45, [[0, 0.01], [0, 0.26], [0.14, 0.24], [0.2, 0.19], [3.4, 0.16], [3.55, 0.26], [3.7, 0.28], [3.7, 0.01]], 14); // prettier-ignore
  counting.cut(front, 0, 4.42, 1.35, [[-2.6, 0], [2.6, 0], [0, 1.25]], 0.7).cut(snow, 0, 4.5, 1.35, [[-2.7, 0], [0, 1.32], [2.7, 0], [2.4, 0], [0, 1.18], [-2.4, 0]], 0.8); // prettier-ignore
  counting.disc(brass, 0, 4.86, 1.72, 0.3, 0.05, 20).add(door(kit, { wood: kit.of("wood", 0x2f5a4a), frame: dark, pane: warm, h: 2.6, w: 1.4 }), 0, 0.3, 1.24); // prettier-ignore
  counting.add(sheet(s, ["BANK"], 1.7, 0.36, "#4a3a2a", "#d8ccb8"), 0, 4.21, 1.72);
  for (const x of [-1.55, 1.55]) counting.add(pane(dark, warm, 0.6, 1.4, 1, 3), x, 1.4, 1.24);
  const leaning = kit.mover(counting);
  s.tick(({ fact }) => kit.put(leaning, -6.1, -0.05, -5.95, 0.12, 0, fact("dunn") ? 0 : 0.075));
  // The bricks.
  const bricks = kit.of("brick", 0x9a6a5a);
  m.box(bricks, -1.7, 0, -6.4, 2.9, 6.6, 2.9).box(stone, -1.7, 0, -6.4, 3.1, 0.7, 3.1, 0.04).box(stone, -1.7, 6.6, -6.4, 3.3, 0.28, 3.3, 0.04); // prettier-ignore
  for (const y of [2.9, 4])
    for (const a of [-1, 1]) m.box(stone, -1.7 + a * 1.42, y, -4.93, 0.3, 0.5, 0.1, 0.02);
  m.turned(
    kit.of("metal", 0x3f8a7a),
    -1.7,
    6.88,
    -6.4,
    [
      [0, 2.3],
      [0.5, 1.7],
      [2.8, 0.05],
    ],
    4,
  );
  m.disc(brass, -1.7, 5.4, -4.9, 1.14, 0.1, 34);
  kit.board(
    kit.painted(256, 256, dial(11 + 55 / 60, "#ffe9b8"), 2.2),
    -1.7,
    5.4,
    -4.83,
    2.1,
    2.1,
    0,
    0,
    true,
  );
  m.add(door(kit, { wood: kit.of("wood", 0xb8562e), frame: stone, h: 2.2, w: 1 }), -1.7, 0, -4.94);
  // The opera.
  const pink = kit.of("plaster", 0xc87a78);
  const white = kit.of("plaster", 0xf0e0cc);
  m.box(pink, 3, 0, -6.6, 5.2, 5.2, 3).box(white, 3, 5.1, -5.1, 5.5, 0.3, 0.5, 0.03).cut(kit.of("metal", 0x3f8a7a), 3, 5.4, -6.4, Array.from({ length: 15 }, (_, i) => [-Math.cos((i / 14) * Math.PI) * 2.5, Math.sin((i / 14) * Math.PI) * 1.5] as const), 2.6); // prettier-ignore
  m.cut(snow, 3, 5.44, -6.3, Array.from({ length: 11 }, (_, i) => [-Math.cos(0.5 + (i / 10) * 2.14) * 2.5, Math.sin(0.5 + (i / 10) * 2.14) * 1.55] as const), 2.65).ball(brass, 3, 7, -5.2, 0.2); // prettier-ignore
  for (const x of [1.3, 3, 4.7]) {
    const arch = Array.from({ length: 11 }, (_, i) => [-Math.cos((i / 10) * Math.PI) * 0.6, 2.1 + Math.sin((i / 10) * Math.PI) * 0.6] as const); // prettier-ignore
    m.cut(warm, x, 0.2, -5.08, [[-0.6, 0], ...arch, [0.6, 0]], 0.06).cut(warm, x, 3.2, -5.08, [[-0.5, 0], [-0.5, 1.3], [0.5, 1.3], [0.5, 0]], 0.06); // prettier-ignore
    m.box(white, x, 3.05, -4.85, 1.5, 0.12, 0.7, 0.02);
    for (const a of [-1, 1]) m.box(white, x + a * 0.72, 0, -5.03, 0.18, 5.1, 0.16, 0.02).box(dark, x + a * 0.02, 0.2, -5.03, 0.035, 2.6, 0.05); // prettier-ignore
    for (let i = 0; i < 7; i++) m.box(white, x - 0.6 + i * 0.2, 3.15, -4.55, 0.05, 0.36, 0.05);
    m.box(white, x, 3.5, -4.55, 1.45, 0.06, 0.1);
  }
  kit.board(kit.painted(384, 80, sign(["THE STORM AT SEA"], "#fff0c0", "#6a1f2a", "#e8b84a"), 1.2), 3, 2.78, -4.44, 2.3, 0.42); // prettier-ignore
  // The hotel, on the right, looking across.
  const hotel = new Model();
  const mint = kit.of("plaster", 0x78a898);
  hotel.box(mint, 0, 0, 0, 7, 7, 2.6).box(white, 0, 3.1, 1.32, 7.2, 0.22, 0.3, 0.03).box(white, 0, 6.8, 1.3, 7.4, 0.3, 0.5, 0.03); // prettier-ignore
  for (const x of [-2.6, 2.6])
    for (const y of [0.9, 3.9]) hotel.add(pane(white, warm, 0.9, 1.7), x, y, 1.32);
  for (const x of [-1.1, 0, 1.1]) hotel.add(pane(white, warm, 0.7, 1.7), x, 3.9, 1.32);
  hotel.cut(kit.of("cloth", 0xb8322a), 0, 2.72, 2.0, [[-1.6, 0], [1.6, 0], [1.4, 0.5], [-1.4, 0.5]], 1.5).add(sheet(s, ["GRAND HOTEL", "MEANWHILE"], 2.6, 0.62, "#ffe9b0", "#8a241e"), 0, 3.5, 1.48); // prettier-ignore
  hotel.box(warm, 0, 0.05, 1.3, 1.9, 2.6, 0.05).box(white, -1.08, 0, 1.4, 0.2, 2.75, 0.3, 0.03).box(white, 1.08, 0, 1.4, 0.2, 2.75, 0.3, 0.03); // prettier-ignore
  m.add(hotel, 9.35, 0, -2.4, -1.15);
  const wings = new Model();
  for (let i = 0; i < 4; i++) wings.add(new Model().box(brass, 0.02, 0, 0, 0.04, 2.5, 0.04).box(kit.glass(0xffe0b0, 0.3), 0.45, 0.1, 0, 0.8, 2.3, 0.02).box(brass, 0.88, 0, 0, 0.04, 2.5, 0.04).box(brass, 0.45, 1.05, 0, 0.84, 0.05, 0.05), 0, 0, 0, (i * Math.PI) / 2); // prettier-ignore
  const revolve = kit.mover(wings);
  const [ex, ez] = [9.35 + Math.sin(-1.15) * 1.7, -2.4 + Math.cos(-1.15) * 1.7];
  s.tick(({ fact, time }) => kit.put(revolve, ex, 0.06, ez, fact("door") ? time * 0.6 : 0.4));
  const ice = new Model();
  const cold = kit.glass(0xa8d8ff, 0.6);
  ice.turned(
    cold,
    0,
    0,
    0,
    [
      [0, 1.12],
      [0.6, 1.02],
      [1.6, 1.06],
      [2.5, 0.95],
      [2.8, 0.5],
      [2.85, 0.01],
    ],
    11,
  );
  for (let i = 0; i < 9; i++) ice.turned(cold, Math.sin(i * 0.7 - 2.6) * 1.02, 2.3, Math.cos(i * 0.7 - 2.6) * 1.02, [[-0.6 - (i % 3) * 0.3, 0.01], [0, 0.1]], 6); // prettier-ignore
  s.part(ice, ex, 0, ez, (n) => !n.fact("door"));
  // The founder's plinth.
  m.box(stone, 0.3, 0, -0.8, 2, 0.3, 1.9, 0.04).box(stone, 0.3, 0.3, -0.8, 1.6, 0.24, 1.5, 0.04).box(stone, 0.3, 0.54, -0.8, 1.25, 1.05, 1.15, 0.03).box(stone, 0.3, 1.59, -0.8, 1.45, 0.16, 1.35, 0.03).box(snow, 0.3, 0.3, -0.05, 1.9, 0.06, 0.3, 0.02); // prettier-ignore
  kit.board(kit.painted(256, 160, sign(["SIR BASIL", "LASTLY", "^founder, and furthermore"], "#f0dca8", "#4a5a50", "#c8a050")), 0.3, 1.08, -0.21, 0.95, 0.6); // prettier-ignore
  const bird = new Model();
  const grey = kit.plain(0x8a90a8, 0.7);
  bird.ball(grey, 0, 0.13, 0, 0.13, [1, 0.85, 1.4], 12).ball(grey, 0, 0.29, 0.13, 0.075, [1, 1, 1], 10).ball(kit.plain(0x4a8a7a, 0.4), 0, 0.22, 0.12, 0.07, [1, 0.6, 1], 10).ball(kit.plain(0xf09030, 0.5), 0, 0.28, 0.21, 0.025, [0.7, 0.7, 1.5], 6).box(grey, 0, 0.1, -0.24, 0.12, 0.03, 0.2); // prettier-ignore
  for (const a of [-1, 1]) bird.ball(kit.plain(0x18120e, 0.2), a * 0.06, 0.31, 0.16, 0.014).pipe(kit.plain(0xe0604a, 0.6), [[a * 0.05, 0.05, 0.02], [a * 0.05, -0.02, 0.04]], 0.01, 4); // prettier-ignore
  const pigeon = kit.mover(bird);
  const [px, py, pz] = s.at("pigeonbird");
  s.tick(({ fact, time, since }) => {
    const t = since("wings");
    if (fact("pigeon") && t > 3) kit.hide(pigeon);
    else if (fact("pigeon")) kit.put(pigeon, px + t * 3, py + t * 1.6 + 0.2 * Math.sin(t * 22), pz + t, 1.2);
    else kit.put(pigeon, px, py - 0.13, pz, 0.5 * Math.sin(Math.floor(time / 1.7) * 2.1), 0.12 * Math.max(0, Math.sin(time * 6)));
  }); // prettier-ignore
  // A straight face that somebody dropped.
  const [fx, , fz] = s.at("face");
  const mask = new Model().ball(kit.plain(0xf0dcc0, 0.4), 0, 0, 0, 0.17, [0.85, 1.1, 0.35], 14).box(kit.plain(0x3a2420, 0.6), 0, -0.08, 0.058, 0.13, 0.014, 0.01); // prettier-ignore
  for (const a of [-1, 1])
    mask.box(kit.plain(0x3a2420, 0.6), a * 0.055, 0.03, 0.055, 0.04, 0.012, 0.01);
  s.part(new Model().add(mask, 0, 0, 0, 0.3, 1.25, -0.9), fx, 0.14, fz, (n) => n.fact("straight.lost") && !n.fact("straight.taken")); // prettier-ignore
  // A running joke.
  const joke = new Model();
  const loud = kit.plain(0xff5a8a, 0.5);
  joke.ball(loud, 0, 0.36, 0, 0.23, [1, 1, 1], 14).ball(kit.plain(0xfff4e8, 0.4), 0, 0.3, 0.13, 0.13, [1.1, 0.55, 0.8], 12).turned(kit.plain(0xffc040, 0.5), 0, 0.55, 0, [[0, 0.17], [0.34, 0.01]], 10).ball(kit.plain(0x4ac0e0, 0.4), 0, 0.91, 0, 0.05); // prettier-ignore
  for (const a of [-1, 1]) joke.ball(kit.plain(0xffffff, 0.3), a * 0.08, 0.44, 0.18, 0.055, [1, 1.2, 0.6], 9).ball(kit.plain(0x18120e, 0.3), a * 0.075, 0.44, 0.215, 0.025, [1, 1.3, 0.6], 7); // prettier-ignore
  const [body, legL, legR] = [kit.mover(joke), ...[0, 1].map(() => kit.mover(new Model().pipe(loud, [[0, 0.18, 0], [0, 0.05, 0]], 0.03, 6).ball(kit.plain(0x4ac0e0, 0.4), 0, 0.04, 0.05, 0.06, [0.8, 0.6, 1.5], 8)))] as [number, number, number]; // prettier-ignore
  s.tick(({ fact, time }) => {
    const spot = s.place.things["joke1"]!;
    if (fact("joke.caught")) {
      for (const slot of [body, legL, legR]) kit.hide(slot);
      s.moved.delete("joke1");
      return;
    }
    // Through from left to right, behind the fountain and back again.
    const t = (time % 9) / 9;
    const out = t < 0.5;
    const k = out ? t * 2 : 2 - t * 2;
    const x = -7.6 + k * 14;
    const z = out ? spot[2] + 0.6 : spot[2] - 0.2;
    const hop = Math.abs(Math.sin(time * 9)) * 0.12;
    const yaw = out ? Math.PI / 2 : -Math.PI / 2;
    kit.put(body, x, hop, z, yaw + 0.3 * Math.sin(time * 4), 0, 0.12 * Math.sin(time * 9));
    kit.put(legL, x, hop, z + 0.07, yaw, Math.sin(time * 18) * 0.9);
    kit.put(legR, x, hop, z - 0.07, yaw, -Math.sin(time * 18) * 0.9);
    s.moved.set("joke1", [x, 0.4 + hop, z]);
  });
  // The fountain: three fish at the same drop.
  const [ox, , oz] = s.at("fountain");
  m.turned(stone, ox, 0, oz, [[0, 0.01], [0, 1.15], [0.42, 1.2], [0.5, 1.28], [0.56, 1.24], [0.5, 1.02], [0.36, 1.0], [0.36, 0.01]], 26); // prettier-ignore
  m.turned(kit.glass(0xa8d8ff, 0.7), ox, 0, oz, [[0.44, 1.02], [0.47, 0.3], [0.48, 0.01]], 22).turned(stone, ox, 0.3, oz, [[0, 0.3], [0.5, 0.16], [0.9, 0.3], [0.96, 0.32], [0.96, 0.01]], 16); // prettier-ignore
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.5;
    const f = new Model().ball(stone, 0, 0.14, 0, 0.14, [0.7, 0.9, 1.7], 12).cut(stone, 0, 0.34, -0.24, [[-0.02, -0.1], [0.02, -0.1], [0.1, 0.14], [-0.1, 0.14]], 0.05).ball(kit.plain(0x28242a, 0.3), 0.08, 0.2, 0.12, 0.02).ball(kit.plain(0x28242a, 0.3), -0.08, 0.2, 0.12, 0.02); // prettier-ignore
    f.pipe(
      kit.plain(0xc8e8ff, 0.12),
      [
        [0, 0.17, 0.24],
        [0, 0.32, 0.5],
        [0, 0.2, 0.72],
        [0, -0.7, 0.9],
      ],
      0.035,
      7,
    );
    m.add(f, ox + Math.sin(a) * 0.12, 1.24, oz + Math.cos(a) * 0.12, a);
  }
  m.ball(snow, ox, 1.62, oz, 0.13, [1.2, 0.6, 1.2]);
  // The kiosk.
  const [kx, , kz] = s.at("kiosk");
  const k = new Model();
  const green = kit.of("wood", 0x2f6a5a);
  k.box(green, 0, 0, 0, 1.8, 1.0, 1.3, 0.03).box(green, 0, 1, -0.55, 1.8, 1.3, 0.1).box(green, -0.86, 1, 0, 0.08, 1.3, 1.2).box(green, 0.86, 1, 0, 0.08, 1.3, 1.2).box(warm, 0, 1.0, -0.48, 1.6, 1.25, 0.03); // prettier-ignore
  k.box(kit.of("cloth", 0xe0a030), 0, 2.3, 0.15, 2.2, 0.1, 1.9, 0.03).turned(green, 0, 2.4, 0, [[0, 1.2], [0.5, 0.15], [0.7, 0.05]], 6).box(snow, 0, 2.4, 0.2, 2.1, 0.09, 1.7, 0.04).box(dark, 0, 1.0, 0.7, 1.9, 0.05, 0.35, 0.01); // prettier-ignore
  for (let i = 0; i < 5; i++) k.box(kit.of("paper", i % 2 ? 0xe8dcc0 : 0xd8ccb4), -0.68 + i * 0.34, 1.05, 0.7, 0.28, 0.05 + (i % 3) * 0.04, 0.26, 0.004); // prettier-ignore
  k.add(sheet(s, ["YESTERDAY'S", "PAPERS"], 1.4, 0.46, "#2a2430", "#f4e4bc"), 0, 0.55, 0.66);
  m.add(k, kx, 0, kz - 0.1, 0.5);
  s.light({ at: [kx + 0.5, 1.9, kz + 1], hex: 0xffb458, power: 10, range: 5 });
  // The fir with its candles.
  const [tx, , tz] = s.at("tree");
  fir(kit, m, tx, 0, tz, 4.6);
  for (let i = 0; i < 44; i++) {
    const h = 0.1 + (i / 44) * 0.8;
    const a = i * 2.4;
    const up = 0.65 + h * 3.9;
    // On the widest branch at this height (the measures of `fir`).
    let r = 0.05;
    for (let tier = 0; tier < 5; tier++) {
      const [low, wide, high] = [4.6 * (0.16 + tier * 0.14), 1.242 * (1 - tier * 0.16), 1.472 * (1 - tier * 0.07)]; // prettier-ignore
      if (up > low - 0.05) r = Math.max(r, wide * 0.9 * (1 - (up - low) / high));
    }
    const [x, y, z] = [tx + Math.sin(a) * r, up, tz + Math.cos(a) * r];
    if (i % 3) m.ball(kit.glow(0xffd070, 6), x, y, z, 0.036, [0.8, 1.6, 0.8], 6);
    else
      m.ball(
        kit.brass([0xd83a30, 0xe8b040, 0x4a9ac0][(i / 3) % 3]!, 0.25),
        x,
        y - 0.06,
        z,
        0.075,
        [1, 1, 1],
        10,
      );
  }
  m.ball(kit.glow(0xffe090, 8), tx, 4.68, tz, 0.13, [1, 1, 0.5], 8);
  s.light({ at: [tx - 0.4, 2, tz + 1.8], hex: 0xffc068, power: 30, range: 8, dry: true });
  lampPost(kit, m, -5.5, 0, -1.6, 3.2);
  lampPost(kit, m, 6.3, 0, 2.9, 3.2);
  s.light({ at: [-5.5, 3.2, -1.4], hex: 0xffb458, power: 46, range: 10 });
  s.light({ at: [6.3, 3.2, 2.9], hex: 0xffb458, power: 46, range: 10 });
  s.light({ at: [3, 2.2, -3.4], hex: 0xffa850, power: 18, range: 7 });
  s.light({ at: [ex - 0.6, 2, ez + 0.6], hex: 0xffa850, power: 16, range: 6 });
  s.light({ at: [-3, 9, 10], to: [0, 0.6, -1], hex: 0xc8d4ff, power: 480, range: 30, wide: 0.72, shadow: true, dry: true }); // prettier-ignore
  // Roofs behind.
  for (let i = 0; i < 7; i++) m.add(house(kit, { w: 2.6, h: 3.4 + ((i * 7) % 3), hex: [0xb87858, 0x8a9ab0, 0xc8a878][i % 3]!, roof: 0x5a4a5a, lit: 0.5 }, i + 40), -11 + i * 3.7, 0, -11.5 - (i % 2) * 1.5, 0.1 * (i - 3)); // prettier-ignore
  heap(m, snow, 0, -3, -34, 60, 13, 14, 9);
  snowfall(s, -11, 11, -7, 8, 9, 460);
}

/** Someone important, in oils. */
export const portrait =
  (n: number): Draw =>
  (c, w, h) => {
    c.fillStyle = ["#3a4a3a", "#5a3a30", "#2f3f5a"][n % 3]!;
    c.fillRect(0, 0, w, h);
    c.fillStyle = ["#2a2430", "#6a2430", "#2f5a4a"][n % 3]!;
    c.beginPath();
    c.ellipse(w / 2, h * 1.02, w * 0.42, h * 0.38, 0, 0, 7);
    c.fill();
    c.fillStyle = "#f4ecd8";
    c.fillRect(w * 0.43, h * 0.64, w * 0.14, h * 0.14);
    c.fillStyle = ["#e0b090", "#a87050", "#f0c8a8"][n % 3]!;
    c.beginPath();
    c.ellipse(w / 2, h * 0.44, w * 0.2, h * 0.2, 0, 0, 7);
    c.fill();
    c.fillStyle = ["#d8d0c8", "#3a2a24", "#a86a38"][n % 3]!;
    c.beginPath();
    c.ellipse(w / 2, h * 0.29, w * 0.21, h * 0.09, 0, 0, 7);
    c.fill();
    c.beginPath();
    c.ellipse(w * 0.44, h * 0.53, w * 0.08, h * 0.025, 0.3, 0, 7);
    c.ellipse(w * 0.56, h * 0.53, w * 0.08, h * 0.025, -0.3, 0, 7);
    c.fill();
    c.fillStyle = "#2a1c1c";
    for (const x of [0.42, 0.58]) {
      c.beginPath();
      c.arc(w * x, h * 0.42, w * 0.022, 0, 7);
      c.fill();
    }
  };
export function bank(s: Set): void {
  const { kit, m } = s;
  s.air({ ambient: 0xa0b0a0, ambientPower: 0.45, fog: 0x1c2420, exposure: 1.12 });
  const paper = kit.of("plaster", 0x6a9078);
  const marble = kit.of("stone", 0xe8e0d0);
  const oak = kit.of("wood", 0x6a3a22);
  const dark = kit.of("wood", 0x3f2418);
  const brass = kit.brass();
  const steel = kit.brass(0xb0bcc4, 0.32);
  const inside = new Model();
  m.box(kit.of("tile", 0xc8c0a8), 0, -0.2, 0.6, 16, 0.2, 11);
  wall(m, paper, -7, 7, -4, 7, [[3.9, 3.4, 0.3, 3.4]]);
  side(m, paper, -7, -4, 4.6, 7, [[0.9, 1.4, 0, 2.5]]);
  side(m, paper, 7, -4, 4.6, 7);
  m.add(door(kit, { wood: kit.of("wood", 0x2f5a4a), frame: dark, pane: kit.glow(0x35507c, 0.7), h: 2.42 }), -7, 0, 0.9, Math.PI / 2); // prettier-ignore
  m.box(marble, 0, 0, -3.94, 14, 0.36, 0.14, 0.02).box(marble, 0, 4.9, -3.86, 14, 0.4, 0.32, 0.05);
  for (const x of [-4.6, 1.6, 6.4]) m.turned(marble, x, 0, -3.8, [[0, 0.01], [0, 0.34], [0.2, 0.32], [0.3, 0.24], [4.5, 0.2], [4.65, 0.32], [4.9, 0.36], [4.9, 0.01]], 18); // prettier-ignore
  m.hole(paper, 3.9, 2, -4.12, 1.72, 1.5, 0.24);
  // The vault: a round hole, a door as thick as a mattress, and behind it what they keep.
  const [vx, vy] = s.at("vaultdoor");
  m.disc(steel, vx, vy, -3.98, 1.85, 0.2, 40, 1.45);
  for (let i = 0; i < 16; i++) m.ball(steel, vx + Math.sin(i * 0.3927) * 1.65, vy + Math.cos(i * 0.3927) * 1.65, -3.86, 0.06, [1, 1, 0.6], 8); // prettier-ignore
  inside
    .box(kit.of("wall", 0x4a5a78), 0, 0, -2.4, 4, 4, 0.1)
    .box(kit.of("planks", 0x8a6a4a), 0, 0, -1.2, 4, 0.05, 2.4);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) inside.box(brass, -1.35 + c * 0.54, 0.6 + r * 0.56, -2.3, 0.48, 0.5, 0.12, 0.02).ball(steel, -1.35 + c * 0.54, 0.84 + r * 0.56, -2.22, 0.03); // prettier-ignore
  m.add(inside, vx, 0, -4);
  s.light({ at: [vx, 2.6, -5], hex: 0xffe0a0, power: 9, range: 4 });
  const plug = new Model();
  plug.disc(steel, 0, 0, 0, 1.46, 0.36, 40).disc(brass, 0, 0, 0.16, 1.2, 0.08, 36, 1.08).disc(kit.of("metal", 0x7a8a92), 0, 0, 0.15, 1.05, 0.06, 32); // prettier-ignore
  for (let i = 0; i < 8; i++)
    plug.add(
      new Model().box(steel, 0, 0.98, 0, 0.13, 0.4, 0.1, 0.02),
      0,
      0,
      0.23,
      0,
      1,
      0,
      i * 0.785,
    );
  plug.ball(brass, 0.55, 0.45, 0.24, 0.13, [1, 1, 0.6]);
  const wheel = new Model().ring(brass, 0, 0, 0, 0.42, 0.045, 28).ball(brass, 0, 0, 0, 0.12);
  for (let i = 0; i < 5; i++)
    wheel.pipe(
      brass,
      [
        [0, 0, 0],
        [Math.sin(i * 1.2566) * 0.56, Math.cos(i * 1.2566) * 0.56, 0],
      ],
      0.025,
      6,
    );
  const [plugSlot, wheelSlot] = [kit.mover(plug), kit.mover(wheel)];
  let open = -1;
  s.tick(({ dt, fact, time }) => {
    const want = fact("vault") ? 1 : 0;
    open =
      open < 0 ? want : open + Math.sign(want - open) * Math.min(Math.abs(want - open), dt * 0.4);
    const spin = Math.min(1, open * 2.5) * 5;
    const a = Math.max(0, open - 0.35) * 2.9;
    const [hx, hz] = [vx + 1.5, -3.8];
    const [c, n] = [Math.cos(a), Math.sin(a)];
    kit.put(plugSlot, hx - 1.5 * c, vy, hz + 1.5 * n, a);
    kit.put(wheelSlot, hx - 1.5 * c + 0.36 * n, vy, hz + 1.5 * n + 0.36 * c, a, 0, spin + (fact("vault") ? 0 : 0.02 * Math.sin(time * 2))); // prettier-ignore
  });
  // Mr Dunn's desk: everything on it stands for him, and slides.
  m.box(oak, -1.1, 0, -1.5, 4.8, 1.05, 0.8).box(kit.of("cloth", 0x2f6a4a), -1.1, 1.05, -1.5, 4.7, 0.03, 0.8).box(dark, -1.1, 1.0, -1.5, 5, 0.06, 1.0, 0.02).box(dark, -1.1, 0, -1.45, 4.9, 0.16, 0.86); // prettier-ignore
  for (let i = 0; i < 5; i++) m.box(dark, -2.98 + i * 0.94, 0.26, -1.09, 0.76, 0.6, 0.03, 0.012).box(oak, -2.98 + i * 0.94, 0.33, -1.075, 0.6, 0.46, 0.03, 0.01); // prettier-ignore
  kit.board(kit.painted(384, 72, sign(["Mr DUNN, BALANCES"], "#f6e2b0", "#2a3a30", "#d9a648")), -1.1, 0.56, -1.04, 1.7, 0.32); // prettier-ignore
  for (const a of [-3.3, 1.1]) m.post(brass, a, 1.08, -1.75, 0.03, 0.7).ball(kit.glow(0xffe0a0, 5), a, 1.86, -1.75, 0.13).turned(kit.of("metal", 0x2f6a4a), a, 1.8, -1.75, [[0, 0.24], [0.16, 0.12], [0.2, 0.01]], 16); // prettier-ignore
  const [sx, sy, sz] = s.at("scales");
  m.turned(
    brass,
    sx,
    1.08,
    sz,
    [
      [0, 0.01],
      [0, 0.2],
      [0.05, 0.18],
      [0.1, 0.04],
      [0.72, 0.03],
    ],
    14,
  ).ball(brass, sx, 1.84, sz, 0.05);
  const beam = kit.mover(new Model().box(brass, 0, -0.015, 0, 0.9, 0.03, 0.03));
  const pan = (): number => kit.mover(new Model().turned(brass, 0, -0.5, 0, [[0, 0.01], [0.02, 0.12], [0.06, 0.17], [0.065, 0.15], [0.03, 0.01]], 14).pipe(brass, [[0, 0, 0], [0.15, -0.44, 0]], 0.006, 4).pipe(brass, [[0, 0, 0], [-0.15, -0.44, 0]], 0.006, 4)); // prettier-ignore
  const pans = [pan(), pan()];
  s.tick(({ fact, time }) => {
    const a = fact("dunn") ? 0.03 * Math.sin(time * 1.2) : 0.34 + 0.02 * Math.sin(time * 2);
    kit.put(beam, sx, sy + 0.17, sz, 0, 0, a);
    pans.forEach((slot, i) => kit.put(slot, sx + (i ? 1 : -1) * 0.44 * Math.cos(a), sy + 0.17 + (i ? 1 : -1) * 0.44 * Math.sin(a), sz)); // prettier-ignore
  });
  const [bx, , bz] = s.at("books");
  const books = new Model();
  [0x7a2a30, 0x2f5a6a, 0xc88a3a, 0x3f6a4a, 0x7a2a30].forEach((hex, i) => books.box(kit.of("cloth", hex), Math.sin(i * 3) * 0.05, i * 0.12, 0, 0.5, 0.1, 0.36, 0.01, i * 0.12).box(kit.of("paper", 0xf4ecd8), Math.sin(i * 3) * 0.05 + 0.02, i * 0.12 + 0.012, 0.01, 0.48, 0.076, 0.36, 0, i * 0.12)); // prettier-ignore
  const pile = kit.mover(books);
  // A rubber plant that has got used to it.
  const [px, , pz] = s.at("plant");
  const plant = new Model();
  plant.turned(kit.of("plaster", 0xb5653a), 0, 0, 0, [[0, 0.01], [0, 0.3], [0.5, 0.42], [0.52, 0.46], [0.6, 0.46], [0.6, 0.38], [0.54, 0.01]], 18).pipe(kit.of("wood", 0x6a4a2c), [[0, 0.5, 0], [0.04, 1.4, 0], [0, 2.5, 0]], 0.045, 7); // prettier-ignore
  for (let i = 0; i < 13; i++) plant.add(new Model().ball(kit.of("leaf", i % 2 ? 0x2f7a4a : 0x3f8a52), 0, 0.02, 0.32, 0.32, [0.42, 0.07, 1], 10), 0, 0.95 + i * 0.13, 0, i * 2.4, 1 - i * 0.03, -0.5); // prettier-ignore
  const green = kit.mover(plant);
  s.tick(({ fact, time }) => {
    const lean = fact("dunn") ? 0 : 1;
    kit.put(pile, bx, 1.08, bz, -0.1, 0, lean * -0.1);
    kit.put(green, px, 0, pz, 0, 0, lean * 0.2 + 0.012 * Math.sin(time));
  });
  // Three presidents, each with a little less neck.
  for (let i = 0; i < 2; i++) {
    const x = [-3.1, 0.75][i]!;
    m.box(brass, x, 2.5, -3.97, 0.95, 1.2, 0.06, 0.02);
    kit.board(kit.painted(160, 208, portrait(i)), x, 3.1, -3.93, 0.8, 1.05);
  }
  // A rope for a queue of nobody.
  for (const x of [-1.8, 0.6, 3]) m.turned(brass, x, 0, 1.6, [[0, 0.01], [0, 0.2], [0.05, 0.17], [0.09, 0.03], [0.95, 0.03], [0.98, 0.07], [1.08, 0.05], [1.1, 0.01]], 14); // prettier-ignore
  for (const x of [-1.8, 0.6]) m.pipe(kit.of("cloth", 0xb8322a), [[x, 0.93, 1.6], [x + 0.6, 0.72, 1.62], [x + 1.2, 0.64, 1.62], [x + 1.8, 0.72, 1.62], [x + 2.4, 0.93, 1.6]], 0.045, 8); // prettier-ignore
  kit.board(kit.painted(256, 192, sign(["PLEASE", "KEEP YOUR", "BALANCE"], "#2f4a3a", "#f4ecd2", "#c89848")), -1.2, 3.1, -3.9, 1.3, 0.98); // prettier-ignore
  m.box(brass, -1.2, 2.55, -3.97, 1.42, 1.1, 0.05);
  m.box(kit.of("cloth", 0x9a2f2a), -0.4, 0, 1.6, 9, 0.012, 2.6);
  for (const x of [-3.2, 0.9]) m.add(hanging(kit, 0x2f6a4a, 2, 1.25), x, 3.4, -0.9);
  s.light({ at: [-3.2, 3.2, -0.7], hex: 0xffcc80, power: 34, range: 9 });
  s.light({ at: [0.9, 3.2, -0.7], hex: 0xffcc80, power: 34, range: 9 });
  stageLight(s, 0xfff0d0, 560);
}

const gear = (r: number, teeth: number, mat: MaterialId): Model => {
  const g = new Model()
    .disc(mat, 0, 0, 0, r, 0.1, 30, r * 0.78)
    .disc(mat, 0, 0, 0, r * 0.2, 0.16, 14);
  for (let i = 0; i < 5; i++)
    g.add(new Model().box(mat, 0, 0, 0, r * 0.12, r * 0.82, 0.07), 0, 0, 0, 0, 1, 0, i * 1.2566);
  for (let i = 0; i < teeth; i++) g.add(new Model().box(mat, 0, r * 0.97, 0, (r * 3) / teeth, r * 0.13, 0.1), 0, 0, 0, 0, 1, 0, (i / teeth) * 6.2832); // prettier-ignore
  return g;
};
export function tower(s: Set): void {
  const { kit, m } = s;
  s.air({
    ambient: 0x9088b0,
    ambientPower: 0.36,
    fog: 0x2a2030,
    fogDensity: 0.012,
    exposure: 1.35,
  });
  const brick = kit.of("brick", 0x8a5a4a);
  const beamwood = kit.of("wood", 0x5a3a26);
  const brass = kit.brass();
  const iron = kit.of("metal", 0x3b4048);
  m.box(kit.of("planks", 0x9a6a44), 0, -0.2, 0.6, 16, 0.2, 11);
  wall(m, brick, -7, 7, -4, 7, [[-1.4, 4.2, 1.1, 4.2]]);
  side(m, brick, -7, -4, 4.6, 7);
  side(m, brick, 7, -4, 4.6, 7);
  for (const x of [-4.2, 1.6, 6.6]) m.box(beamwood, x, 0, -3.8, 0.34, 7, 0.34, 0.04);
  m.box(beamwood, 0, 5.45, -3.6, 14, 0.36, 0.4, 0.05).box(
    beamwood,
    0,
    5.6,
    -0.6,
    14,
    0.34,
    0.36,
    0.05,
  );
  m.hole(brick, -1.4, 3.2, -4.12, 2.12, 1.86, 0.24);
  // The face, from behind: it lights the whole room, and the town reads the other side.
  const [fx, fy] = s.at("bigface");
  kit.board(kit.painted(512, 512, (c, w, h) => {
    c.translate(w, 0);
    c.scale(-1, 1);
    dial(null, "#ffe2a4", "#7a4a2a")(c, w, h);
  }, 1.5), fx, fy, -4.1, 3.7, 3.7, 0, 0, true); // prettier-ignore
  m.disc(brass, fx, fy, -3.98, 2.02, 0.16, 48, 1.8);
  for (let i = 0; i < 12; i++) m.add(new Model().box(iron, 0, 0.5, 0, 0.045, 1.32, 0.05), fx, fy, -4.02, 0, 1, 0, (i / 12) * 6.2832); // prettier-ignore
  m.disc(iron, fx, fy, -4.0, 0.52, 0.06, 30, 0.44);
  const hand = (long: number, wide: number): number => kit.mover(new Model().box(kit.plain(0x2a1c20, 0.6), 0, -0.25, 0, wide, long + 0.25, 0.03, 0.01).ball(brass, 0, 0, 0, 0.09)); // prettier-ignore
  const [big, small] = [hand(1.5, 0.09), hand(0.95, 0.13)];
  s.tick(({ time, fact, since }) => {
    // Five to twelve, from behind. When she lets it run, it runs.
    const run = since("clock") < 5 ? since("clock") : 0;
    const tick =
      fact("act5") && fact("pause") ? 0.006 * Math.sin(time * 3) : 0.012 * (Math.floor(time) % 2);
    const at = 5 / 60 - run * 0.4;
    kit.put(big, fx, fy, -3.9, 0, 0, -(at * 6.2832 + tick));
    kit.put(small, fx, fy, -3.94, 0, 0, -((5 / 60 / 12) * 6.2832) - run * 0.2);
  });
  // The works.
  const [wx, wy, wz] = s.at("wheels");
  const wheels: [number, number, number, number, number][] = [];
  for (const [x, y, z, r, teeth, dir, hex] of [[0, 0.55, 0, 1.05, 30, 1, 0xd9a648], [-1.3, -0.35, 0.05, 0.52, 15, -2, 0xc87848], [1.0, -0.75, 0.05, 0.62, 18, -1.67, 0xb0bcc4], [-0.95, 1.6, -0.05, 0.42, 12, -2.5, 0xb0bcc4], [-2.05, 0.2, 0.1, 0.38, 11, 2.7, 0xd9a648]] as const) wheels.push([kit.mover(gear(r, teeth, kit.brass(hex, 0.36))), wx + x, wy + y, wz + z, dir]); // prettier-ignore
  m.box(iron, wx - 0.4, 0, wz - 0.3, 3.4, 0.16, 0.9, 0.03).box(iron, wx - 2.0, 0, wz - 0.3, 0.14, 4.6, 0.14).box(iron, wx + 1.3, 0, wz - 0.3, 0.14, 4.6, 0.14).box(iron, wx - 0.35, 4.55, wz - 0.3, 3.5, 0.14, 0.14); // prettier-ignore
  let turn = 0;
  s.tick(({ dt, fact, time }) => {
    const run = fact("ida") && !(fact("act5") && fact("pause"));
    turn += run ? dt * 0.5 : 0;
    const stuck = run ? 0 : 0.012 * Math.sin(time * 13) * Math.max(0, Math.sin(time * 1.5));
    for (const [slot, x, y, z, dir] of wheels) kit.put(slot, x, y, z, 0, 0, (turn + stuck) * dir);
  });
  // The bell, and what is in it.
  const [bx, by, bz] = s.at("towerbell");
  const bronze = kit.brass(0xb87838, 0.35);
  const bell = new Model().turned(bronze, 0, 0, 0, [[-1.15, 0.86], [-1.2, 0.9], [-1.05, 0.88], [-0.75, 0.66], [-0.25, 0.52], [-0.05, 0.4], [0, 0.12], [0, 0.01]], 26).turned(kit.of("metal", 0x3a2418), 0, 0, 0, [[-0.3, 0.01], [-0.35, 0.45], [-1.12, 0.84]], 24).ball(iron, 0, -1.12, 0, 0.14).turned(bronze, 0, 0, 0, [[-0.68, 0.64], [-0.66, 0.67], [-0.62, 0.62]], 26); // prettier-ignore
  const ring = kit.mover(bell);
  m.box(beamwood, bx, by + 0.98, bz, 3, 0.26, 0.26, 0.03).box(beamwood, bx - 1.4, 0, bz, 0.24, by + 1, 0.24, 0.03).box(beamwood, bx + 1.4, by + 0.9, bz, 0.24, 1.2, 0.24, 0.03); // prettier-ignore
  m.pipe(kit.of("cloth", 0xd8b878), [[bx + 0.5, by + 0.9, bz + 0.1], [bx + 0.6, 1.2, bz + 0.2], [bx + 0.62, 0.7, bz + 0.2]], 0.025, 6).pipe(kit.of("cloth", 0xb8322a), [[bx + 0.62, 1.15, bz + 0.2], [bx + 0.62, 0.72, bz + 0.2]], 0.045, 7); // prettier-ignore
  s.tick(({ since, time, fact }) => {
    const t = Math.min(since("bell"), since("boom"), since("soprano"));
    const a = t < 6 ? 0.35 * Math.sin(t * 3.2) * (1 - t / 6) : 0.008 * Math.sin(time);
    const hum = fact("soprano.taken") ? 0 : 0.006 * Math.sin(time * 50);
    kit.put(ring, bx, by + 0.95, bz, 0, 0, a + hum);
  });
  // The bench.
  table(m, beamwood, 1.7, 0, -2.2, 2.1, 0.95, 0.8);
  m.disc(brass, 1.2, 1.06, -2.0, 0.12, 0.04, 16, 0.07).ball(kit.of("metal", 0xc8433a), 2.2, 1.02, -2.2, 0.08, [1, 1, 1]).box(iron, 2.45, 0.95, -2.1, 0.34, 0.04, 0.06, 0, 0.5).turned(kit.of("metal", 0x3f7a78), 1.0, 0.95, -2.35, [[0, 0.01], [0, 0.09], [0.16, 0.08], [0.24, 0.015], [0.34, 0.01]], 12); // prettier-ignore
  // The telescope, a hammock, a spare face, the stairs.
  const [tx, , tz] = s.at("telescope");
  for (let i = 0; i < 3; i++) m.pipe(beamwood, [[tx, 1.15, tz], [tx + Math.sin(i * 2.094) * 0.48, 0, tz + Math.cos(i * 2.094) * 0.48]], 0.03, 6); // prettier-ignore
  m.add(new Model().turned(brass, 0, 0, 0, [[-0.6, 0.01], [-0.6, 0.07], [-0.35, 0.07], [-0.35, 0.1], [0.2, 0.1], [0.2, 0.135], [0.8, 0.135], [0.85, 0.16], [0.88, 0.16], [0.88, 0.01]], 16), tx, 1.3, tz, 0.5, 1, 0.9); // prettier-ignore
  const cloth = kit.of("cloth", 0x3f8a9a);
  const [hx, hy, hz] = s.at("hammock");
  m.sheet(cloth, [-0.36, -0.2, 0, 0.2, 0.36].map((b) => Array.from({ length: 11 }, (_, i): V3 => {
    const a = i / 10 - 0.5;
    return [hx + a * 2.6, hy + 0.55 - (0.25 - a * a) * 3.1 + b * b * 1.6 * (1 - Math.abs(a)), hz + b * (1.4 - Math.abs(a) * 1.8)];
  }))); // prettier-ignore
  for (const a of [-1, 1]) m.pipe(kit.of("cloth", 0xd8b878), [[hx + a * 1.3, hy + 0.55, hz], [hx + a * 1.62, hy + 1.0, hz]], 0.02, 5).box(beamwood, hx + a * 1.65, 0, hz, 0.14, 2.3, 0.14, 0.02); // prettier-ignore
  m.ball(kit.of("cloth", 0xf4ecd8), hx + 0.55, hy + 0.12, hz, 0.2, [1.3, 0.5, 1], 12);
  const [gx, gy, gz] = s.at("facespare");
  const spare = new Model()
    .disc(brass, 0, 0, 0, 0.5, 0.06, 30)
    .add(sheet(s, [""], 0.01, 0.01), 0, 0, 0);
  s.part(new Model().add(spare, 0, 0, 0, 0.5, 1, -0.2), gx, gy, gz, (n) => !n.fact("face.given"));
  const faceMat = kit.painted(256, 256, dial(null));
  const faceModel = new Model();
  const n = 28;
  const verts: number[] = [0, 0, 0.034, 0, 0, 1, 0.5, 0.5];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    verts.push(
      Math.cos(a) * 0.45,
      Math.sin(a) * 0.45,
      0.034,
      0,
      0,
      1,
      0.5 + Math.cos(a) * 0.5,
      0.5 - Math.sin(a) * 0.5,
    );
    if (i) index.push(0, i, i + 1);
  }
  faceModel.copies.push([
    faceMat,
    { vertices: new Float32Array(verts), indices: new Uint32Array(index) },
  ]);
  s.part(
    new Model().add(faceModel, 0, 0, 0, 0.5, 1, -0.2),
    gx,
    gy,
    gz,
    (now) => !now.fact("face.given"),
  );
  const [sx, , sz] = s.at("fromtower");
  m.box(kit.plain(0x120c10, 1), sx, 0.0, sz, 1.9, 0.008, 1.5);
  for (const [x, z, w, d] of [[-1, 0, 0.08, 1.6], [0, -0.78, 2, 0.08]] as const) m.box(beamwood, sx + x, 0.9, sz + z, w, 0.09, d, 0.02); // prettier-ignore
  for (const [x, z] of [[-1, -0.78], [-1, 0.78], [1, -0.78], [0, -0.78]] as const) m.box(beamwood, sx + x, 0, sz + z, 0.1, 1.05, 0.1, 0.02).ball(brass, sx + x, 1.1, sz + z, 0.07); // prettier-ignore
  for (let i = 0; i < 4; i++)
    m.box(kit.of("planks", 0xb8884e), sx + 0.85 - i * 0.28, -0.06 - i * 0.2, sz, 0.3, 0.06, 1.4);
  s.light({ at: [fx, fy, -2.6], hex: 0xffd890, power: 60, range: 11, dry: true });
  s.light({ at: [wx - 0.6, 3.6, -1.2], hex: 0xffb060, power: 26, range: 7 });
  m.add(hanging(kit, 0xc87848, 2, 1.1), 1.7, 3.3, -1.7);
  s.light({ at: [1.7, 3.1, -1.6], hex: 0xffb866, power: 22, range: 6 });
  stageLight(s, 0xd8d0ff, 420, [4, 7.5, 8]);
}

export function opera(s: Set): void {
  const { kit, m } = s;
  s.air({ ambient: 0xa07090, ambientPower: 0.34, fog: 0x2a1020, exposure: 1.12 });
  const velvet = kit.of("cloth", 0xa8242e);
  const gold = kit.brass(0xe0ac48, 0.38);
  const dark = kit.of("wood", 0x4a1f1a);
  const boards = kit.of("planks", 0xb07a4a);
  // The stage and what frames it.
  m.box(boards, 0, -0.2, -1.6, 15, 0.2, 9.6)
    .box(dark, 0, -1.4, 3.3, 16, 1.4, 0.2)
    .box(gold, 0, -0.12, 3.42, 16, 0.14, 0.12, 0.03);
  m.box(kit.of("plaster", 0x5a7ab8), 0, -0.2, -5.4, 16, 8, 0.1);
  const cream = kit.of("plaster", 0xf0d8b0);
  for (const a of [-1, 1]) {
    m.box(cream, a * 7.3, -0.2, 1.8, 1.4, 6.6, 0.8, 0.05).box(
      gold,
      a * 6.66,
      0,
      2.0,
      0.12,
      5.9,
      0.7,
      0.03,
    );
    m.turned(
      gold,
      a * 7.3,
      5.4,
      2.2,
      [
        [0, 0.2],
        [0.2, 0.4],
        [0.5, 0.45],
        [0.6, 0.1],
      ],
      16,
    );
    // Curtains, tied back.
    m.sheet(velvet, Array.from({ length: 12 }, (__, i) => Array.from({ length: 19 }, (_, k): V3 => {
      const y = 5.8 - i * 0.53;
      const t = k / 18;
      const pinch = 1 - 0.52 * Math.exp(-((y - 1.9) ** 2) * 0.8);
      const wide = 1.9 * pinch + 0.12 * Math.max(0, 1.2 - y);
      return [a * (6.7 - t * wide), y, 1.45 + 0.14 * Math.sin(t * 30 + y * 0.4) * (0.6 + 0.4 * pinch)];
    }))); // prettier-ignore
    m.pipe(gold, [[a * 6.75, 2.15, 1.7], [a * 6.2, 1.86, 1.78], [a * 5.75, 1.92, 1.72]], 0.06, 8).ball(gold, a * 6.2, 1.72, 1.8, 0.1).turned(gold, a * 6.2, 1.36, 1.8, [[0, 0.1], [0.3, 0.04]], 10); // prettier-ignore
  }
  m.box(cream, 0, 5.7, 1.8, 16, 1.6, 0.8, 0.05).box(gold, 0, 5.62, 2.15, 13.2, 0.14, 0.2, 0.03);
  m.sheet(velvet, Array.from({ length: 5 }, (__, i) => Array.from({ length: 73 }, (_, k): V3 => {
    const t = k / 72;
    const swag = Math.abs(Math.sin(t * Math.PI * 7));
    return [-6.7 + t * 13.4, 5.8 - i * (0.14 + 0.16 * swag), 1.62 + 0.07 * Math.sin(t * 150) + i * 0.02];
  }))); // prettier-ignore
  for (let i = 0; i <= 7; i++) m.ball(gold, -6.7 + i * 1.914, 5.2, 1.74, 0.07).turned(gold, -6.7 + i * 1.914, 4.94, 1.74, [[0, 0.08], [0.22, 0.03]], 8); // prettier-ignore
  // The sea, in four rows, worked from the side.
  const foam = kit.of("paper", 0xf0f8f4);
  const rows: number[] = [];
  [
    [0x3a6aa8, 0],
    [0x4a8ac0, 1],
    [0x5aa8cc, 2],
    [0x86cfd0, 3],
  ].forEach(([hex, i]) => {
    const w = new Model();
    const crest: [number, number][] = Array.from({ length: 61 }, (_, k) => [-7 + (k / 60) * 14, 1.25 - i! * 0.24 + 0.17 * Math.abs(Math.sin(k * 0.35 + i! * 0.8))]); // prettier-ignore
    w.cut(
      kit.of("paper", hex!),
      0,
      0,
      0,
      [[-7, 0], [7, 0], ...crest.toReversed()].toReversed() as [number, number][],
      0.05,
    );
    w.cut(
      foam,
      0,
      0,
      0.03,
      [...crest, ...crest.toReversed().map(([x, y]) => [x, y - 0.07] as [number, number])],
      0.03,
    );
    rows.push(kit.mover(w));
  });
  const ship = new Model();
  ship.cut(kit.of("paper", 0x7a3a28), 0, 0, 0, [[-0.9, 0.5], [-0.7, 0], [0.6, 0], [1.0, 0.6], [0.5, 0.42], [-0.6, 0.42]], 0.05).box(kit.of("wood", 0x5a3a26), 0, 0.4, 0, 0.05, 1.5, 0.05).cut(kit.of("paper", 0xf4e8d0), 0, 0.65, 0.03, [[-0.55, 0], [0.55, 0.05], [0.42, 1.0], [-0.4, 0.95]], 0.03).cut(kit.of("paper", 0xc8433a), 0.2, 1.85, 0, [[-0.18, 0], [0.24, 0.08], [-0.18, 0.18]], 0.03); // prettier-ignore
  const shipSlot = kit.mover(ship);
  s.tick(({ time, fact }) => {
    const wild = fact("serafina") ? 1.6 : 1;
    rows.forEach((slot, i) => kit.put(slot, Math.sin(time * 0.7 * wild + i * 1.7) * 0.32, 0.05 * Math.sin(time * 1.1 * wild + i), -4.3 + i * 0.42)); // prettier-ignore
    kit.put(
      shipSlot,
      -2.3 + Math.sin(time * 0.2) * 1.2,
      1.15 + 0.09 * Math.sin(time * 1.3),
      -4.1,
      0,
      0,
      0.13 * Math.sin(time * 1.1),
    );
  });
  // Clouds on strings, a moon with a face that has nothing to say.
  for (const [x, y, z, r] of [[-3.6, 3.9, -4.9, 1], [2.8, 4.3, -4.7, 1.2], [5, 3.2, -4.9, 0.8]] as const) for (let i = 0; i < 4; i++) m.disc(kit.of("paper", 0x8a9ac8), x + (i - 1.5) * 0.45 * r, y + (i % 3 ? 0.12 : 0) * r, z + i * 0.01, 0.42 * r, 0.05, 20); // prettier-ignore
  m.disc(kit.glow(0xffe8a8, 1.5), 0.4, 4.1, -5.1, 0.62, 0.05, 30).pipe(
    gold,
    [
      [0.4, 4.7, -5.1],
      [0.4, 7, -5.1],
    ],
    0.01,
    4,
  );
  // A throne of cardboard.
  const [tx, , tz] = s.at("throne");
  const card = kit.of("paper", 0xd8a850);
  m.box(card, tx, 0, tz, 1.05, 0.55, 0.85, 0.02).box(velvet, tx, 0.55, tz + 0.03, 0.85, 0.1, 0.75, 0.04).cut(card, tx, 0.55, tz - 0.42, [[-0.55, 0], [0.55, 0], [0.62, 1.3], [0.35, 1.12], [0.2, 1.55], [0, 1.2], [-0.2, 1.55], [-0.35, 1.12], [-0.62, 1.3]], 0.07); // prettier-ignore
  for (const a of [-1, 1]) m.box(card, tx + a * 0.52, 0.55, tz, 0.1, 0.36, 0.8, 0.02);
  m.box(kit.of("cloth", 0x7a2a4a), tx, 0.72, tz - 0.37, 0.7, 0.6, 0.03, 0.01);
  // The prompter's box, seen from behind, and who lives in it.
  const [px, , pz] = s.at("prompt");
  m.sheet(kit.of("wood", 0x8a4a2a), [pz - 0.35, pz + 0.3].map((z) => Array.from({ length: 13 }, (_, i): V3 => [px - Math.cos((i / 12) * Math.PI) * 0.75, Math.sin((i / 12) * Math.PI) * 0.72, z]))); // prettier-ignore
  m.cut(kit.of("wood", 0x8a4a2a), px, 0, pz + 0.3, Array.from({ length: 13 }, (_, i) => [-Math.cos((i / 12) * Math.PI) * 0.77, Math.sin((i / 12) * Math.PI) * 0.74] as const), 0.05); // prettier-ignore
  kit.board(
    kit.painted(256, 64, sign(["PROMPTER"], "#f6e2b0", "#4a1f1a", "#d9a648")),
    px,
    0.3,
    pz + 0.34,
    0.8,
    0.2,
  );
  const cat = new Model();
  const fur = kit.of("cloth", 0x4a4450);
  cat.ball(fur, 0, 0.13, 0, 0.19, [1.5, 0.75, 1], 14).ball(fur, 0.27, 0.2, 0.06, 0.12, [1, 0.9, 1], 12).pipe(fur, [[-0.26, 0.1, 0], [-0.36, 0.06, 0.16], [-0.12, 0.05, 0.2]], 0.035, 7); // prettier-ignore
  for (const a of [-1, 1])
    cat.turned(
      fur,
      0.27 + a * 0.07,
      0.27,
      0.05,
      [
        [0, 0.045],
        [0.09, 0.005],
      ],
      6,
    );
  const catSlot = kit.mover(cat);
  s.tick(({ time }) =>
    kit.put(catSlot, px, 0.68, pz + 0.05, 0, 0, 0, 1, 1 + 0.03 * Math.sin(time * 1.5), 1),
  );
  // The chaise.
  m.box(velvet, -4.1, 0.3, -1.0, 2.0, 0.22, 0.8, 0.08).add(new Model().box(velvet, 0, 0, 0, 0.3, 0.8, 0.8, 0.1), -5.0, 0.42, -1.0, 0, 1, 0, 0.35).box(gold, -4.1, 0.24, -1.0, 2.05, 0.07, 0.84, 0.02); // prettier-ignore
  for (const a of [-0.9, 0.9])
    for (const b of [-0.32, 0.32]) m.post(gold, -4.1 + a, 0, -1 + b, 0.03, 0.26, 0.05);
  // The sandbags and ropes that Pim balances between.
  for (const a of [4.9, 5.2, 5.5]) m.pipe(kit.of("cloth", 0xd8b878), [[a, 5.5, -0.8], [a, 1.2 + (a % 0.7), -0.8]], 0.02, 5).ball(kit.of("cloth", 0xb89868), a, 1.0 + (a % 0.7), -0.8, 0.17, [0.8, 1.4, 0.8], 10); // prettier-ignore
  m.add(sheet(s, ["WAY OUT"], 0.8, 0.26, "#fff0c0", "#2f5a3a"), 6.0, 2.6, 0.2, -0.7);
  // The chandelier.
  const [cx, cy, cz] = s.at("chandelier");
  const lustre = new Model();
  lustre
    .pipe(
      gold,
      [
        [0, 0.1, 0],
        [0, 2.5, 0],
      ],
      0.025,
      6,
    )
    .ring(gold, 0, -0.12, 0, 0.75, 0.035, 34, true)
    .ring(gold, 0, 0.18, 0, 0.42, 0.03, 26, true)
    .ball(gold, 0, -0.1, 0, 0.12);
  for (let i = 0; i < 14; i++) {
    const [r, y, a] = i < 9 ? [0.75, -0.1, i * 0.698] : [0.42, 0.2, i * 1.2566];
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    lustre.post(kit.plain(0xf8f0dc, 0.6), x, y, z, 0.022, 0.14).ball(kit.glow(0xffd070, 7), x, y + 0.19, z, 0.034, [0.8, 1.7, 0.8], 6).pipe(gold, [[0, 0.3, 0], [x, y, z]], 0.012, 4); // prettier-ignore
    for (let k = 0; k < 2; k++) lustre.ball(kit.glass(0xe8f4ff, 0.6), x * (1 - k * 0.2), y - 0.12 - k * 0.12, z * (1 - k * 0.2), 0.035, [0.7, 1.5, 0.7], 6); // prettier-ignore
  }
  const hang = kit.mover(lustre);
  s.tick(({ time, since }) => {
    const t = since("soprano");
    kit.put(
      hang,
      cx,
      cy,
      cz,
      time * 0.03,
      0,
      t < 6 ? 0.1 * Math.sin(t * 26) * (1 - t / 6) : 0.01 * Math.sin(time),
    );
  });
  s.light({ at: [cx, cy - 0.6, cz], hex: 0xffc880, power: 50, range: 11, dry: true });
  // Footlights.
  for (let i = 0; i < 12; i++) if (Math.abs(i - 5.5) > 1) m.add(new Model().turned(gold, 0, 0, 0, [[0, 0.13], [0.16, 0.13]], 12).ball(kit.glow(0xffc860, 5), 0, 0.08, -0.05, 0.06), -5.9 + i * 1.073, 0, 3.05); // prettier-ignore
  for (const x of [-3.5, 3.5]) s.light({ at: [x, 0.4, 2.5], hex: 0xffb060, power: 13, range: 6 });
  s.light({
    at: [-2, 7, 9],
    to: [-2.6, 0.7, -0.8],
    hex: 0xffe8c0,
    power: 640,
    range: 24,
    wide: 0.42,
    shadow: true,
  });
  s.light({ at: [4, 7, 9], to: [2.5, 0.7, 0], hex: 0xffc8d0, power: 480, range: 24, wide: 0.42 });
  s.light({
    at: [0, 4.6, -1.8],
    to: [0, 1.4, -4.6],
    hex: 0x7ab0ff,
    power: 130,
    range: 10,
    wide: 1.1,
    dry: true,
  });
}
