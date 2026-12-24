/** What stands beside the pitch: dugouts, the tunnel, the officials' table, photographers, cameras and small things. */
import type { Rgb } from "@vektor/engine";
import { cut, type P2, rect, type Shape, type V3 } from "@vektor/shell/shape";
import type { Club } from "../clubs/list";
import { linear } from "../colour";
import type { Ground } from "./ground";
import { concrete, glow, Kit, line, paint, type Piece, type Stuff } from "./kit";

const BLACK = paint([0.012, 0.012, 0.014], 0.55);
const RUBBER = paint([0.02, 0.02, 0.022], 0.95);
const DARK = paint([0.055, 0.058, 0.065], 0.5, 0.4);
const METAL = paint([0.45, 0.46, 0.48], 0.35, 0.9);
const WHITE = paint([0.72, 0.72, 0.7], 0.45);
const LENS = paint([0.6, 0.6, 0.56], 0.35);
const GLASS = paint([0.02, 0.03, 0.05], 0.06, 0.2);
const HIVIS = paint([0.75, 0.55, 0.02], 0.7);
const RED = paint([0.45, 0.02, 0.02], 0.5);
const GREEN = paint([0.02, 0.35, 0.08], 0.5);
const BOARD_GREEN = paint([0.03, 0.14, 0.07], 0.6);
const BOTTLE = paint([0.25, 0.45, 0.65], 0.2);
const CABLE = line([0.012, 0.012, 0.012]);
const NET = line([0.5, 0.5, 0.5]);
const CLEAR: Stuff = { baseColor: [0.55, 0.65, 0.72], roughness: 0.06, metallic: 0, opacity: 0.2 };

/** A lean build has no rounded edges. */
let coarse = false;

/** A box whose edges are cut off above: what cameras come close to. `lean` moves its top in z, a backrest. */
function soft(shape: Shape, [x, y, z]: V3, [w, h, d]: V3, c = 0.02, lean = 0, flat = false): void {
  const [low, high] = [y - h / 2, y + h / 2];
  if (flat || coarse) {
    shape.walls(rect(x, z, w, d), { from: low, to: high, into: rect(x, z + lean, w, d) });
    return;
  }
  const at = (share: number, inset: number) =>
    cut(x, z + lean * share, w - inset * 2, d - inset * 2, c);
  const e = 1 - c / h;
  shape.walls(at(0, 0), { from: low, to: high - c, into: at(e, 0), top: false });
  shape.walls(at(e, 0), { from: high - c, to: high, into: at(1, c) });
}

/** A ball, a knob, the top of a cone. */
const ball = (shape: Shape, at: V3, r: number, sides = 8): void => {
  const rows = [-1, -0.7, 0, 0.7, 1].map((v): P2 => [v * r, Math.sqrt(1 - v * v) * r]);
  shape.lathe(at, rows, sides);
};

interface Ctx {
  kit: Kit;
  lean: boolean;
  shirt: Rgb;
  second: Rgb;
}

/** A car seat of a dugout, facing +z. */
function seat({ kit, lean, shirt, second }: Ctx, x: number, z: number): void {
  const main = kit.of(paint(shirt, 0.55));
  const trim = kit.of(paint(second, 0.55));
  const shell = kit.of(BLACK);
  soft(main, [x, 0.47, z], [0.5, 0.13, 0.48], 0.035);
  soft(main, [x, 0.84, z - 0.23], [0.46, 0.62, 0.11], 0.035, -0.11, lean);
  soft(trim, [x, 1.27, z - 0.355], [0.29, 0.2, 0.1], 0.035, -0.035, lean);
  soft(shell, [x, 0.37, z], [0.52, 0.08, 0.5], 0.02, 0, true);
  if (lean) return;
  for (const s of [-1, 1]) {
    // Bolsters of back and seat, and the armrest.
    soft(trim, [x + s * 0.2, 0.83, z - 0.175], [0.09, 0.5, 0.09], 0.025, -0.095);
    soft(trim, [x + s * 0.21, 0.54, z + 0.02], [0.08, 0.07, 0.42], 0.022);
    soft(shell, [x + s * 0.27, 0.66, z - 0.06], [0.045, 0.05, 0.36], 0.012);
  }
  // Shell behind, the stitched badge and the pedestal.
  soft(shell, [x, 0.84, z - 0.31], [0.5, 0.66, 0.05], 0.018, -0.11);
  soft(shell, [x, 0.19, z - 0.05], [0.2, 0.3, 0.24], 0.02);
  kit.of(WHITE).face([
    [x - 0.06, 0.95, z - 0.194],
    [x + 0.06, 0.95, z - 0.194],
    [x + 0.06, 1.01, z - 0.204],
    [x - 0.06, 1.01, z - 0.204],
  ]);
}

