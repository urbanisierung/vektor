/**
 * The two ends of the pit building. Model +x runs from bay 0 to bay 9 (see `arrange`), so the stair pavilion at the entry reaches
 * to -x and race control at the other end to +x.
 */
import type { V3 } from "@vektor/shell/shape";
import { Print } from "../brands";
import { CAST, DARK, type Kit, lit, type Model, WARM_LIGHT, WHITE } from "../kit";
import { balustrade, DEEP, EAVE, LEVEL } from "./pits-garage";
import { block, CLEAR, front, INSIDE, rear, sign, TIMBER, top } from "./pits-parts";

const { open, fascia, lounge, terrace, soffit, roof } = LEVEL;
const FLOORS = [0, lounge, terrace] as const;

/** A wall of glass on the outer side, looking towards -x, with its posts. */
function sideGlass(kit: Kit, x: number, z0: number, z1: number, y1: number, panes: number): void {
  kit.of(CLEAR).face([
    [x, 0, z0],
    [x, 0, z1],
    [x, y1, z1],
    [x, y1, z0],
  ]);
  const dark = kit.of(DARK);
  for (let k = 0; k <= panes; k++) {
    const z = z0 + ((z1 - z0) * k) / panes;
    dark.bar([x, 0, z], [x, y1, z], 0.08);
  }
  for (const y of [3.1, lounge, terrace, y1]) dark.bar([x, y, z0], [x, y, z1], 0.08, 0.14);
}

function stairs(kit: Kit, level: number): void {
  const [cast, dark, wood] = [kit.of(CAST), kit.of(DARK), kit.of(TIMBER)];
  const near = level === 0;
  // The closed back half, the floor and the roof.
  block(cast, [-7, 0], [-0.5, soffit], [8, DEEP], false);
  block(cast, [-7.6, 0], [soffit + 0.1, roof], [EAVE, DEEP + 0.3]);
  if (level === 2) {
    front(dark, -6.9, -0.1, 0, soffit, 0.3);
    block(cast, [-7, 0], [fascia, lounge], [0, 8]);
    return;
  }
  top(kit.of(INSIDE), -7, 0, 0.1, 8, 0.02);
  front(kit.of(INSIDE), -6.9, 0, 0, soffit, 7.98);
  // Landings at each floor.
  for (const y of FLOORS.slice(1)) block(cast, [-6.9, 0], [y - 0.25, y], [5.8, 7.95]);
  // Glass to the road and to the side.
  front(kit.of(CLEAR), -6.9, -0.1, 0, soffit, 0.3);
  for (let k = 0; k <= (kit.lean || !near ? 2 : 5); k++) {
    const x = -6.9 + (6.8 * k) / (kit.lean || !near ? 2 : 5);
    dark.bar([x, 0, 0.29], [x, soffit, 0.29], 0.09);
  }
  for (const y of [3.1, lounge, terrace]) dark.bar([-6.9, y, 0.29], [-0.1, y, 0.29], 0.14, 0.14);
  sideGlass(kit, -6.9, 0.3, 8, soffit, kit.lean || !near ? 2 : 5);
  // Two flights to each floor, side by side, seen through the glass.
  const rises: [number, number][] = [
    [0, lounge],
    [lounge, terrace],
  ];
  for (const [from, to] of rises) {
    const half = (from + to) / 2;
    block(cast, [-6.9, -0.2], [half - 0.2, half], [1, 2.2]);
    for (const [x0, x1, a, b] of [
      [-6.4, -4, from, half],
      [-3, -0.6, to, half],
    ] as const) {
      // `a` is the height at the back, by the floor's landing.
      dark.bar([x0, a - 0.15, 5.8], [x0, b - 0.15, 2.2], 0.12, 0.35);
      dark.bar([x1, a - 0.15, 5.8], [x1, b - 0.15, 2.2], 0.12, 0.35);
      const steps = kit.lean || !near ? 4 : Math.round(Math.abs(b - a) / 0.18);
      for (let k = 0; k < steps; k++) {
        const t = (k + 0.5) / steps;
        const [y, z] = [a + (b - a) * t, 5.8 - 3.6 * t];
        block(cast, [x0, x1], [y - 0.06, y], [z - 0.17, z + 0.17]);
      }
      if (near) dark.bar([x1, a + 1.05, 5.8], [x1, b + 1.05, 2.2], 0.06);
    }
    if (near) block(kit.of(WARM_LIGHT), [-5, -2], [to - 0.34, to - 0.3], [6.4, 6.8]);
  }
  // Timber slats on the closed part.
  if (near)
    for (let z = 8.4; z < DEEP; z += kit.lean ? 1.2 : 0.45)
      block(wood, [-7.1, -7.005], [3.1, soffit - 0.2], [z, z + 0.14]);
  rear(dark, -4.2, -2.8, 0, 2.2, DEEP + 0.012);
}

