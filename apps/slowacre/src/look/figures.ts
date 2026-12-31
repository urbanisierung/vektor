/** People: a coat like a bell, a head, a hat, two hands, two feet. And one goat. */
import type { V3 } from "@vektor/shell";
import type { PersonId } from "../core/people";
import { blade } from "./crops";
import { compose, type Kit, Model, multiply, unitMat } from "./kit";
import { ball } from "./tortoise";

type Hat = "sou" | "none" | "bowler" | "brim" | "hood" | "beret" | "tall" | "cap" | "straw" | "goggles"; // prettier-ignore
interface Look {
  coat: number;
  trim: number;
  scarf?: number;
  skin: number;
  hair: number;
  hat: Hat;
  hatTint: number;
  /** Metres, and how round. */
  tall: number;
  wide: number;
  hairs: "bun" | "short" | "plaits" | "none" | "beard" | "wild" | "long";
  apron?: number;
  glasses?: boolean;
}
export type Who = PersonId | "you";
const LOOKS: Readonly<Record<Exclude<Who, "thistle">, Look>> = {
  you: { coat: 0x3f6f8a, trim: 0xf0d9a0, scarf: 0xd9532e, skin: 0xe0a882, hair: 0x5a3a24, hat: "straw", hatTint: 0xe6c573, tall: 1.72, wide: 1, hairs: "short" }, // prettier-ignore
  ottoline: { coat: 0x2f4858, trim: 0xe3b23c, scarf: 0xe8e2d0, skin: 0xd99a78, hair: 0xdcdcdc, hat: "sou", hatTint: 0xe3b23c, tall: 1.66, wide: 1.12, hairs: "bun" }, // prettier-ignore
  nettie: { coat: 0xd9532e, trim: 0xf3e6c8, scarf: 0x4a7fb0, skin: 0xe8b48c, hair: 0xb5562a, hat: "none", hatTint: 0, tall: 1.18, wide: 0.86, hairs: "plaits" }, // prettier-ignore
  casimir: { coat: 0x59624a, trim: 0xc9a24a, skin: 0xe9c3a4, hair: 0x3a2c22, hat: "bowler", hatTint: 0x2c2a26, tall: 1.86, wide: 0.84, hairs: "short", glasses: true }, // prettier-ignore
  ismene: { coat: 0xa85a34, trim: 0x5c3a22, scarf: 0x74a39a, skin: 0x8a5636, hair: 0x231a16, hat: "brim", hatTint: 0xb98a52, tall: 1.76, wide: 0.96, hairs: "long" }, // prettier-ignore
  dorrit: { coat: 0x7a6a3a, trim: 0xd9b34a, scarf: 0xb03a4a, skin: 0xc98a5e, hair: 0x4a2a5a, hat: "goggles", hatTint: 0x5a4632, tall: 1.6, wide: 1, hairs: "wild", apron: 0x5a4632 }, // prettier-ignore
  halloran: { coat: 0xe6e2d8, trim: 0x7a8ca0, skin: 0xf0c4a8, hair: 0xc9a06a, hat: "hood", hatTint: 0xdcd8d0, tall: 1.7, wide: 1.2, hairs: "none" }, // prettier-ignore
  marguerite: { coat: 0x4a3a62, trim: 0xb8a06a, scarf: 0x9a3a4a, skin: 0xd7a88c, hair: 0x8a8a92, hat: "beret", hatTint: 0x7a2a3a, tall: 1.8, wide: 0.9, hairs: "short", glasses: true }, // prettier-ignore
  lucjan: { coat: 0x39465e, trim: 0xe0a24a, scarf: 0xe0a24a, skin: 0xc99a7a, hair: 0x4a4038, hat: "tall", hatTint: 0x2c3548, tall: 1.88, wide: 0.92, hairs: "beard" }, // prettier-ignore
  rusk: { coat: 0xf0ece0, trim: 0xb06a4a, skin: 0xe6a888, hair: 0x9a6a3a, hat: "cap", hatTint: 0xf8f6ee, tall: 1.68, wide: 1.34, hairs: "beard", apron: 0xffffff }, // prettier-ignore
};
const ARM = 0.66;