export const DUGOUT = { wide: 8.6, deep: 1.7, high: 2.15 } as const;
const SEATS = 14;

function dugout(ctx: Ctx, x: number, front: number): void {
  const { kit, lean, shirt } = ctx;
  const back = front - DUGOUT.deep;
  const half = DUGOUT.wide / 2;
  const steps = lean ? 4 : 10;
  // The roof's section from the foot of the back wall over to the front lip.
  const arc: P2[] = [
    [back, 0.08],
    [back, 1.35],
    ...Array.from({ length: steps }, (_, i): P2 => {
      const a = ((i + 1) / steps) * Math.PI * 0.5;
      return [back + Math.sin(a) * (DUGOUT.deep - 0.25), 1.35 + (1 - Math.cos(a)) * 0.78];
    }),
    [front - 0.02, 2.08],
  ];
  const along = (u: number) => arc.map(([z, y]): V3 => [x + u, y, z]);
  const clear = kit.of(CLEAR, { castsShadow: false });
  clear.grid([along(-half), along(half)]);
  clear.grid([along(half), along(-half)]);
  for (const side of [-1, 1]) {
    const sheet = [...along(side * half), [x + side * half, 0.08, front - 0.25] as V3];
    clear.face(sheet);
    clear.face(sheet.toReversed());
  }
  const frame = kit.of(METAL);
  const ribs = 5;
  for (let i = 0; i < ribs; i++) {
    const u = x - half + (DUGOUT.wide * i) / (ribs - 1);
    frame.bars(
      arc.map(([z, y]): V3 => [u, y, z]),
      0.055,
    );
    if (i === 0 || i === ribs - 1) frame.bar([u, 0, front - 0.25], [u, 2.1, front - 0.12], 0.06);
  }
  for (const [z, y] of [arc[0]!, arc[1]!, arc.at(-1)!])
    frame.bar([x - half, y, z], [x + half, y, z], 0.07, 0.07, true);
  // Floor, kerb in the club's colour, and the lip of the roof.
  soft(
    kit.of(RUBBER),
    [x, 0.03, back + DUGOUT.deep / 2],
    [DUGOUT.wide + 0.2, 0.06, DUGOUT.deep],
    0.015,
  );
  soft(kit.of(paint(shirt, 0.6)), [x, 0.05, front + 0.04], [DUGOUT.wide + 0.2, 0.1, 0.09], 0.02);
  soft(kit.of(paint(shirt, 0.4)), [x, 2.1, front - 0.03], [DUGOUT.wide + 0.12, 0.11, 0.09], 0.025);
  soft(kit.of(DARK), [x, 0.6, back + 0.04], [DUGOUT.wide - 0.1, 1.04, 0.05], 0.01);

  const gap = 0.585;
  for (let i = 0; i < SEATS; i++) seat(ctx, x + (i - (SEATS - 1) / 2) * gap, back + 0.62);
  const bottles = lean ? 4 : 13;
  for (let i = 0; i < bottles; i++) {
    const u = x - 3.7 + i * (7.4 / (bottles - 1)) + ((i * 7) % 5) * 0.03;
    const z = front - 0.3 - ((i * 3) % 4) * 0.07;
    const sides = lean ? 5 : 8;
    kit.of(BOTTLE).lathe(
      [u, 0.06, z],
      [
        [0, 0.035],
        [0.19, 0.035],
        [0.23, 0.014],
      ],
      sides,
    );
    kit.of(RED).lathe(
      [u, 0.29, z],
      [
        [0, 0.016],
        [0.035, 0.016],
        [0.037, 0],
      ],
      sides,
    );
  }
  if (lean) return;
  for (const [u, turn] of [
    [-3.5, 0.3],
    [-1.2, -0.2],
    [2.9, 0.15],
  ] as const) {
    const bag = kit.of(turn > 0 ? BLACK : paint(shirt, 0.75));
    bag.place([x + u, 0, front - 0.42], turn);
    soft(bag, [0, 0.2, 0], [0.62, 0.27, 0.3], 0.07);
    bag.bars(
      [
        [-0.16, 0.32, 0],
        [-0.1, 0.41, 0],
        [0.1, 0.41, 0],
        [0.16, 0.32, 0],
      ],
      0.025,
    );
    bag.place();
  }
  // The tactics board on its stand at the open end.
  const u = x + half - 0.55;
  const metal = kit.of(METAL);
  for (const s of [-1, 1])
    metal.bar([u + s * 0.3, 0.06, front - 0.12], [u + s * 0.22, 1.3, front - 0.2], 0.03);
  soft(kit.of(WHITE), [u, 1.08, front - 0.16], [0.66, 0.5, 0.035], 0.008, -0.03);
  soft(kit.of(BOARD_GREEN), [u, 1.08, front - 0.138], [0.58, 0.42, 0.012], 0.003, -0.026);
  // A pitch in white lines, and magnets on it.
  const onBoard = (dx: number, y: number): V3 => [u + dx, y, front - 0.128 - (y - 1.08) * 0.062];
  const chalk = (ax: number, ay: number, bx: number, by: number): void => {
    kit.of(WHITE).bar(onBoard(ax, ay), onBoard(bx, by), 0.008, 0.004);
  };
  for (const y of [0.9, 1.08, 1.26]) chalk(-0.26, y, 0.26, y);
  for (const dx of [-0.26, 0.26]) chalk(dx, 0.9, dx, 1.26);
  for (let i = 0; i < 9; i++) {
    const [mx, my, mz] = onBoard(-0.17 + (i % 3) * 0.17, 0.94 + Math.floor(i / 3) * 0.135);
    soft(kit.of(i % 2 ? RED : BLACK), [mx, my, mz + 0.006], [0.035, 0.035, 0.014], 0.008);
  }
}

