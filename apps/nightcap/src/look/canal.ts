/** Water as the theatre has it: painted boards one before the other, and behind it a quay with gates, lamps and boats. */
import { Shape } from "@vektor/shell/shape";
import { Chance, seedOf } from "../core/chance";
import type { Level, P } from "../core/level";
import { M } from "../core/tuning";
import { CELL } from "./ground";
import { type Kit, Model, type Placed } from "./kit";

const C = CELL;
/** Where the slab of water begins and ends, from us to the back. */
const [NEAR, FAR] = [0.65, -3.45];
const BOARDS = [
  { colour: 0x24699a, light: [0.004, 0.022, 0.045], down: 0.1, swell: 0.035, long: 0.62 },
  { colour: 0x1b5580, light: [0.003, 0.016, 0.034], down: 0.4, swell: 0.05, long: 0.86 },
  { colour: 0x143f66, light: [0.002, 0.01, 0.024], down: 0.78, swell: 0.06, long: 1.1 },
] as const;
const HULLS = [0x9c4c42, 0x3f7a76, 0xc08a3e, 0x56698f] as const;

/** A door's outline with a round top, from its foot. */
const arch = (half: number, high: number): P[] => [
  [-half, 0],
  [half, 0],
  ...Array.from({ length: 9 }, (_, i): P => {
    const a = (i / 8) * Math.PI;
    return [Math.cos(a) * half, high - half + Math.sin(a) * half];
  }),
];

function boat(
  kit: Kit,
  m: Model,
  x: number,
  y: number,
  z: number,
  way: number,
  colour: number,
): void {
  // prettier-ignore
  const [u, v] = [[way, 0, 0], [0, 1, 0]] as const; // prettier-ignore
  const paint = kit.of("wood", colour);
  const side: P[] = [[-0.92, 0.3], [-0.74, -0.08], [0.62, -0.08], [1.05, 0.42], [0.55, 0.27], [-0.5, 0.24]]; // prettier-ignore
  const keel = way < 0 ? side.toReversed() : side;
  for (const s of [-1, 1]) m.flat(paint).prism(keel, [x, y, z + s * 0.32], [...u], [...v], 0.035);
  m.flat(kit.of("wood", 0x4a3226)).box([x - way * 0.05, y + 0.06, z], [0.72, 0.03, 0.3]);
  m.flat(kit.of("snow", 0xe8eeff)).box([x - way * 0.1, y + 0.17, z], [0.6, 0.07, 0.27], 0.05);
  m.flat(kit.paint(0xf0e2c8, 0.7)).box([x, y + 0.14, z + 0.36], [0.62, 0.022, 0.012]);
  for (const k of [-0.36, 0.22]) m.flat(kit.of("wood", 0x8a6248)).box([x + way * k, y + 0.27, z], [0.07, 0.02, 0.33]); // prettier-ignore
  // An oar over the side, and a lantern at the bow.
  m.round(kit.of("wood", 0xb08a5c)).pipe([[x - way * 0.7, y + 0.46, z + 0.1], [x + way * 0.4, y + 0.02, z + 0.62]], 0.022, 6); // prettier-ignore
  const bow = x + way * 0.86;
  m.round(kit.paint(0x232838, 0.45)).pipe([[bow, y + 0.3, z], [bow, y + 0.86, z], [bow + way * 0.12, y + 0.9, z]], 0.018, 6); // prettier-ignore
  m.round(kit.glow(0xffb65a, 7)).lathe([[0, 0], [0.02, 0.055], [0.13, 0.055], [0.16, 0]], 8, [bow + way * 0.12, y + 0.7, z], "y"); // prettier-ignore
}