function bodyModel(kit: Kit, l: Look): Model[] {
  const cloth = (hex: number) => kit.of("cloth", hex);
  const w = l.wide;
  const body = new Model();
  const h = l.tall * 0.64;
  body.round(cloth(l.coat)).lathe([[0.2, 0.02], [0.2, 0.36 * w], [0.23, 0.38 * w], [h * 0.45, 0.3 * w], [h * 0.75, 0.24 * w], [h * 0.93, 0.19 * w], [h, 0.1]], 18, [0, 0, 0], "y"); // prettier-ignore
  body.round(cloth(l.trim)).lathe([[0.19, 0.35 * w], [0.19, 0.39 * w], [0.27, 0.385 * w], [0.27, 0.35 * w]], 18, [0, 0, 0], "y"); // prettier-ignore
  if (l.scarf) {
    body.round(cloth(l.scarf)).lathe([[h * 0.9, 0.12], [h * 0.92, 0.2 * w], [h * 0.99, 0.2 * w], [h * 1.03, 0.1]], 14, [0, 0, 0], "y"); // prettier-ignore
    blade(body.round(cloth(l.scarf)), [0.12 * w, h * 0.95, -0.12], 2.7, 0.42, 0.13, 0.1, 1.6);
  }
  if (l.apron) {
    const rows: V3[][] = [];
    for (let i = 0; i <= 5; i++) {
      const y = 0.26 + (h * 0.82 - 0.26) * (i / 5);
      const r = (0.385 - 0.17 * (i / 5)) * w;
      rows.push(Array.from({ length: 7 }, (_, k): V3 => {
        const a = (k / 6 - 0.5) * 1.7;
        return [Math.sin(a) * r, y, Math.cos(a) * r];
      })); // prettier-ignore
    }
    body.round(cloth(l.apron)).grid(rows);
  }
  for (let i = 0; i < 3; i++) ball(body.round(kit.plain(l.trim, 0.4)), [0, h * (0.5 + i * 0.15), (0.292 - i * 0.032) * w], 0.022, [1, 1, 0.6], 7); // prettier-ignore

  // The head's own zero is the neck.
  const head = new Model();
  const skin = kit.plain(l.skin, 0.62);
  const r = 0.185 + (l.tall < 1.3 ? 0.01 : 0);
  ball(head.round(skin), [0, r * 0.95, 0.01], r, [1, 1.06, 0.96], 18);
  ball(head.round(kit.plain(l.skin, 0.6, { baseColor: warm(l.skin) })), [0, r * 0.86, r * 1.02], 0.036, [1, 0.95, 1], 9); // prettier-ignore
  const dark = kit.plain(0x1c1512, 0.25);
  for (const s of [-1, 1]) {
    ball(head.round(dark), [s * 0.068, r * 1.08, r * 0.88], 0.021, [1, 1.35, 0.6], 8);
    ball(head.round(kit.plain(l.skin, 0.7, { baseColor: warm(l.skin) })), [s * 0.115, r * 0.78, r * 0.76], 0.034, [1, 0.7, 0.4], 8); // prettier-ignore
    ball(head.round(skin), [s * r * 0.98, r * 0.95, 0], 0.04, [0.6, 1, 1], 8);
    if (l.glasses) {
      const loop: V3[] = Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * 6.283;
        return [s * 0.07 + Math.cos(a) * 0.05, r * 1.07 + Math.sin(a) * 0.05, r * 0.98];
      });
      head.round(kit.plain(0x8a6a2a, 0.3)).pipe(loop, 0.006, 5);
    }
    if (l.hairs !== "none") head.round(kit.of("cloth", l.hair)).pipe([[s * 0.035, r * 1.36, r * 0.86], [s * 0.1, r * 1.38, r * 0.78]], 0.011, 5); // prettier-ignore
  }
  head.round(kit.plain(0x7a3a30, 0.7)).pipe([[-0.04, r * 0.55, r * 0.86], [0, r * 0.5, r * 0.89], [0.045, r * 0.56, r * 0.855]], 0.0075, 5); // prettier-ignore
  const hair = head.round(kit.of("cloth", l.hair));
  if (l.hairs !== "none") ball(hair, [0, r * 1.16, -0.035], r * 1.04, [1.02, 0.95, 0.98], 14);
  if (l.hairs === "bun") ball(hair, [0, r * 1.5, -r * 0.98], 0.085, [1, 1, 1], 10);
  if (l.hairs === "plaits")
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) ball(hair, [s * (r + 0.035 + i * 0.02), r * 0.85 - i * 0.07, -0.02], 0.043 - i * 0.004, [1, 1, 1], 8); // prettier-ignore
  if (l.hairs === "beard") {
    ball(hair, [0, r * 0.38, r * 0.52], 0.125, [1.05, 0.95, 0.72], 12);
    ball(hair, [0, r * 0.66, r * 0.86], 0.05, [1.5, 0.42, 0.7], 9);
  }
  if (l.hairs === "wild") for (let i = 0; i < 11; i++) ball(hair, [Math.sin(i * 2.4) * r * 0.95, r * (1.1 + 0.07 * i), Math.cos(i * 2.4) * r * 0.7 - 0.07], 0.075, [1, 1, 1], 7); // prettier-ignore
  if (l.hairs === "long") hair.lathe([[-0.14, 0.05], [-0.12, 0.13], [0.1, 0.17], [0.2, 0.15]], 12, [0, 0, -0.07], "y"); // prettier-ignore
  hatOn(kit, head, l, r);

  const arm = new Model();
  arm.round(cloth(l.coat)).lathe([[-0.42, 0.075], [-0.41, 0.085], [-0.2, 0.075], [0, 0.07], [0.05, 0.02]], 10, [0, 0, 0], "y"); // prettier-ignore
  arm.round(cloth(l.trim)).lathe([[-0.44, 0.07], [-0.44, 0.09], [-0.38, 0.09], [-0.38, 0.07]], 10, [0, 0, 0], "y"); // prettier-ignore
  ball(arm.round(skin), [0, -0.485, 0], 0.062, [0.9, 1, 1], 9);
  const foot = new Model();
  const boot = foot.round(kit.of("leaf", 0x5a3d28, { roughness: 0.6 }));
  ball(boot, [0, 0.07, 0.05], 0.1, [0.85, 0.78, 1.45], 10);
  boot.lathe(
    [
      [0.06, 0.075],
      [0.26, 0.085],
      [0.28, 0.05],
    ],
    9,
    [0, 0, 0],
    "y",
  );
  return [body, head, arm, arm, foot, foot];
}
const linear = (v: number): number => (v / 255) ** 2.2;
const warm = (hex: number): [number, number, number] => {
  return [
    linear((hex >> 16) & 255) * 1.05,
    linear((hex >> 8) & 255) * 0.72,
    linear(hex & 255) * 0.7,
  ];
};
function hatOn(kit: Kit, head: Model, l: Look, r: number): void {
  const felt = kit.of(l.hat === "straw" ? "wicker" : "cloth", l.hatTint, l.hat === "straw" ? { tiling: 3 } : {}); // prettier-ignore
  const m = head.round(felt);
  const y = r * 1.5;
  const turn = (rings: (readonly [number, number])[], at: V3 = [0, y, -0.02]): void => m.lathe(rings, 20, at, "y"); // prettier-ignore
  const band = (low: number, high: number, wide: number, hex: number): void => head.round(kit.of("cloth", hex)).lathe([[low, wide - 0.01], [low, wide + 0.008], [high, wide + 0.004], [high, wide - 0.012]], 18, [0, y, -0.02], "y"); // prettier-ignore
  switch (l.hat) {
    case "straw":
      turn([[-0.02, 0.15], [-0.045, 0.37], [-0.02, 0.38], [0.02, 0.185], [0.14, 0.165], [0.18, 0.1], [0.185, 0.01]]); // prettier-ignore
      band(0.02, 0.07, 0.185, 0xb03a2a);
      break;
    case "brim":
      turn([[-0.02, 0.15], [-0.02, 0.33], [0.0, 0.335], [0.02, 0.18], [0.15, 0.15], [0.17, 0.08], [0.13, 0.01]]); // prettier-ignore
      band(0.02, 0.06, 0.18, l.trim);
      break;
    case "bowler":
      turn([[-0.01, 0.15], [0.012, 0.25], [0.03, 0.245], [0.02, 0.185], [0.12, 0.18], [0.2, 0.1], [0.215, 0.01]]); // prettier-ignore
      band(0.02, 0.055, 0.187, 0x5a4a3a);
      break;
    case "sou":
      turn([[-0.09, 0.2], [-0.1, 0.32], [-0.08, 0.32], [0, 0.2], [0.1, 0.17], [0.15, 0.09], [0.16, 0.01]], [0, y, -0.05]); // prettier-ignore
      break;
    case "tall":
      turn([[-0.01, 0.15], [-0.01, 0.255], [0.01, 0.255], [0.02, 0.175], [0.3, 0.19], [0.32, 0.17], [0.32, 0.01]]); // prettier-ignore
      band(0.02, 0.08, 0.178, l.trim);
      break;
    case "beret":
      ball(m, [0.05, y + 0.03, -0.03], 0.215, [1.1, 0.36, 1.05], 16);
      ball(m, [0.05, y + 0.11, -0.03], 0.022, [1, 1, 1], 6);
      break;
    case "hood":
      m.lathe([[-0.3, 0.17], [-0.18, 0.21], [0.02, 0.212], [0.13, 0.13], [0.15, 0.01]], 18, [0, y - 0.05, -0.055], "y"); // prettier-ignore
      break;
    case "cap":
      ball(m, [0, y + 0.1, -0.02], 0.2, [1.1, 0.75, 1.05], 14);
      turn([
        [-0.05, 0.17],
        [-0.05, 0.195],
        [0.05, 0.19],
        [0.06, 0.15],
      ]);
      break;
    case "goggles": {
      const strap = head.round(kit.of("cloth", l.hatTint));
      strap.lathe([[0, 0.17], [0, 0.198], [0.045, 0.192], [0.045, 0.16]], 18, [0, r * 1.38, -0.015], "y"); // prettier-ignore
      for (const s of [-1, 1]) {
        ball(head.round(kit.plain(0xb08a3a, 0.3)), [s * 0.068, r * 1.52, r * 0.86], 0.052, [1, 1, 0.6], 10); // prettier-ignore
        ball(
          head.round(kit.plain(0x9fd6d9, 0.08)),
          [s * 0.068, r * 1.52, r * 0.93],
          0.04,
          [1, 1, 0.5],
          9,
        );
      }
      break;
    }
    case "none":
  }
}
function goatModel(kit: Kit): Model[] {
  const wool = kit.of("cloth", 0xefe8da, { tiling: 2.2 });
  const grey = kit.of("cloth", 0x8f8678);
  const gold = kit.plain(0xd9a93a, 0.28);
  const body = new Model();
  ball(body.round(wool), [0, 0.68, 0], 0.32, [0.86, 0.92, 1.45], 18);
  ball(body.round(wool), [0, 0.8, 0.36], 0.2, [0.9, 1.15, 1], 12);
  blade(body.round(wool), [0, 0.88, -0.42], 3.14, 0.2, 0.12, 0.8);
  // Chain of office.
  const chain: V3[] = Array.from({ length: 19 }, (_, i) => {
    const a = (i / 18) * 6.283;
    return [Math.sin(a) * 0.2, 0.93 - 0.1 * Math.cos(a), 0.43 + Math.cos(a) * 0.15];
  });
  body.round(gold).pipe(chain, 0.018, 6);
  ball(body.round(gold), [0, 0.79, 0.6], 0.06, [1, 1, 0.4], 12);
  const head = new Model();
  ball(head.round(wool), [0, 0.1, 0.04], 0.135, [0.9, 1, 1.1], 14);
  ball(head.round(wool), [0, 0.03, 0.19], 0.085, [0.95, 0.85, 1.35], 12);
  ball(head.round(kit.plain(0x4a3a34, 0.5)), [0, 0.045, 0.3], 0.035, [1.2, 0.7, 0.6], 8);
  for (const s of [-1, 1]) {
    ball(head.round(kit.plain(0xd9a93a, 0.2)), [s * 0.1, 0.13, 0.1], 0.03, [0.6, 1, 1], 8);
    head.flat(kit.plain(0x140f0c, 0.3)).box([s * 0.117, 0.13, 0.1], [0.006, 0.007, 0.019]);
    blade(head.round(wool), [s * 0.1, 0.16, 0], s * 1.5, 0.2, 0.09, 0.05, 0.6);
    head.round(grey).pipe([[s * 0.05, 0.2, 0], [s * 0.09, 0.36, -0.06], [s * 0.14, 0.43, -0.2], [s * 0.18, 0.38, -0.31]], 0.028, 8); // prettier-ignore
  }
  blade(head.round(grey), [0, -0.03, 0.2], 0.1, 0.22, 0.09, -0.4, 1.2);
  const leg = new Model();
  leg.round(wool).lathe(
    [
      [-0.4, 0.045],
      [-0.2, 0.06],
      [0.05, 0.09],
    ],
    9,
    [0, 0, 0],
    "y",
  );
  leg.round(kit.plain(0x3a302a, 0.6)).lathe([[-0.5, 0.05], [-0.49, 0.055], [-0.39, 0.045]], 9, [0, 0, 0], "y"); // prettier-ignore
  return [body, head, leg, leg, leg, leg];
}