/** The fourth official's table with the substitution board, facing the pitch. */
function officials({ kit, lean }: Ctx, x: number, z: number): void {
  const metal = kit.of(METAL);
  soft(kit.of(DARK), [x, 0.76, z], [1.3, 0.045, 0.55], 0.012);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1])
      metal.bar([x + s * 0.58, 0, z + t * 0.22], [x + s * 0.58, 0.74, z + t * 0.22], 0.035);
    chair(kit, x + s * 0.34, z - 0.55, 0, BLACK);
  }
  soft(kit.of(WHITE), [x, 0.42, z + 0.25], [1.26, 0.56, 0.015], 0.004);
  // The board: dark face with two numbers in lamps, on its grip.
  soft(kit.of(BLACK), [x - 0.3, 1.02, z + 0.05], [0.52, 0.36, 0.07], 0.018, -0.04);
  kit.of(DARK).bar([x - 0.3, 0.77, z + 0.06], [x - 0.3, 0.86, z + 0.06], 0.05);
  const digit = (u: number, stuff: Stuff): void => {
    for (const [dx, dy, w, h] of [
      [0, 0.1, 0.09, 0.022],
      [0, 0, 0.09, 0.022],
      [0, -0.1, 0.09, 0.022],
      [0.045, 0.05, 0.022, 0.08],
      [0.045, -0.05, 0.022, 0.08],
    ] as const)
      soft(
        kit.of(stuff),
        [x - 0.3 + u + dx, 1.02 + dy, z + 0.088 - dy * 0.11],
        [w, h, 0.008],
        0.002,
        0,
        true,
      );
  };
  digit(-0.13, RED);
  digit(0.11, GREEN);
  if (!lean) soft(kit.of(BLACK), [x + 0.3, 0.83, z], [0.34, 0.09, 0.24], 0.02);
}

