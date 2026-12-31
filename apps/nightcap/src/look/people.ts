/** Everybody in the town: soft, round, asleep. A sleeper is put together from parts, so that sixty of them take few drawings. */
import { FOLK, SHIRTS } from "../core/folk";
import { D, DREAMS, type Dream, MOST } from "../core/tuning";
import { COLOURS, ICONS } from "./icons";
import { type Kit, Model, Pool, type Texture } from "./kit";
import { ball } from "./town";

/** Light colours of linen, and strong ones for caps. */
const LINEN = [0xf4ecdf, 0xf2b8a8, 0xa9c8ee, 0xf3d58c, 0xc4b2e8, 0xa9dcc4, 0xf0a7bd, 0xdfe6f2];
const CAPS = [0xd64f4a, 0x3f7fc4, 0xe9a03a, 0x4c9a86, 0x8d5cc0, 0xd4647f, 0xe8e2d4, 0x5c6cc9];
const SKIN = [0xf2c7a4, 0xd9a07a, 0xa87252, 0x7c5140];
export const BUILD = [[0.92, 1.05], [1, 0.97], [1.2, 0.94]] as const; // prettier-ignore

function shirt(kit: Kit, texture: Texture, hue: number): Model {
  const m = new Model();
  const cloth = kit.of(texture, LINEN[hue]!);
  // A bell with a wavy hem.
  const rows: [number, number, number][][] = [];
  for (const [y, r, wave] of [[0.17, 0.02, 0], [0.13, 0.27, 0.035], [0.17, 0.31, 0.035], [0.36, 0.27, 0.02], [0.56, 0.21, 0.008], [0.7, 0.16, 0], [0.77, 0.09, 0], [0.78, 0.001, 0]] as const) // prettier-ignore
    rows.push(Array.from({ length: 22 }, (_, i) => {
      const a = (i / 22) * Math.PI * 2;
      const k = r + wave * Math.sin(a * 7);
      return [Math.sin(a) * k, y, Math.cos(a) * k * 0.88];
    })); // prettier-ignore
  m.round(cloth).grid(rows, true);
  const white = kit.of("plain", 0xffffff);
  m.round(white).lathe(
    [
      [0, 0.12],
      [0.03, 0.15],
      [0.06, 0.11],
    ],
    14,
    [0, 0.72, 0],
    "y",
  );
  for (const y of [0.42, 0.55]) ball(m.round(white), [0, y, y > 0.5 ? 0.19 : 0.235], 0.022, 0.022, 0.014, 8); // prettier-ignore
  return m;
}
/** Both arms stretched out, from the shoulders. */
function arms(kit: Kit, texture: Texture, hue: number): Model {
  const m = new Model();
  const cloth = kit.of(texture, LINEN[hue]!);
  for (const s of [-1, 1]) {
    m.round(cloth).pipe(
      [
        [s * 0.13, 0, 0],
        [s * 0.17, 0, 0.14],
        [s * 0.15, -0.01, 0.34],
      ],
      0.07,
      9,
    );
    ball(m.round(kit.paint(0xe9b793, 0.7)), [s * 0.145, -0.02, 0.4], 0.055, 0.04, 0.065, 9);
  }
  return m;
}
function head(kit: Kit, skin: number): Model {
  const m = new Model();
  const face = kit.paint(skin, 0.75);
  ball(m.round(face), [0, 0, 0], 0.235, 0.215, 0.215, 20);
  ball(m.round(kit.paint(skin, 0.6, { emissive: [0.02, 0.004, 0.002] })), [0, -0.02, 0.22], 0.048, 0.042, 0.045, 10); // prettier-ignore
  const dark = kit.paint(0x2a1c22, 0.8);
  for (const s of [-1, 1]) {
    // Eyes closed: two arcs hanging down.
    m.round(dark).pipe([[s * 0.05, 0.035, 0.212], [s * 0.085, 0.012, 0.205], [s * 0.125, 0.03, 0.188]], 0.012, 5); // prettier-ignore
    ball(m.round(kit.paint(0xe2836f, 0.9)), [s * 0.125, -0.05, 0.165], 0.045, 0.03, 0.025, 9);
    ball(m.round(face), [s * 0.23, -0.01, 0.01], 0.045, 0.055, 0.035, 9);
  }
  ball(m.round(kit.paint(0x7a2f36, 0.8)), [0.012, -0.105, 0.187], 0.026, 0.02, 0.014, 8);
  return m;
}
/** The cap without its bobble; it hangs to the back. */
function cap(kit: Kit, colour: number): Model {
  const m = new Model();
  const wool = kit.of("plain", colour);
  const path = [[0, 0.09, -0.02, 0.232], [0, 0.17, -0.03, 0.2], [0, 0.26, -0.07, 0.15], [0, 0.32, -0.16, 0.1], [0, 0.31, -0.27, 0.06], [0, 0.25, -0.35, 0.03]] as const; // prettier-ignore
  const rows = path.map(([x, y, z, r], k) => {
    const n = path[Math.min(k + 1, path.length - 1)]!;
    const p = path[Math.max(k - 1, 0)]!;
    const [dy, dz] = [n[1] - p[1], n[2] - p[2]];
    const l = Math.hypot(dy, dz);
    return Array.from({ length: 16 }, (_, i): [number, number, number] => {
      const a = (i / 16) * Math.PI * 2;
      const [u, v] = [Math.sin(a) * r, Math.cos(a) * r];
      return [x + u, y - (v * dz) / l, z + (v * dy) / l];
    });
  });
  m.round(wool).grid(rows, true);
  m.round(kit.of("plain", 0xffffff)).lathe([[0.03, 0.2], [0.03, 0.25], [0.07, 0.272], [0.12, 0.255], [0.13, 0.2]], 18, [0, 0.02, -0.01], "y"); // prettier-ignore
  return m;
}
export const BOBBLE = [0, 0.22, -0.39] as const;

