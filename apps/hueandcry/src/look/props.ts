/** Heaps on the quays, the market, and light things that a car sends flying. */
import { Chance } from "../core/chance";
import { BITS, type City, type PropKind } from "../core/city";
import type { Palette } from "./houses";
import { type Kit, Model } from "./kit";

type V3 = [number, number, number];
const TAU = Math.PI * 2;
const ball = (r: number): [number, number][] => [[-r, 0], [-r * 0.6, r * 0.8], [r * 0.3, r * 0.95], [r, 0]]; // prettier-ignore

function heap(kit: Kit, p: Palette, kind: PropKind, seed: number): Model {
  const m = new Model();
  const c = new Chance(seed);
  switch (kind) {
    case "crates":
      for (const [x, z, y] of [
        [-0.75, -0.6, 0],
        [0.75, -0.55, 0],
        [-0.7, 0.65, 0],
        [0.8, 0.6, 0],
        [-0.2, 0, 1.2],
      ] as const) {
        // prettier-ignore
        const h = 0.6;
        const yaw = c.between(-0.14, 0.14);
        m.flat(p.wood).box([x, y + h, z], [0.62, h, 0.56], 0.02, yaw);
        m.flat(kit.of("wood", 0xb98a58)).box(
          [x, y + h * 2 + 0.02, z],
          [0.66, 0.04, 0.6],
          0.01,
          yaw,
        );
        if (c.next() < 0.5) m.flat(p.cloths[c.below(6)]!).box([x, y + h * 2 + 0.07, z], [0.26, 0.012, 0.26], 0, yaw); // prettier-ignore
      }
      break;
    case "barrels":
      for (const [x, z, y] of [
        [-0.8, -0.5, 0],
        [0, -0.55, 0],
        [0.8, -0.45, 0],
        [-0.75, 0.45, 0],
        [0.1, 0.4, 0],
        [-0.35, 0, 1],
      ] as const) {
        // prettier-ignore
        const what = c.next() < 0.6 ? p.wood : p.awnings[c.below(5)]!;
        m.round(what).lathe([[0, 0], [0, 0.34], [0.5, 0.42], [0.98, 0.34], [1, 0.3], [0.94, 0]], 12, [x, y, z], "y"); // prettier-ignore
        for (const h of [0.2, 0.78]) m.round(p.dark).lathe([[h, 0.4], [h + 0.07, 0.41]], 12, [x, y, z], "y"); // prettier-ignore
      }
      break;
    case "nets": {
      const net = kit.of("cloth", [0x4f7f78, 0xa8694a, 0x5a6f94][seed % 3]!);
      m.round(net).lathe(
        [
          [0, 1.5],
          [0.25, 1.3],
          [0.55, 0.9],
          [0.75, 0],
        ],
        11,
        [0, 0, 0],
        "y",
      );
      for (let i = 0; i < 9; i++) {
        const a = c.next() * TAU;
        const r = c.between(0.3, 1.2);
        m.round(kit.plain(i % 2 ? 0xe8741a : 0xf3efe2, 0.6)).lathe(ball(0.15), 8, [Math.cos(a) * r, 0.75 - r * 0.42, Math.sin(a) * r], "y"); // prettier-ignore
      }
      break;
    }
    case "pipes": {
      const iron = kit.of("sheet", [0xb06a4a, 0x7d8a90, 0x9a9488][seed % 3]!);
      for (const [z, y] of [
        [-0.75, 0.38],
        [0, 0.38],
        [0.75, 0.38],
        [-0.38, 1.02],
        [0.38, 1.02],
      ] as const) {
        // prettier-ignore
        m.round(iron).pipe([[-2.8, y, z], [2.8, y, z]], 0.37, 10);
        for (const s of [-1, 1]) m.flat(p.dark).face(Array.from({ length: 10 }, (_, i): V3 => [s * 2.82, y + Math.sin((i / 10) * TAU) * 0.29, z + Math.cos((i / 10) * TAU) * 0.29]), [s, 0, 0]); // prettier-ignore
      }
      break;
    }
    case "stall": {
      const [a, w] = [p.awnings[seed % 5]!, p.white];
      m.flat(p.wood).box([0, 0.5, 0.35], [2.2, 0.5, 0.75], 0.03);
      for (let i = 0; i < 6; i++) {
        const hue = kit.plain([0xe8741a, 0xc62a1e, 0xf2bf27, 0x6fa03a, 0x6f4a98, 0xe7d9a8][(i + seed) % 6]!, 0.6); // prettier-ignore
        for (let k = 0; k < 7; k++) m.round(hue).lathe(ball(0.13), 6, [-1.85 + i * 0.74 + (k % 3) * 0.2 - 0.2, 1.1 + (k % 2) * 0.05, 0.1 + Math.floor(k / 3) * 0.26], "y"); // prettier-ignore
      }
      for (const x of [-2.2, 2.2]) for (const z of [-1.2, 1.2]) m.flat(p.wood).box([x, 1.2, z], [0.05, 1.2, 0.05], 0); // prettier-ignore
      for (let k = 0; k < 10; k++) {
        const [x0, x1] = [-2.4 + k * 0.48, -1.92 + k * 0.48];
        m.flat(k % 2 ? w : a).face([[x0, 2.75, -1.4], [x1, 2.75, -1.4], [x1, 2.35, 0.7], [x0, 2.35, 0.7]], [0, 1, 0]); // prettier-ignore
        m.flat(k % 2 ? w : a).face([[x0, 2.35, 0.7], [x1, 2.35, 0.7], [x1, 2.1, 0.7], [x0, 2.1, 0.7]], [0, 0, 1]); // prettier-ignore
      }
      break;
    }
    case "fountain": {
      const stone = kit.of("slabs", 0xd9cfba);
      m.round(stone).lathe([[0, 3.6], [0.6, 3.6], [0.7, 3.4], [0.7, 3.1], [0.35, 3]], 28, [0, 0, 0], "y"); // prettier-ignore
      m.round(kit.plain(0x5fbfc6, 0.05, { clearcoat: 1 })).lathe([[0.5, 3.05], [0.5, 0]], 28, [0, 0, 0], "y"); // prettier-ignore
      m.round(stone).lathe([[0.4, 0.7], [1.6, 0.4], [1.7, 1.5], [1.9, 1.55], [1.8, 0]], 20, [0, 0, 0], "y"); // prettier-ignore
      // An open hand, of course.
      const bronze = kit.plain(0x5f9a86, 0.5, { metallic: 0.5 });
      m.round(bronze).lathe([[1.7, 0.28], [2.3, 0.3], [2.6, 0.5], [2.8, 0.45], [2.85, 0]], 12, [0, 0, 0], "y"); // prettier-ignore
      for (let i = 0; i < 5; i++) {
        const t = -0.5 + i * 0.62;
        const [cs, sn] = [Math.cos(t), Math.sin(t)];
        m.round(bronze).pipe([[cs * 0.35, 2.7, sn * 0.35], [cs * 0.85, 3.2, sn * 0.85], [cs * 0.95, i ? 4 : 3.6, sn * 0.95]], 0.13, 7); // prettier-ignore
      }
    }
  }
  return m;
}
export async function props(kit: Kit, city: City, p: Palette): Promise<void> {
  const kinds = new Map<string, number[]>();
  for (const q of city.props) {
    const key = `${q.kind} ${q.seed % 3}`;
    const list = kinds.get(key) ?? [];
    list.push(q.x, city.land(q.x, q.z), q.z, q.yaw, 1);
    kinds.set(key, list);
  }
  for (const [key, list] of kinds) {
    const [kind, seed] = key.split(" ") as [PropKind, string];
    kit.many(heap(kit, p, kind, Number(seed)), list);
  }
}