/** Fish and weed cut out of the same paper, in what is under the crests. */
function deep(
  kit: Kit,
  m: Model,
  x0: number,
  x1: number,
  low: number,
  y: number,
  chance: Chance,
): void {
  // prettier-ignore
  const room = y - 1.15 - low;
  if (room < 0.45) return;
  const z = NEAR + 0.145;
  const weed = kit.paint(0x1d6a78, 0.6, { emissive: [0.002, 0.014, 0.02] });
  const scales = [0x3f8fc0, 0x5aa6b8, 0xc98a5a].map((c) => kit.paint(c, 0.5, { emissive: [0.006, 0.016, 0.026] })); // prettier-ignore
  for (let x = x0 + chance.between(0.4, 1.2); x < x1 - 0.3; x += chance.between(1.3, 2.9))
    for (const k of [-1, 0, 1]) {
      const tall = Math.min(room * 0.7, chance.between(0.4, 0.95)) * (k === 0 ? 1 : 0.65);
      m.flat(weed).prism([[k * 0.1 - 0.05, 0], [k * 0.1 + 0.05, 0], [k * 0.19 + 0.06, tall * 0.55], [k * 0.12 + 0.02, tall], [k * 0.15 - 0.03, tall * 0.5]], [x, low, z], [1, 0, 0], [0, 1, 0], 0.015); // prettier-ignore
    }
  for (let x = x0 + chance.between(0.8, 1.6); x < x1 - 0.7; x += chance.between(1.7, 3.2)) {
    const [way, s] = [chance.next() < 0.5 ? -1 : 1, chance.between(0.75, 1.25)];
    const at = low + 0.35 + chance.next() * (room - 0.35);
    const colour = chance.one(scales);
    // A body and the two halves of a tail, each of them without a dent.
    for (const part of [
      [
        [-0.2, 0],
        [0.0, -0.12],
        [0.2, -0.08],
        [0.3, 0],
        [0.2, 0.08],
        [0.0, 0.12],
      ],
      [
        [-0.14, 0.02],
        [-0.3, 0.14],
        [-0.24, 0],
      ],
      [
        [-0.14, -0.02],
        [-0.24, 0],
        [-0.3, -0.14],
      ],
    ]) {
      const shape = part.map(([a, b]): P => [a! * s * way, b! * s]);
      m.flat(colour).prism(way < 0 ? shape.toReversed() : shape, [x, at, z + 0.03], [1, 0, 0], [0, 1, 0], 0.015); // prettier-ignore
    }
    m.flat(kit.paint(0x0b1c3a, 0.6)).box([x + way * 0.2 * s, at + 0.02 * s, z + 0.05], [0.016 * s, 0.016 * s, 0.006]); // prettier-ignore
  }
}

/** Light that lies on the water: dashes that get shorter and further apart. */
function shine(
  kit: Kit,
  m: Model,
  x: number,
  y: number,
  low: number,
  chance: Chance,
  wide = 1,
): void {
  // prettier-ignore
  let [at, half] = [y - 0.16, 0.2 * wide];
  while (at > low + 0.08 && half > 0.03) {
    m.flat(kit.glow(0xffb866, 0.9 * (half / 0.2 / wide) + 0.25)).box([x + chance.between(-0.05, 0.05), at, NEAR + 0.165], [half, 0.018, 0.006]); // prettier-ignore
    at -= chance.between(0.1, 0.16);
    half *= chance.between(0.72, 0.95);
  }
}