function icon(kit: Kit, dream: Dream, size: number, half: number, material: number): Model {
  const m = new Model();
  for (const o of ICONS[dream])
    fan(m, o.map(([x, y]) => [x * size, y * size] as const), half, material); // prettier-ignore
  return m;
}
const turn = (a: readonly [number, number], b: readonly [number, number], c: readonly [number, number]): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); // prettier-ignore
/** Outlines may be hollow: cut into triangles by hand, ear by ear. */
function fan(
  m: Model,
  points: readonly (readonly [number, number])[],
  half: number,
  material: number,
): void {
  // prettier-ignore
  const list = [...points];
  const area = list.reduce((s, [x, y], i) => {
    const [u, v] = list[(i + 1) % list.length]!;
    return s + x * v - u * y;
  }, 0);
  if (area < 0) list.reverse();
  const flat = m.flat(material as never);
  const side = (a: readonly [number, number], b: readonly [number, number]): void =>
    flat.face([[a[0], a[1], -half], [b[0], b[1], -half], [b[0], b[1], half], [a[0], a[1], half]], [b[1] - a[1], a[0] - b[0], 0]); // prettier-ignore
  list.forEach((p, i) => side(p, list[(i + 1) % list.length]!));
  for (let guard = 0; list.length > 2 && guard < 400; guard++) {
    const i = guard % list.length;
    const [a, b, c] = [list[(i + list.length - 1) % list.length]!, list[i]!, list[(i + 1) % list.length]!]; // prettier-ignore
    if (turn(a, b, c) <= 1e-9) continue;
    if (list.some((p) => p !== a && p !== b && p !== c && turn(a, b, p) >= 0 && turn(b, c, p) >= 0 && turn(c, a, p) >= 0)) continue; // prettier-ignore
    flat.face([[a[0], a[1], half], [b[0], b[1], half], [c[0], c[1], half]], [0, 0, 1]); // prettier-ignore
    list.splice(i, 1);
  }
}

export interface Pose {
  x: number;
  y: number;
  z: number;
  /** 1 to the right. */
  yaw: number;
  /** In the plane of the picture. */
  roll: number;
  /** Arms up from the level. */
  reach: number;
  /** Feet: how far in their step, and how much. */
  step: number;
  stride: number;
  size: number;
  /** Head down on the chest. */
  nod: number;
  dream: number;
  /** 0..1 how strongly the medal shows. */
  glow: number;
}
export interface People {
  /** Draws somebody of the town. */
  show(person: number, pose: Pose): void;
  /** Only head and cap, on a pillow, snoring. */
  asleep(person: number, x: number, y: number, z: number, breath: number): void;
  /** Only the picture of a dream, in the air. */
  medal(dream: number, x: number, y: number, z: number, size: number): void;
  rest(): void;
}
const kindOf = (i: number): string => `${FOLK[i]!.shirt} ${FOLK[i]!.hue}`;

const texture = (k: string): [Texture, number] => {
  const [s, h] = k.split(" ").map(Number);
  return [SHIRTS[s!]!, h!];
};

const round = (r: number): [number, number][] => Array.from({ length: 28 }, (_, k) => [Math.cos((k / 28) * Math.PI * 2) * r, Math.sin((k / 28) * Math.PI * 2) * r]); // prettier-ignore

