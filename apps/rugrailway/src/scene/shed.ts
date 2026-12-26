/** Where the train sleeps: a wooden shed that a hand sets down over it when evening comes. */
import type { World } from "../core/world";
import { type Kit, Model } from "../look/kit";
import { ball, star } from "./forms";

const [WIDE, LONG, WALL, TOP] = [1.05, 3.1, 2, 3.05];

export interface Shed {
  /** 0 away, 1 over the train. */
  down: number;
  update(dt: number): void;
}

export function createShed(kit: Kit, world: World): Shed {
  const { m } = kit;
  const model = new Model();
  const wood = model.round(m.beech);
  // Boards along the sides, an arch at both ends, a roof of red shingles.
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      wood.box([s * WIDE, 0.27 + i * 0.5, 0], [0.07, 0.235, LONG - 0.1], 0.03);
  for (const s of [-1, 1]) {
    const arch: [number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI * (1 - i / 12);
      arch.push([Math.cos(a) * 0.62, 1.1 + Math.sin(a) * 0.62]);
    }
    const z = s * (LONG - 0.08);
    const panel = (outline: [number, number][]): void =>
      model.flat(m.cream).prism(outline, [0, 0, z], [1, 0, 0], [0, 1, 0], 0.07);
    for (const k of [-1, 1])
      panel([
        [k * 0.62, 0],
        [k * (WIDE + 0.05), 0],
        [k * (WIDE + 0.05), WALL],
        [k * 0.62, WALL],
      ]);
    for (let i = 0; i < 12; i++) {
      const [a, b] = [arch[i]!, arch[i + 1]!];
      panel([a, b, [b[0], WALL], [a[0], WALL]]);
    }
    panel([
      [-WIDE - 0.05, WALL],
      [WIDE + 0.05, WALL],
      [0, TOP - 0.05],
    ]);
    star(model.flat(m.yellow), [0, 2.32, z + s * 0.08], [s, 0, 0], [0, 1, 0], 0.26, 0.05);
  }
  const slope = Math.hypot(WIDE + 0.25, TOP - WALL + 0.24);
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      const x = s * (WIDE + 0.25) * (1 - t);
      const y = WALL - 0.2 + (TOP - WALL + 0.24) * t;
      const [cx, cy] = [(WIDE + 0.25) / slope, (TOP - WALL + 0.24) / slope];
      const half = slope / 12 + 0.05;
      model.round(m.red).prism(
        [
          [-half, -0.05],
          [half, -0.02],
          [half, 0.03],
          [-half, 0.06],
        ],
        [x, y, 0],
        [-s * cx, cy, 0],
        [s * cy, cx, 0],
        LONG + 0.2,
      );
    }
  ball(model.round(m.yellow), [0, TOP + 0.12, 0], [0.15, 0.15, 0.15], 16);
  const slot = kit.mover(model);
  kit.hide(slot);
  let at = 0;
  const shed: Shed = {
    down: 0,
    update(dt) {
      at += Math.max(-dt / 2.2, Math.min(dt / 3.2, shed.down - at));
      const train = world.trains[0];
      if (at <= 0.001 || !train) return kit.hide(slot);
      const { pos, way } = train.bodies[Math.min(1, train.count - 1)]!;
      const k = 1 - (1 - at) ** 3;
      kit.put(
        slot,
        pos[0]!,
        pos[1]! + (1 - k) * 16,
        pos[2]!,
        Math.atan2(way[0]!, way[2]!),
        0,
        0.05 * Math.sin(at * 9) * (1 - at),
      );
    },
  };
  return shed;
}