export function placeCanals(
  kit: Kit,
  level: Level,
  placed: Placed,
  lamps: { x: number; y: number; z: number }[],
): void {
  const { w, h, cells } = level;
  const chance = new Chance(seedOf(level.id) + 57);
  const m = new Model();
  const at = (x: number, y: number): number => (x < 0 || x >= w || y < 0 || y >= h ? M.hard : cells[y * w + x]!); // prettier-ignore
  const top = (x: number): number => {
    for (let y = h - 1; y >= 0; y--) if (cells[y * w + x] === M.water) return y + 1;
    return 0;
  };
  /** Height of the bank beside the water. */
  const bank = (x: number, from: number): number => {
    let y = from;
    while (y < h && at(x, y) !== M.air) y++;
    return Math.min(y, from + 20);
  };
  for (let x = 0; x < w;) {
    const y = top(x);
    let e = x + 1;
    while (e < w && top(e) === y) e++;
    if (y > 0) {
      let low = y;
      while (low > 0 && cells[(low - 1) * w + x] === M.water) low--;
      const [x0, x1, y0, y1] = [x * C, e * C, low * C, y * C - 0.06];
      const slab = kit.paint(0x16486e, 0.08, { emissive: [0.004, 0.02, 0.045] });
      m.flat(slab).box([(x0 + x1) / 2, (y0 + y1) / 2, (NEAR + FAR) / 2], [(x1 - x0) / 2, (y1 - y0) / 2, (NEAR - FAR) / 2]); // prettier-ignore
      BOARDS.forEach(({ colour, light, down, swell, long }, k) => {
        const high = y1 - down;
        if (high < y0 + 0.12) return;
        const n = Math.max(6, Math.round((x1 - x0) / 0.08));
        // Hollow between sharp crests, as waves are cut out of a board.
        const crest = Array.from({ length: n + 1 }, (_, i): P => {
          const px = x0 + ((x1 - x0) * i) / n;
          return [px, high + swell * (1 - 2 * Math.abs(Math.sin(((px + k * 0.3) / long) * Math.PI)))]; // prettier-ignore
        });
        const board = new Shape();
        board.plate([[x0, y0], [x1, y0], ...crest.toReversed()], [], [0, 0, NEAR + 0.03 + k * 0.045], [1, 0, 0], [0, 1, 0], 0.04); // prettier-ignore
        kit.put1(board.build(), kit.paint(colour, 0.35, { emissive: [...light] }), placed, false);
        m.round(kit.paint(0xa8cdf0, 0.5, { emissive: [0.03, 0.055, 0.09] })).pipe(crest.map(([a, b]) => [a, b, NEAR + 0.052 + k * 0.045]), 0.012, 4); // prettier-ignore
      });
      deep(kit, m, x0, x1, y0, y1, chance);
      let open = e - x >= 8;
      for (let up = 0; up < 10 && open; up++) open = at((x + e) >> 1, y + up) === M.air;
      if (open) quay(x0, x1, y0, y * C, Math.max(y + 5, Math.min(bank(x - 1, y), bank(e, y))) * C);
    }
    x = e;
  }
  kit.place(m, placed);

  /** The wall behind the water, from `y` up to `roof`. */
  function quay(x0: number, x1: number, low: number, y: number, roof: number): void {
    const [mid, half] = [(x0 + x1) / 2, (x1 - x0) / 2];
    const z = FAR - 0.02;
    m.flat(kit.of("stone", 0x6f7898)).box([mid, (low + roof) / 2, z - 0.15], [half, (roof - low) / 2, 0.15]); // prettier-ignore
    m.flat(kit.of("stone", 0x8b94b4)).box([mid, roof + 0.03, z - 0.08], [half, 0.07, 0.26]);
    m.flat(kit.of("snow", 0xdfe8ff)).box([mid, roof + 0.14, z - 0.08], [half, 0.05, 0.28], 0.04);
    // Green where the water has been.
    m.flat(kit.of("stone", 0x4a6a68)).box([mid, y + 0.1, z + 0.02], [half, 0.12, 0.03]);
    const n = Math.max(1, Math.round((x1 - x0) / 2.3));
    const room = roof - y;
    const high = Math.min(1.25, room - 0.12);
    const wood = kit.of("wood", 0x5b3f30);
    const dark = kit.paint(0x0d1430, 0.9);
    const stone = kit.of("stone", 0x99a2c0);
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
      const kind = (i + chance.below(2)) % 3;
      const a = Math.min(0.55, high * 0.48);
      m.flat(stone).prism(arch(a + 0.1, high + 0.1), [x, y - 0.02, z + 0.03], [1, 0, 0], [0, 1, 0], 0.03); // prettier-ignore
      if (kind === 0) {
        // A gate for boats, half up, and light behind it.
        m.flat(kit.glow(0xff9f4a, 0.55)).prism(arch(a, high), [x, y - 0.02, z + 0.055], [1, 0, 0], [0, 1, 0], 0.012); // prettier-ignore
        for (let k = -3; k <= 3; k++) m.flat(wood).box([x + (k * a) / 3.6, y + high * 0.66, z + 0.085], [0.025, high * 0.26, 0.02]); // prettier-ignore
        m.flat(wood).box([x, y + high * 0.42, z + 0.09], [a * 0.95, 0.03, 0.025]);
        shine(kit, m, x, y, low, chance, 1.7);
      } else if (kind === 1) {
        m.flat(wood).prism(arch(a, high), [x, y - 0.02, z + 0.06], [1, 0, 0], [0, 1, 0], 0.02);
        m.flat(dark).box([x, y + high * 0.45, z + 0.085], [0.012, high * 0.45, 0.004]);
        for (const s of [-1, 1]) m.flat(kit.paint(0xb9bfd2, 0.4, { metallic: 0.6 })).box([x + s * 0.12, y + high * 0.45, z + 0.09], [0.028, 0.028, 0.015]); // prettier-ignore
      } else {
        // Steps down to the water.
        m.flat(dark).prism(arch(a, high), [x, y - 0.02, z + 0.055], [1, 0, 0], [0, 1, 0], 0.012);
        for (let k = 0; k < 3; k++) {
          m.flat(stone).box([x, y + 0.05 + k * 0.11, z + 0.3 - k * 0.1], [a, 0.055, 0.16]);
          m.flat(kit.of("snow", 0xdfe8ff)).box([x, y + 0.115 + k * 0.11, z + 0.34 - k * 0.1], [a * 0.94, 0.018, 0.07]); // prettier-ignore
        }
      }
      // Windows of the vaults, where the wall is high.
      for (let up = y + 1.9; up < roof - 0.5; up += 1.25) {
        const lit = chance.next() < 0.4;
        m.flat(stone).prism(arch(0.3, 0.68), [x, up - 0.06, z + 0.02], [1, 0, 0], [0, 1, 0], 0.03);
        m.flat(lit ? kit.glow(0xffb65a, 0.8) : dark).prism(arch(0.22, 0.56), [x, up, z + 0.055], [1, 0, 0], [0, 1, 0], 0.01); // prettier-ignore
        m.flat(wood).box([x, up + 0.27, z + 0.07], [0.015, 0.27, 0.01]);
      }
      if (i === 0) continue;
      // Between two of them a lamp on its arm.
      const [lx, ly] = [x0 + ((x1 - x0) * i) / n, y + Math.min(1.15, room - 0.35)];
      const iron = kit.paint(0x232838, 0.45, { metallic: 0.6 });
      m.round(iron).pipe([[lx, ly - 0.2, z], [lx, ly + 0.16, z + 0.1], [lx, ly + 0.2, z + 0.36]], 0.022, 6); // prettier-ignore
      m.round(kit.glow(0xffc878, 8)).lathe([[0, 0], [0.02, 0.07], [0.17, 0.09], [0.18, 0]], 8, [lx, ly - 0.02, z + 0.36], "y"); // prettier-ignore
      m.round(iron).lathe(
        [
          [0, 0.13],
          [0.09, 0.02],
          [0.1, 0],
        ],
        8,
        [lx, ly + 0.15, z + 0.36],
        "y",
      );
      lamps.push({ x: lx, y: ly, z: z + 0.6 });
      shine(kit, m, lx, y, low, chance);
    }
    const boats = x1 - x0 > 8.5 ? 2 : x1 - x0 > 4.5 ? 1 : 0;
    for (let i = 0; i < boats; i++) {
      const x = x0 + (x1 - x0) * (boats === 1 ? 0.5 : 0.27 + i * 0.46) + chance.between(-0.5, 0.5);
      const way = chance.next() < 0.5 ? -1 : 1;
      boat(kit, m, x, y, -2.35 + i * 0.35, way, chance.one(HULLS));
      shine(kit, m, x + way, y, low, chance, 0.7);
    }
  }
}