export function createPeople(kit: Kit): People {
  const kinds = [...new Set(FOLK.map((_, i) => kindOf(i)))];
  const many = kinds.map((k) => FOLK.filter((_, i) => kindOf(i) === k).length);
  const shirts = kinds.map((k, i) => new Pool(kit, shirt(kit, ...texture(k)), many[i]!));
  const sleeves = kinds.map((k, i) => new Pool(kit, arms(kit, ...texture(k)), many[i]!));
  const heads = SKIN.map((s, i) => new Pool(kit, head(kit, s), FOLK.filter((_, k) => k % SKIN.length === i).length)); // prettier-ignore
  const caps = CAPS.map((c, i) => new Pool(kit, cap(kit, c), FOLK.filter((f) => f.cap === i).length)); // prettier-ignore
  const foot = new Model();
  ball(foot.round(kit.paint(0xe0aa86, 0.8)), [0, 0.045, 0.05], 0.065, 0.05, 0.12, 10);
  const feet = new Pool(kit, foot, MOST * 2, false);
  const wool = new Model();
  ball(wool.round(kit.of("plain", 0xffffff)), [0, 0, 0], 0.075, 0.075, 0.075, 10);
  const plain = new Pool(kit, wool, MOST);
  const lit = DREAMS.map((d) => {
    const m = new Model();
    ball(m.round(kit.glow(COLOURS[d], 2.4)), [0, 0, 0], 0.11, 0.11, 0.11, 10);
    return new Pool(kit, m, 24, false);
  });
  const discs = DREAMS.map((d) => {
    const m = icon(kit, d, 0.3, 0.03, kit.glow(COLOURS[d], 2.1));
    m.flat(kit.paint(0x0e1738, 0.5, { emissive: [0.012, 0.02, 0.07] })).prism(round(0.41), [0, 0, -0.05], [1, 0, 0], [0, 1, 0], 0.02); // prettier-ignore
    m.flat(kit.glow(COLOURS[d], 1.1)).prism(round(0.46), [0, 0, -0.08], [1, 0, 0], [0, 1, 0], 0.02);
    return new Pool(kit, m, 24, false);
  });
  const all = [...shirts, ...sleeves, ...heads, ...caps, feet, plain, ...lit, ...discs];
  return {
    show(person, p) {
      const f = FOLK[person]!;
      const [wide, tall] = BUILD[f.build]!;
      const { size: s } = p;
      const kind = kinds.indexOf(kindOf(person));
      const [cr, sr] = [Math.cos(p.roll), Math.sin(p.roll)];
      const [cy, sy] = [Math.cos(p.yaw), Math.sin(p.yaw)];
      /** A place on the body, turned with it. */
      const place = (
        slot: number,
        x: number,
        y: number,
        z: number,
        roll = 0,
        pitch = 0,
        sx = 1,
        sYs = 1,
      ): void => {
        // prettier-ignore
        const ax = (cy * x + sy * z) * s;
        const az = (cy * z - sy * x) * s;
        const ay = y * s;
        kit.put(slot, p.x + ax * cr - ay * sr, p.y + ax * sr + ay * cr, p.z + az, p.yaw, pitch, p.roll + roll, s * sx, s * sYs, s * sx); // prettier-ignore
      };
      const bounce = p.stride * 0.035 * Math.abs(Math.sin(p.step));
      const sway = p.stride * 0.07 * Math.sin(p.step);
      place(shirts[kind]!.take(), 0, bounce, 0, sway, 0, wide, tall);
      const shoulder = 0.62 * tall + bounce;
      // The arms go up and down in the plane of the picture: they point to where one walks.
      const slot = sleeves[kind]!.take();
      const swing = p.reach + p.stride * 0.06 * Math.sin(p.step * 2);
      place(slot, 0, shoulder, 0.08, Math.sign(sy || 1) * swing, 0, 1, 1);
      const up = 0.93 * tall + bounce * 1.4;
      const nod = -Math.sign(sy || 1) * p.nod + sway * 0.6;
      place(heads[person % SKIN.length]!.take(), 0, up, 0.02, nod);
      place(caps[f.cap]!.take(), 0, up, 0.02, nod);
      const bob = 0.03 * Math.sin(p.step * 2 + 1) * p.stride;
      const bobble = p.dream ? lit[p.dream - 1]! : plain;
      place(bobble.take(), 0, up + BOBBLE[1] + bob, BOBBLE[2] + 0.02);
      for (const side of [-1, 1]) {
        const a = p.step + (side > 0 ? Math.PI : 0);
        place(feet.take(), side * 0.1 * wide, p.stride * 0.07 * Math.max(0, Math.sin(a)), 0.02 + p.stride * 0.13 * Math.cos(a)); // prettier-ignore
      }
      if (p.dream && p.glow > 0) this.medal(p.dream, p.x, p.y + 1.95 * s, p.z + 0.1, p.glow);
    },
    asleep(person, x, y, z, breath) {
      const s = 0.82 + 0.02 * breath;
      kit.put(heads[person % SKIN.length]!.take(), x, y, z, 0, -0.45, 0, s);
      kit.put(caps[FOLK[person]!.cap]!.take(), x, y, z, 0, -0.45, 0, s);
      kit.put(plain.take(), x + 0.17, y + 0.22, z + 0.02, 0, 0, 0, s);
    },
    medal(dream, x, y, z, size) {
      if (dream < 1 || dream > D[DREAMS.at(-1)!]) return;
      kit.put(discs[dream - 1]!.take(), x, y, z, 0, 0, 0, size);
    },
    rest() {
      for (const pool of all) pool.rest();
    },
  };
}