export interface Pose {
  x: number;
  y: number;
  z: number;
  /** Radians. */
  yaw: number;
  /** Steps gone, in radians; how fast, 0..1. */
  stride: number;
  pace: number;
  /** The working arm: 0 hangs, 1 up in front. Two hands when `both`. */
  arm: number;
  both: boolean;
  /** Bent over, 0..1; sitting, 0..1; talking, 0..1. */
  bend: number;
  sit: number;
  talk: number;
}
export const poseOf = (): Pose => ({ x: 0, y: 0, z: 0, yaw: 0, stride: 0, pace: 0, arm: 0, both: false, bend: 0, sit: 0, talk: 0 }); // prettier-ignore

export class Figure {
  private readonly slots: number[];
  private readonly goat: boolean;
  private readonly tall: number;
  private readonly root = unitMat();
  private readonly part = unitMat();
  private readonly out = unitMat();
  /** The right hand, in the shell's metres: tools go there. */
  readonly hand = unitMat();
  constructor(
    private readonly kit: Kit,
    readonly who: Who,
  ) {
    this.goat = who === "thistle";
    const models = who === "thistle" ? goatModel(kit) : bodyModel(kit, LOOKS[who]);
    this.tall = who === "thistle" ? 1 : LOOKS[who].tall;
    this.slots = models.map((m) => kit.mover(m));
  }
  hide(): void {
    for (const s of this.slots) this.kit.hide(s);
  }
  private set(part: number, x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0): void {
    compose(this.part, 0, x, y, z, yaw, pitch, roll);
    multiply(this.out, 0, this.root, this.part, 0);
    this.kit.set(this.slots[part]!, this.out);
  }
  show(p: Pose, time: number): void {
    const step = Math.sin(p.stride);
    const lift = Math.abs(Math.cos(p.stride)) * p.pace;
    const breath = Math.sin(time * 1.7 + p.x) * 0.006;
    if (this.goat) {
      compose(this.root, 0, p.x, p.y + 0.03 * lift, p.z, p.yaw);
      this.set(0, 0, 0, 0, 0, 0.03 * step * p.pace);
      const chew = 0.03 * Math.sin(time * 6) * Math.max(0, Math.sin(time * 0.4));
      this.set(1, 0, 0.96 + breath, 0.52, 0.25 * Math.sin(time * 0.31), 0.06 + chew + p.bend * 0.8); // prettier-ignore
      const swing = 0.5 * step * p.pace;
      this.set(2, 0.14, 0.5, 0.28, 0, swing);
      this.set(3, -0.14, 0.5, 0.28, 0, -swing);
      this.set(4, 0.14, 0.5, -0.3, 0, -swing);
      this.set(5, -0.14, 0.5, -0.3, 0, swing);
      return;
    }
    const low = p.sit * 0.2;
    compose(this.root, 0, p.x, p.y, p.z, p.yaw);
    const sway = 0.05 * step * p.pace;
    const lean = p.bend * 0.55 + 0.07 * p.pace;
    const h = this.tall * ARM;
    this.set(0, 0, 0.05 * lift - low + breath, 0, 0, lean, sway);
    const top = this.tall * 0.63;
    const [hy, hz] = [Math.cos(lean) * top, Math.sin(lean) * top];
    const nod = p.talk * 0.09 * Math.sin(time * 7.3);
    this.set(1, -sway * top, 0.05 * lift - low + hy + breath, hz, 0.16 * Math.sin(time * 0.43 + p.z) * (1 - p.talk), lean * 0.4 + nod, -sway * 0.6); // prettier-ignore
    const wide = 0.2 * (this.who === "you" ? 1 : LOOKS[this.who as Exclude<Who, "thistle">].wide);
    const shoulder = h * 0.86;
    const [sy, sz] = [Math.cos(lean) * shoulder + 0.05 * lift - low, Math.sin(lean) * shoulder];
    const swing = 0.55 * step * p.pace;
    const wave = p.talk * 0.5 * (0.5 + 0.5 * Math.sin(time * 3.1));
    const up = p.arm * 1.35;
    this.set(2, wide, sy, sz, 0, -swing - (p.both ? up : 0) - wave, 0.26);
    this.set(3, -wide, sy, sz, 0, swing - up, -0.26);
    this.hand.set(this.out);
    // From the shoulder down to the hand.
    for (let r = 0; r < 3; r++) this.hand[12 + r] = this.out[12 + r]! - 0.48 * this.out[4 + r]!;
    for (const [i, s] of [
      [4, 1],
      [5, -1],
    ] as const) {
      // prettier-ignore
      const f = Math.sin(p.stride + (s > 0 ? 0 : Math.PI));
      const u = Math.max(0, Math.cos(p.stride + (s > 0 ? 0 : Math.PI)));
      this.set(i, s * 0.11, u * 0.12 * p.pace, f * 0.2 * p.pace + p.sit * 0.3, 0, u * 0.4 * p.pace);
    }
  }
}