/** In the order of `BITS`. */
export function bits(kit: Kit, p: Palette): Model[] {
  const wood = p.wood;
  return BITS.map((kind) => {
    const m = new Model();
    switch (kind) {
      case "oranges":
        for (const x of [-0.45, 0.45]) {
          m.flat(wood).box([x, 0.4, 0], [0.4, 0.4, 0.42], 0.02);
          for (let i = 0; i < 9; i++) m.round(kit.plain(x < 0 ? 0xf08a1c : 0x9cc03a, 0.55)).lathe(ball(0.13), 6, [x - 0.24 + (i % 3) * 0.24, 0.86, -0.24 + Math.floor(i / 3) * 0.24], "y"); // prettier-ignore
        }
        break;
      case "table":
        m.round(p.white).lathe([[0, 0.3], [0.05, 0.06], [0.74, 0.05], [0.76, 0.5], [0.8, 0.5], [0.8, 0]], 14, [0, 0, 0], "y"); // prettier-ignore
        for (const s of [-1, 1]) m.flat(kit.plain(0xc9402f, 0.6)).box([s * 0.85, 0.46, 0], [0.22, 0.04, 0.22], 0.02); // prettier-ignore
        for (let i = 0; i < 8; i++) {
          const [t, u] = [(i / 8) * TAU, ((i + 1) / 8) * TAU];
          m.flat(i % 2 ? p.white : p.awnings[0]!).face([[0, 2.5, 0], [Math.cos(t) * 1.15, 2.1, Math.sin(t) * 1.15], [Math.cos(u) * 1.15, 2.1, Math.sin(u) * 1.15]], [0, 1, 0]); // prettier-ignore
        }
        m.flat(wood).pipe(
          [
            [0, 0.8, 0],
            [0, 2.5, 0],
          ],
          0.035,
          5,
        );
        break;
      case "bin":
        m.round(p.metal).lathe([[0, 0.3], [0.9, 0.36], [0.92, 0.4], [1.02, 0.36], [1.08, 0.08], [1.14, 0]], 12, [0, 0, 0], "y"); // prettier-ignore
        break;
      case "flowers":
        for (let i = 0; i < 5; i++) {
          const [x, z] = [-0.55 + (i % 3) * 0.55, i < 3 ? -0.25 : 0.3];
          m.round(p.metal).lathe(
            [
              [0, 0.14],
              [0.42, 0.19],
            ],
            8,
            [x, 0, z],
            "y",
          );
          m.round(p.leaf).lathe(
            [
              [0.35, 0.1],
              [0.55, 0.27],
              [0.7, 0],
            ],
            7,
            [x, 0, z],
            "y",
          );
          for (let k = 0; k < 5; k++) m.round(kit.plain([0xe0527a, 0xf2bf27, 0xf3efe2, 0x8a5fc0, 0xe8741a][i]!, 0.7)).lathe(ball(0.1), 6, [x + Math.cos(k * 1.26) * 0.15, 0.7, z + Math.sin(k * 1.26) * 0.15], "y"); // prettier-ignore
        }
        break;
      case "boxes":
        m.flat(wood).box([0, 0.35, 0], [0.5, 0.35, 0.4], 0.02);
        m.flat(kit.of("wood", 0xc49a68)).box([0.1, 0.98, 0.05], [0.36, 0.28, 0.32], 0.02, 0.3);
        break;
      case "sign":
        for (const s of [-1, 1]) m.flat(wood).face([[-0.4, 1.1, 0], [0.4, 1.1, 0], [0.4, 0, s * 0.35], [-0.4, 0, s * 0.35]], [0, 0.3, s]); // prettier-ignore
        for (const s of [-1, 1]) m.flat(kit.plain(0x23302c, 0.8)).face([[-0.32, 1, s * 0.05], [0.32, 1, s * 0.05], [0.32, 0.18, s * 0.31], [-0.32, 0.18, s * 0.31]], [0, 0.3, s]); // prettier-ignore
    }
    return m;
  });
}