export const pitsEnd: Model = {
  levels: [120, 350, 3000].map((to, level) => ({ to, build: (kit: Kit) => stairs(kit, level) })),
};

/** Middle of the tower and of the stage in front of it. */
const TOWER = { x: 14.5, z: 10 };
const STAGE = 7;

const ring = (r: number, sides: number, y: number): V3[] =>
  Array.from({ length: sides }, (_, i): V3 => {
    const a = ((i + 0.5) / sides) * Math.PI * 2;
    return [TOWER.x + Math.cos(a) * r, y, TOWER.z + Math.sin(a) * r];
  });
/** A band between two rings, seen from outside: straight, leaning or flat. */
function band(
  kit: Kit,
  stuff: Parameters<Kit["of"]>[0],
  r0: number,
  y0: number,
  r1: number,
  y1: number,
  sides: number,
): void {
  const [a, b] = [ring(r0, sides, y0), ring(r1, sides, y1)];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    kit.of(stuff).face([a[j]!, a[i]!, b[i]!, b[j]!]);
  }
}

/** The landmark: a slim shaft between three white blades, a clock ring, the glazed control room and its masts. */
function tower(kit: Kit, level: number): void {
  const sides = level === 2 ? 5 : kit.lean || level === 1 ? 10 : 20;
  const near = level === 0 && !kit.lean;
  band(kit, CAST, 1.8, 6, 1.5, 19, sides);
  if (level === 2) {
    band(kit, CAST, 1.5, 19, 4.4, 19.8, sides);
    band(kit, DARK, 4.4, 19.8, 5.2, 22.4, sides);
    band(kit, WHITE, 6.2, 22.4, 6.2, 22.7, sides);
    band(kit, WHITE, 6.2, 22.7, 0.3, 23.2, sides);
    kit.of(WHITE).bar([TOWER.x, 23, TOWER.z], [TOWER.x, 28.4, TOWER.z], 0.3);
    return;
  }
  // Blades that lean out to carry the room.
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + (k * Math.PI * 2) / 3;
    const at = (r: number, y: number): V3 => [
      TOWER.x + Math.cos(a) * r,
      y,
      TOWER.z + Math.sin(a) * r,
    ];
    kit.of(WHITE).bar(at(2.7, 6), at(2.05, 16), 0.3, 0.75, true);
    kit.of(WHITE).bar(at(2.05, 16), at(4.3, 19.6), 0.3, 0.6, true);
  }
  // Floor of the room, its leaning glass, the roof with a thin far edge.
  band(kit, DARK, 1.5, 18.6, 4.3, 19.4, sides);
  band(kit, WHITE, 4.3, 19.4, 4.4, 19.8, sides);
  band(kit, CLEAR, 4.4, 19.8, 5.2, 22.4, sides);
  band(kit, DARK, 3, 22.4, 6.2, 22.55, sides);
  band(kit, WHITE, 6.2, 22.55, 6.2, 22.68, sides);
  band(kit, WHITE, 6.2, 22.68, 0.6, 23.2, sides);
  // Clock ring: a band round the shaft with four faces.
  band(kit, DARK, 2.5, 16.2, 2.5, 17.4, sides);
  band(kit, WHITE, 1.5, 17.4, 2.6, 17.45, sides);
  band(kit, DARK, 1.6, 16.15, 2.5, 16.2, sides);
  for (let k = 0; k < 4; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const on = (r: number, across: number, up: number): V3 => [
      TOWER.x + c * r - s * across,
      16.8 + up,
      TOWER.z + s * r + c * across,
    ];
    const n = kit.lean || level ? 8 : 16;
    kit.of(INSIDE).face(
      Array.from({ length: n }, (_, i): V3 => {
        const t = (-i / n) * Math.PI * 2;
        return on(2.56, Math.cos(t) * 0.55, Math.sin(t) * 0.55);
      }),
    );
    kit.of(DARK).bar(on(2.59, 0, 0), on(2.59, 0, 0.45), 0.06, 0.02);
    kit.of(DARK).bar(on(2.6, 0, 0), on(2.6, 0.3, -0.1), 0.08, 0.02);
  }
  // Desks, screens and ceiling light in the control room.
  band(kit, INSIDE, 1.2, 19.82, 1.2, 22.35, sides);
  band(kit, TIMBER, 3.8, 19.8, 3.8, 20.6, sides);
  kit.of(DARK).flat(
    ring(4.35, sides, 0).map(([x, , z]) => [x, z] as const),
    19.81,
  );
  band(kit, WARM_LIGHT, 3.2, 22.34, 2.6, 22.34, sides);
  const posts = ring(1, sides, 0);
  for (let i = 0; i < sides; i += near ? 1 : 2) {
    const [x, , z] = posts[i]!;
    const [dx, dz] = [x - TOWER.x, z - TOWER.z];
    kit
      .of(DARK)
      .bar(
        [TOWER.x + dx * 4.43, 19.8, TOWER.z + dz * 4.43],
        [TOWER.x + dx * 5.23, 22.4, TOWER.z + dz * 5.23],
        0.07,
      );
    if (near && i % 2 === 0)
      sign(
        kit.of(lit),
        Print.sponsor(i),
        TOWER.x + dx * 3.83,
        20.85,
        TOWER.z + dz * 3.83,
        0.6,
        0.36,
        dz > 0,
      );
  }
  // Masts, their dishes and whips.
  const steel = kit.of(WHITE);
  for (const [dx, dz, high] of [
    [0, 0, 28.4],
    [1.8, 1, 26],
    [-1.6, 1.2, 25],
  ] as const) {
    const [x, z] = [TOWER.x + dx, TOWER.z + dz];
    steel.bar([x, 22.9, z], [x, high, z], 0.14);
    if (near)
      for (let y = 24; y < high; y += 0.9) steel.bar([x - 0.45, y, z], [x + 0.45, y, z], 0.04);
  }
  if (near) {
    for (const s of [-1, 1])
      block(
        kit.of(WHITE),
        [TOWER.x + s * 0.5 - 0.2, TOWER.x + s * 0.5 + 0.2],
        [25.2, 25.9],
        [TOWER.z - 0.12, TOWER.z],
      );
    for (const p of ring(5.9, sides, 22.8)) steel.bar(p, [p[0], 23.5, p[2]], 0.05);
    const rail = ring(5.9, sides, 23.5);
    steel.bars([...rail, rail[0]!], 0.05);
  }
}