/** A folding chair; `yaw` 0 faces +z. */
function chair(kit: Kit, x: number, z: number, yaw: number, stuff: Stuff): void {
  const metal = kit.of(METAL).place([x, 0, z], yaw);
  for (const s of [-1, 1]) {
    metal.bar([s * 0.18, 0, 0.18], [s * 0.18, 0.44, -0.16], 0.025);
    metal.bar([s * 0.18, 0, -0.18], [s * 0.18, 0.44, 0.16], 0.025);
    metal.bar([s * 0.18, 0.44, -0.18], [s * 0.18, 0.84, -0.23], 0.025);
  }
  metal.place();
  const pad = kit.of(stuff).place([x, 0, z], yaw);
  soft(pad, [0, 0.46, 0], [0.42, 0.045, 0.4], 0.012);
  soft(pad, [0, 0.74, -0.22], [0.42, 0.2, 0.035], 0.01, -0.015);
  pad.place();
}

/** Three legs under a head at `high`. */
function tripod(
  shape: Shape,
  x: number,
  z: number,
  high: number,
  spread: number,
  thick = 0.028,
): void {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    shape.bar([x + Math.cos(a) * spread, 0, z + Math.sin(a) * spread], [x, high, z], thick);
  }
}

/** Round, from `a` to `b`, thicker at the far end. */
function barrel(shape: Shape, a: V3, b: V3, r: number, wide: number, sides: number): void {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const long = Math.hypot(...d);
  const t = [d[0] / long, d[1] / long, d[2] / long] as const;
  const s = Math.hypot(t[0], t[2]);
  const u: V3 = s > 1e-3 ? [t[2] / s, 0, -t[0] / s] : [1, 0, 0];
  const v: V3 = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
  const ring = (at: number, q: number): V3[] =>
    Array.from({ length: sides + 1 }, (_, i): V3 => {
      const c = (i / sides) * Math.PI * 2;
      const [p, k] = [Math.cos(c) * q, Math.sin(c) * q];
      return [
        a[0] + d[0] * at + u[0] * p + v[0] * k,
        a[1] + d[1] * at + u[1] * p + v[1] * k,
        a[2] + d[2] * at + u[2] * p + v[2] * k,
      ];
    });
  const rows = coarse
    ? [ring(0, r), ring(0.75, wide), ring(1, wide), ring(0.97, 0)]
    : [
        ring(0, r),
        ring(0.7, r),
        ring(0.74, wide),
        ring(1, wide),
        ring(1, wide * 0.8),
        ring(0.97, 0),
      ];
  shape.grid(rows);
}

/** A television camera whose lens' height is `high` over `y`, looking along `yaw` (0: +z). */
function camera({ kit, lean }: Ctx, [x, y, z]: V3, high: number, yaw: number): void {
  const metal = kit.of(DARK).place([x, y, z], yaw);
  tripod(metal, 0, 0, high - 0.24, 0.45, 0.04);
  metal.bar([0, high - 0.5, 0], [0, high - 0.16, 0], 0.09);
  metal.bar([-0.12, high - 0.15, -0.05], [-0.5, high - 0.22, -0.4], 0.025);
  metal.place();
  const body = kit.of(BLACK).place([x, y, z], yaw);
  soft(body, [0, high, -0.04], [0.24, 0.26, 0.5], 0.035);
  soft(body, [0.17, high + 0.14, -0.16], [0.14, 0.11, 0.18], 0.025);
  barrel(body, [0, high, 0.2], [0, high, 0.62], 0.075, 0.11, lean ? 8 : 14);
  body.place();
  const white = kit.of(WHITE).place([x, y, z], yaw);
  soft(white, [0, high + 0.165, -0.04], [0.2, 0.05, 0.36], 0.015);
  white.place();
  const glass = kit.of(GLASS).place([x, y, z], yaw);
  glass.face([
    [-0.06, high - 0.06, 0.605],
    [0.06, high - 0.06, 0.605],
    [0.06, high + 0.06, 0.605],
    [-0.06, high + 0.06, 0.605],
  ]);
  glass.place();
}

/** A low stand with a rail at the back, under a camera. */
function platform({ kit }: Ctx, x: number, z: number): void {
  soft(kit.of(DARK), [x, 0.31, z], [1.6, 0.08, 1.2], 0.02);
  const metal = kit.of(METAL);
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      metal.bar([x + s * 0.72, 0, z + t * 0.52], [x + s * 0.72, 0.28, z + t * 0.52], 0.06);
  for (const s of [-1, 1])
    metal.bar([x + s * 0.78, 0.33, z - 0.58], [x + s * 0.78, 1.3, z - 0.58], 0.035);
  metal.bar([x - 0.78, 1.3, z - 0.58], [x + 0.78, 1.3, z - 0.58], 0.04, 0.04, true);
  cable(kit, [x, 0.36, z - 0.4], [x + 1.4, 0.02, z - 0.6]);
}

