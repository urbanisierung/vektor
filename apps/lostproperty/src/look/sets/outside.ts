/** What the streets have in common: falling snow, the town on its hill, smoke from the chimneys. */
import type { V3 } from "@vektor/shell";
import { Chance } from "../../core/chance";
import { type Kit, Model } from "../kit";
import { heap } from "../shapes";
import type { Set } from "../stage";

/** Snow that falls for ever in a box. */
export function snowfall(
  s: Set,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  high: number,
  n: number,
  speed = 0.8,
): void {
  // prettier-ignore
  const { kit } = s;
  const c = new Chance(5);
  const white = kit.glow(0xdfe8ff, 0.9);
  const slots: number[] = [];
  for (let layer = 0; layer < 3; layer++) {
    const m = new Model();
    const out = m.flat(white);
    for (let i = 0; i < n / 3; i++) {
      const [x, y, z] = [x0 + (x1 - x0) * c.next(), high * c.next(), z0 + (z1 - z0) * c.next()];
      const r = 0.012 + 0.014 * c.next();
      const p: V3[] = [[x - r, y, z], [x, y + r, z], [x + r, y, z], [x, y - r, z]]; // prettier-ignore
      out.face(p, [0, 0, 1]);
    }
    slots.push(kit.mover(m, false), kit.mover(m, false));
  }
  s.tick(({ time }) => {
    for (let i = 0; i < 3; i++) {
      const down = (time * speed * (0.8 + i * 0.25) + i * 2) % high;
      const [dx, dz] = [Math.sin(time * 0.3 + i) * 0.35, Math.cos(time * 0.23 + i * 2) * 0.2];
      kit.put(slots[i * 2]!, dx, -down, dz);
      kit.put(slots[i * 2 + 1]!, dx, high - down, dz);
    }
  });
}
export interface HouseLook {
  w: number;
  h: number;
  hex: number;
  roof: number;
  lit: number;
}
/** A small house far away; zero is the middle of its foot. */
export function house(kit: Kit, { w, h, hex, roof, lit }: HouseLook, seed: number): Model {
  const m = new Model();
  const c = new Chance(seed);
  m.box(kit.of("plaster", hex), 0, 0, 0, w, h, w * 0.8);
  const r = w * 0.55;
  const gable = [[-w / 2 - 0.12, 0], [w / 2 + 0.12, 0], [0, r]] as const; // prettier-ignore
  m.cut(kit.of("wood", roof), 0, h, 0, gable, w * 0.86);
  m.cut(kit.of("snow", 0xffffff), 0, h + 0.1, 0, [[-w / 2 - 0.06, 0.06], [0, r + 0.1], [w / 2 + 0.06, 0.06], [w / 2 - 0.1, 0.06], [0, r - 0.04], [-w / 2 + 0.1, 0.06]], w * 0.9); // prettier-ignore
  m.box(kit.of("brick", 0x9a5a48), w * 0.25, h, 0, 0.28, r + 0.35, 0.28).box(kit.of("snow", 0xffffff), w * 0.25, h + r + 0.35, 0, 0.32, 0.07, 0.32); // prettier-ignore
  for (let y = 0.5; y < h - 0.5; y += 0.95) for (let x = -w / 2 + 0.45; x < w / 2 - 0.2; x += 0.75) m.box(c.next() < lit ? kit.glow(0xffb850, 2.6) : kit.plain(0x26344e, 0.3), x, y, w * 0.4, 0.36, 0.52, 0.03); // prettier-ignore
  return m;
}
/** The town on its hill, small and lit. */
export function hill(s: Set, x: number, y: number, z: number, wide: number, seed = 3): void {
  const { kit, m } = s;
  const snow = kit.of("snow", 0xdfe8fa);
  heap(m, snow, x, y - 1, z, wide * 1.5, 5, wide * 0.7, seed);
  const c = new Chance(seed);
  const tints = [0xb87858, 0x8a9ab0, 0xc8a878, 0x9a6a78, 0x7a9088];
  for (let i = 0; i < 15; i++) {
    const t = (i % 8) / 7 - 0.5;
    const row = Math.floor(i / 8);
    const hx = x + t * wide * (1 - row * 0.3) + (c.next() - 0.5) * 0.6;
    const hy = y + 1.8 + (1 - Math.abs(t) * 1.7) * 1.5 + row * 1.0;
    m.add(house(kit, { w: 1.5 + c.next() * 0.7, h: 1.5 + c.next() * 1.2, hex: tints[i % 5]!, roof: 0x5a4a5a, lit: 0.6 }, i + seed), hx, hy, z + 3 - row * 2.2 - Math.abs(t) * 2, (c.next() - 0.5) * 0.4); // prettier-ignore
  }
  // The tower that one sees from everywhere.
  const stone = kit.of("rock", 0xa89a98);
  const [tx, ty, tz] = [x + wide * 0.04, y + 3.8, z - 0.6];
  m.box(stone, tx, ty, tz, 1.6, 5.2, 1.6, 0.05).box(
    stone,
    tx,
    ty + 5.2,
    tz,
    1.95,
    0.25,
    1.95,
    0.04,
  );
  m.turned(
    kit.of("metal", 0x3f7a78),
    tx,
    ty + 5.45,
    tz,
    [
      [0, 1.3],
      [0.4, 1.05],
      [2.6, 0.03],
    ],
    4,
  );
  m.disc(kit.glow(0xffe0a0, 3.2), tx, ty + 4.1, tz + 0.82, 0.58, 0.06, 26);
  m.box(kit.plain(0x1a1420, 0.6), tx, ty + 4.1, tz + 0.87, 0.05, 0.46, 0.02).box(kit.plain(0x1a1420, 0.6), tx - 0.1, ty + 4.1, tz + 0.87, 0.06, 0.34, 0.02, 0); // prettier-ignore
}