/** The prize giving stage: three steps under a wall of sponsors. The winner's stands in the middle. */
function stage(kit: Kit, level: number): void {
  const [dark, white] = [kit.of(DARK), kit.of(WHITE)];
  // Seen from the road, x grows to the left: second left, third right.
  for (const [n, dx, high] of [
    [1, 0, 0.9],
    [2, 2.4, 0.6],
    [3, -2.4, 0.4],
  ] as const) {
    block(
      white,
      [STAGE + dx - 1.15, STAGE + dx + 1.15],
      [lounge, lounge + high],
      [1.2, 2.6],
      false,
    );
    if (level === 0)
      sign(kit.of(lit), Print.digit(n), STAGE + dx, lounge + high / 2, 1.18, 0.36, 0.36);
  }
  block(dark, [STAGE - 5, STAGE + 5], [lounge, lounge + 3.3], [4.2, 4.4]);
  const [cols, rows] = level === 0 ? (kit.lean ? [4, 3] : [6, 5]) : [2, 1];
  const [w, h] = [9.6 / cols, 2.9 / rows];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      sign(
        kit.of(lit),
        Print.sponsor(r * 3 + c),
        STAGE - 4.8 + w * (c + 0.5),
        lounge + 0.25 + h * (r + 0.5),
        4.185,
        w * 0.9,
        Math.min(h * 0.85, w * 0.225),
      );
  // A thin canopy over it.
  block(white, [STAGE - 5.4, STAGE + 5.4], [lounge + 3.55, lounge + 3.75], [0.4, 5]);
  if (level === 0) {
    block(kit.of(WARM_LIGHT), [STAGE - 4.6, STAGE + 4.6], [lounge + 3.5, lounge + 3.54], [1, 1.15]);
    for (const x of [-5.2, 5.2])
      dark.bar([STAGE + x, lounge, 4.3], [STAGE + x, lounge + 3.6, 4.3], 0.16);
  }
}