const cable = (kit: Kit, a: V3, b: V3): void => {
  kit.of(CABLE).line([a, [a[0] + (b[0] - a[0]) * 0.3, 0.02, a[2]], b], 0.012);
};

/** A photographer's place behind a goal; `s` is -1 or 1: the end. */
function photographer(ctx: Ctx, x: number, z: number, s: number, i: number): void {
  const { kit, lean } = ctx;
  const sides = lean ? 6 : 10;
  const metal = kit.of(DARK);
  // Stool behind the camera.
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      metal.bar(
        [x + s * 0.24 + a * 0.13, 0, z + b * 0.13],
        [x + s * 0.24 + a * 0.11, 0.38, z + b * 0.11],
        0.025,
      );
  soft(kit.of(BLACK), [x + s * 0.24, 0.4, z], [0.32, 0.05, 0.32], 0.015);
  const turn = (((i * 5) % 7) - 3) * 0.06;
  const cz = z + 0.52;
  if (i % 3 === 0) tripod(metal, x, cz, 0.98, 0.3);
  else metal.bar([x, 0, cz], [x, 0.98, cz], 0.03);
  const body = kit.of(BLACK);
  soft(body, [x + s * 0.05, 1.08, cz], [0.14, 0.13, 0.15], 0.025);
  const tip: V3 = [x - s * 0.44, 1.08, cz + turn * 2];
  barrel(kit.of(i % 2 ? LENS : BLACK), [x, 1.08, cz], tip, 0.05, i % 4 === 1 ? 0.09 : 0.075, sides);
  if (lean) return;
  // A case with a laptop, a bag, a bottle and a small board.
  if (i % 2 === 0) {
    soft(kit.of(DARK), [x + s * 0.1, 0.13, z - 0.55], [0.34, 0.26, 0.46], 0.03);
    soft(kit.of(METAL), [x + s * 0.1, 0.272, z - 0.55], [0.26, 0.016, 0.36], 0.005);
    soft(kit.of(GLASS), [x + s * 0.24, 0.39, z - 0.55], [0.018, 0.23, 0.36], 0.005);
    cable(kit, [x + s * 0.2, 0.27, z - 0.45], [x, 0.02, z + 0.3]);
  } else {
    soft(
      kit.of(paint([0.03, 0.035, 0.05], 0.9)),
      [x + s * 0.3, 0.14, z - 0.55],
      [0.28, 0.28, 0.42],
      0.07,
    );
    kit.of(BOTTLE).lathe(
      [x, 0, z - 0.4],
      [
        [0, 0.035],
        [0.2, 0.035],
        [0.24, 0],
      ],
      8,
    );
  }
  if (i % 3 === 1) soft(kit.of(WHITE), [x - s * 0.18, 0.14, z - 0.12], [0.02, 0.22, 0.34], 0.005);
}

/** The players' tunnel: hoops with cloth in the club's colours, and the doorway behind. */
function tunnel({ kit, lean, shirt, second }: Ctx, behind: number): void {
  // Before the padding of the stand's wall.
  const wall = behind + 0.32;
  const from = wall + 0.08;
  const to = Math.min(from + 5, -39.5);
  const sections = Math.max(2, Math.round((to - from) / (lean ? 1.4 : 0.7)));
  const round = lean ? 4 : 8;
  const profile = (scale: number): P2[] => [
    [1.5 * scale, 0],
    [1.5 * scale, 1.75 * scale],
    ...Array.from({ length: round - 1 }, (_, i): P2 => {
      const a = ((i + 1) / round) * Math.PI;
      return [Math.cos(a) * 1.5 * scale, (1.75 + Math.sin(a) * 0.62) * scale];
    }),
    [-1.5 * scale, 1.75 * scale],
    [-1.5 * scale, 0],
  ];
  const hoop = (z: number, scale: number): V3[] => profile(scale).map(([x, y]): V3 => [x, y, z]);
  const metal = kit.of(METAL);
  const cloths = [kit.of(paint(shirt, 0.85)), kit.of(paint(second, 0.85))];
  for (let i = 0; i <= sections; i++) {
    const z = from + ((to - from) * i) / sections;
    const scale = 1 - i * 0.008;
    metal.bars(hoop(z, scale * 1.012), 0.05);
    if (i === sections) break;
    const next = from + ((to - from) * (i + 1)) / sections;
    const cloth = cloths[i % 3 === 1 ? 1 : 0]!;
    // Outside and, a little smaller, inside: the cloth sags between the hoops.
    const rows = [hoop(z, scale), hoop((z + next) / 2, scale * 0.975), hoop(next, scale - 0.008)];
    cloth.grid(rows);
    cloth.grid(rows.map((row) => row.map(([x, y, w]): V3 => [x * 0.99, y * 0.99, w])).toReversed());
  }
  soft(kit.of(RUBBER), [0, 0.02, (from + to) / 2], [2.8, 0.03, to - from], 0.008, 0, true);
  // The doorway: a passage under the stand, painted in perspective on one plane.
  const near = [1.6, 0, 2.5] as const;
  const far = [0.62, 0.62, 1.62] as const;
  const quad = (points: P2[], tone: number, light = 0): void =>
    kit
      .of(
        light
          ? glow([tone, tone, tone], [light, light * 0.86, light * 0.62])
          : paint([tone, tone, tone * 0.95], 0.9),
      )
      .face(points.map(([x, y]): V3 => [x, y, wall + 0.03]));
  const [[w, low, high], [v, foot, top]] = [near, far];
  quad(
    [
      [-w, low],
      [w, low],
      [v, foot],
      [-v, foot],
    ],
    0.05,
  );
  quad(
    [
      [-w, low],
      [-v, foot],
      [-v, top],
      [-w, high],
    ],
    0.03,
  );
  quad(
    [
      [w, low],
      [w, high],
      [v, top],
      [v, foot],
    ],
    0.028,
  );
  quad(
    [
      [-w, high],
      [-v, top],
      [v, top],
      [w, high],
    ],
    0.012,
  );
  quad(
    [
      [-v, foot],
      [v, foot],
      [v, top],
      [-v, top],
    ],
    0.03,
    0.35,
  );
  const frame = kit.of(concrete([0.4, 0.39, 0.37]));
  for (const s of [-1, 1]) frame.box([s * 1.75, 1.3, wall + 0.12], [0.3, 2.6, 0.2], false);
  soft(kit.of(paint(shirt, 0.5)), [0, 2.75, wall + 0.12], [3.8, 0.36, 0.22], 0.03);
}

/** The main camera's stand: all of it behind the lens and below. */
function gantry(ctx: Ctx, [, y, z]: V3): void {
  const { kit } = ctx;
  const deck = y - 1.7;
  const [near, far] = [z + 0.3, z + 2.8];
  soft(kit.of(DARK), [0, deck, (near + far) / 2], [6, 0.12, far - near], 0.03);
  const metal = kit.of(METAL);
  for (let i = 0; i <= 6; i++) {
    const u = -2.95 + (i * 5.9) / 6;
    metal.bar([u, deck, far - 0.05], [u, deck + 1.1, far - 0.05], 0.05);
    metal.bar([u, deck, near + 0.05], [u, deck + 0.95, near + 0.05], 0.05);
  }
  for (const [h, d] of [
    [0.55, far - 0.05],
    [1.1, far - 0.05],
    [0.5, near + 0.05],
    [0.95, near + 0.05],
  ] as const)
    metal.bar([-3, deck + h, d], [3, deck + h, d], 0.05, 0.05, true);
  for (const u of [-2.8, 0, 2.8]) {
    metal.bar([u, deck - 0.1, near + 0.1], [u, deck - 0.1, far], 0.12, 0.16);
    metal.bar([u, deck - 0.1, near + 0.3], [u, deck - 2.6, far + 1], 0.1);
  }
  for (const u of [-2.3, 2.3]) {
    camera(ctx, [u, deck + 0.06, z + 1.05], 1.45, Math.PI);
    cable(kit, [u, deck + 0.08, z + 1.3], [u * 0.6, deck + 0.08, far - 0.2]);
  }
}