function podium(kit: Kit, level: number): void {
  const [cast, dark] = [kit.of(CAST), kit.of(DARK)];
  const near = level === 0;
  // The house behind the hall, and the hall's side walls.
  block(cast, [0, 22], [-0.5, fascia], [8, DEEP], false);
  block(cast, [21.6, 22], [-0.5, fascia], [0, 8]);
  block(cast, [0, 0.3], [-0.5, fascia], [0, 8]);
  // The balcony: a wide slab far out over the hall's doors.
  block(cast, [0, 22], [fascia, lounge], [-1.5, DEEP]);
  if (level < 2) block(dark, [0.1, 21.9], [fascia - 0.1, fascia], [-1.35, 0.2]);
  if (level === 2) {
    front(dark, 0.3, 21.6, 0, open, 0.3);
    block(cast, [0.3, 21.6], [open, fascia], [0, 0.5]);
    block(dark, [STAGE - 5, STAGE + 5], [lounge, lounge + 3.6], [4.2, 4.4]);
    block(cast, [10.6, 22], [lounge, terrace], [6.6, 15], false);
    return;
  }
  // Scrutineering hall: a lit room behind tall glass doors.
  top(kit.of(INSIDE), 0.3, 21.6, 0, 8, 0.02);
  front(kit.of(INSIDE), 0.3, 21.6, 0, fascia, 7.98);
  block(cast, [0.3, 21.6], [open, fascia], [0, 0.4]);
  front(kit.of(CLEAR), 0.3, 21.6, 0, open, 0.25);
  const doors = near && !kit.lean ? 12 : 4;
  for (let k = 0; k <= doors; k++) {
    const x = 0.35 + (21.2 * k) / doors;
    dark.bar([x, 0, 0.23], [x, open, 0.23], k % 3 === 0 ? 0.3 : 0.08, 0.1);
  }
  dark.bar([0.3, 2.9, 0.22], [21.6, 2.9, 0.22], 0.08, 0.12);
  if (near) {
    // The weighing platform and the gauges.
    block(dark, [8, 14], [0.02, 0.1], [2, 5.5]);
    for (const x of [3, 18]) block(kit.of(WHITE), [x - 1, x + 1], [0, 1], [6, 6.8], false);
    for (let x = 2.5; x < 21; x += 3.4)
      block(kit.of(WARM_LIGHT), [x - 0.6, x + 0.6], [fascia - 0.62, fascia - 0.58], [2, 2.3]);
    sign(kit.of(lit), Print.marshal, 11, 5.25, -0.015, 1.8, 0.9);
    balustrade(kit, 0, 22, lounge, -1.42);
  } else front(kit.of(CLEAR), 0, 22, lounge, lounge + 1.1, -1.42);
  // Race control's offices under the tower, and the low roof beside the stage.
  block(dark, [11, 21.6], [lounge, terrace - 0.3], [7, 15], false);
  block(cast, [10.6, 22], [terrace - 0.3, terrace], [6.4, DEEP]);
  front(kit.of(CLEAR), 11, 21.6, lounge, terrace - 0.3, 6.6);
  if (near) {
    for (let x = 11; x <= 21.61; x += kit.lean ? 5.3 : 1.77)
      dark.bar([x, lounge, 6.58], [x, terrace - 0.3, 6.58], 0.09);
    rear(kit.of(WARM_LIGHT), 11.5, 21, 8.4, 8.5, 15.012);
    for (let x = 1; x < 10.5; x += kit.lean ? 1.2 : 0.4)
      block(kit.of(TIMBER), [x, x + 0.12], [lounge, 9.4], [15, 15.15]);
    block(cast, [0, 11], [9.4, 9.6], [8, 15.3]);
    rear(dark, 2, 3.2, 0, 2.2, DEEP + 0.012);
    rear(dark, 8, 20, 2.6, 4.4, DEEP + 0.012);
  }
}

export const controlTower: Model = {
  levels: [130, 350, 3000].map((to, level) => ({
    to,
    build: (kit: Kit) => {
      podium(kit, level);
      if (level < 2) stage(kit, level);
      tower(kit, level);
    },
  })),
};