function ballStand({ kit, lean }: Ctx, x: number, z: number): void {
  const orange = kit.of(HIVIS);
  orange.lathe(
    [x, 0, z],
    [
      [0, 0.16],
      [0.04, 0.15],
      [0.3, 0.05],
      [0.36, 0.09],
    ],
    lean ? 6 : 10,
  );
  ball(kit.of(WHITE), [x, 0.45, z], 0.11, lean ? 5 : 12);
}

/** A cool box: body, a lid that stands proud, ribs and the dark slots of its handles. */
function crate({ kit, lean, shirt }: Ctx, x: number, y: number, z: number): void {
  soft(kit.of(paint(shirt, 0.6)), [x, y - 0.015, z], [0.46, 0.24, 0.32], 0.025);
  soft(kit.of(WHITE), [x, y + 0.125, z], [0.49, 0.045, 0.35], 0.014);
  if (lean) return;
  for (const s of [-1, 1]) {
    soft(kit.of(BLACK), [x + s * 0.232, y + 0.04, z], [0.008, 0.045, 0.15], 0.002);
    soft(
      kit.of(paint(shirt, 0.45)),
      [x + s * 0.13, y - 0.02, z + 0.162],
      [0.035, 0.2, 0.012],
      0.004,
    );
  }
}

export function buildBeside(ground: Ground, home: Club, lean: boolean): Piece[] {
  coarse = lean;
  const kit = new Kit(lean);
  const ctx: Ctx = { kit, lean, shirt: linear(home.home.shirt), second: linear(home.home.second) };
  /** The front walls of the stands, at the far side and behind the goals. */
  const wall = -(ground.free.z + 1);
  const end = ground.free.x + 1;

  const benches = ground.benches.map(([x, , z]) => ({ x, front: z + 0.4 }));
  for (const { x, front } of benches) dugout(ctx, x, front);
  const z = ground.benches[0][2];
  officials(ctx, 3.8, Math.max(wall + 1, -38.7));
  tunnel(ctx, wall);
  for (const s of [-1, 1]) {
    platform(ctx, s * 19.8, z - 0.2);
    camera(ctx, [s * 19.8, 0.35, z - 0.1], 1.3, -s * 0.35);
    for (const t of [-1, 1])
      camera(ctx, [s * 36, 0, t * 37.4], 1.32, (t < 0 ? 0 : Math.PI) - s * t * 0.3);
  }
  // The steadicam's stand by the tunnel.
  const stand = kit.of(DARK);
  tripod(stand, -4, -37.7, 0.4, 0.35, 0.035);
  stand.bar([-4, 0.3, -37.7], [-4, 1.25, -37.7], 0.05);
  soft(kit.of(BLACK), [-4, 1.38, -37.7], [0.16, 0.22, 0.3], 0.03);
  soft(kit.of(GLASS), [-4, 0.95, -37.78], [0.28, 0.18, 0.04], 0.01);

  for (const s of [-1, 1]) {
    let i = 0;
    for (let at = -29; at <= 29; at += lean ? 7 : 2.3, i++) {
      const boards = Math.abs(at) < 5.5 ? 57.6 : 57;
      photographer(ctx, s * Math.min(boards + 0.75, end - 0.55), at, s, i + (s > 0 ? 1 : 0));
    }
  }
  // Stewards with their backs to the pitch, watching the stands.
  const step = lean ? 16 : 8;
  for (let x = 25; x <= 33; x += step) {
    for (const s of [-1, 1]) {
      chair(kit, s * x, wall + 0.75, Math.PI, HIVIS);
      chair(kit, s * x, -wall - 0.75, 0, HIVIS);
    }
  }
  for (const s of [-1, 1])
    for (const t of lean ? [] : [-17, 17])
      chair(kit, s * (end - 0.55), t, (s * Math.PI) / 2, HIVIS);

  // A stretcher and the physios' things beside the home bench.
  const sx = -23.5;
  const sz = Math.max(wall + 0.8, -38);
  soft(kit.of(HIVIS), [sx, 0.22, sz], [1.9, 0.09, 0.55], 0.03);
  soft(kit.of(RED), [sx - 0.75, 0.3, sz], [0.3, 0.08, 0.4], 0.02);
  const metal = kit.of(METAL);
  for (const s of [-1, 1])
    metal.bar([sx - 1.15, 0.2, sz + s * 0.25], [sx + 1.15, 0.2, sz + s * 0.25], 0.035, 0.035, true);
  soft(kit.of(RED), [sx + 1.4, 0.18, sz], [0.45, 0.32, 0.28], 0.05);
  soft(kit.of(WHITE), [sx + 1.4, 0.19, sz + 0.145], [0.14, 0.045, 0.006], 0.002, 0, true);
  soft(kit.of(WHITE), [sx + 1.4, 0.19, sz + 0.146], [0.045, 0.14, 0.006], 0.002, 0, true);
  // Water crates beside the benches.
  for (const { x, front } of benches) {
    const u = x + Math.sign(x) * -(DUGOUT.wide / 2 + 0.55);
    for (let i = 0; i < 2; i++) crate(ctx, u, 0.14 + i * 0.29, front - 0.3);
    for (let k = 0; k < (lean ? 0 : 6); k++) {
      const at: V3 = [u - 0.15 + (k % 3) * 0.15, 0.57, front - 0.37 + Math.floor(k / 3) * 0.14];
      kit.of(BOTTLE).lathe(
        at,
        [
          [0, 0.033],
          [0.1, 0.033],
          [0.14, 0],
        ],
        6,
      );
    }
  }
  // Cable ramps before the tunnel's mouth, black with yellow backs.
  for (let i = -8; i < 8; i++) {
    soft(
      kit.of(i % 2 ? HIVIS : RUBBER),
      [i * 0.45 + 0.22, 0.025, -39.2 + (wall > -41 ? 0.9 : 0)],
      [0.44, 0.05, 0.3],
      0.018,
      0,
      lean,
    );
  }
  for (const s of [-1, 1]) {
    for (const x of [28, 41]) {
      ballStand(ctx, s * x, -37.1);
      ballStand(ctx, s * x, 37.1);
    }
    for (const t of [-22, -11, 11, 22]) ballStand(ctx, s * 55.35, t);
    // Poles of the goal line cameras, lower towards the gantry.
    for (const t of [-1, 1]) {
      const high = t < 0 ? 2.1 : 1.45;
      const [px, pz] = [s * 52.5, t * 37.5];
      metal.bar([px, 0, pz], [px, high, pz], 0.045);
      tripod(metal, px, pz, 0.35, 0.25, 0.025);
      soft(kit.of(WHITE), [px, high + 0.07, pz - t * 0.04], [0.13, 0.13, 0.22], 0.025);
      soft(kit.of(GLASS), [px, high + 0.07, pz - t * 0.155], [0.07, 0.07, 0.02], 0.006);
      cable(kit, [px, 0.5, pz], [px + s, 0.02, pz + t * 0.5]);
    }
    // Ball catch nets' posts behind the corners.
    for (const t of [-1, 1]) {
      const at: V3 = [s * 55.6, 0, t * 36.9];
      metal.bar(at, [at[0], 0.9, at[2]], 0.03);
      kit.of(NET).line(
        [
          [at[0], 0.9, at[2]],
          [at[0] + s * 0.5, 0.55, at[2]],
          [at[0] + s * 0.9, 0.02, at[2]],
        ],
        0.008,
      );
    }
  }
  // Sprinkler heads in the run-off.
  for (let x = -45; x <= 45; x += 15)
    for (const t of [-36.8, 36.8])
      kit.of(DARK).lathe(
        [x, 0, t],
        [
          [0.0, 0.09],
          [0.025, 0.08],
          [0.03, 0],
        ],
        8,
      );
  // The small roller, parked by a corner.
  const green = kit.of(GREEN);
  barrel(green, [54.1, 0.23, -37.4], [54.9, 0.23, -37.4], 0.23, 0.23, 14);
  for (const s of [-1, 1])
    kit.of(METAL).bar([54.5 + s * 0.38, 0.23, -37.4], [54.5 + s * 0.2, 0.95, -38.2], 0.035);
  kit.of(BLACK).bar([54.25, 0.95, -38.2], [54.75, 0.95, -38.2], 0.05, 0.05, true);

  gantry(ctx, ground.gantry);
  return kit.pieces();
}
