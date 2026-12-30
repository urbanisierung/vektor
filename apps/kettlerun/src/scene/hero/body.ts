/**
 * Tilly, a young otter: every part of her as a shape about its own joint. She looks along +z, y is up, her left is +x.
 * What belongs to one side is made for `side` 1 and mirrored.
 */
import { isLean, type MaterialId, type MeshData } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { ball, turned } from "../../look/forms";
import { type Kit, Model } from "../../look/kit";
import { limb, smooth, spot } from "../foes/shape";
import { type Coat, fur } from "./fur";

const TAU = Math.PI * 2;
export type Shape = [MaterialId, MeshData][];

/** Lengths that the skeleton and the shapes share. */
export const HIP = 0.375;
export const THIGH = 0.16;
export const SHIN = 0.17;
export const NECK = 0.33;
export const UPPER = 0.15;
export const FORE = 0.14;
export const TAIL = [0.13, 0.13, 0.13, 0.12, 0.12, 0.11] as const;
export const RIBBON = 0.15;
export const EYE: V3 = [0.118, 0.245, 0.2];

export function palette({ stuff }: Kit) {
  const soft = (r: number, g: number, b: number): MaterialId =>
    stuff.plain({ baseColor: [r, g, b], roughness: 0.86 });
  return {
    brown: soft(0.2, 0.082, 0.032),
    dark: soft(0.105, 0.042, 0.018),
    light: soft(0.3, 0.135, 0.055),
    cream: soft(0.78, 0.6, 0.38),
    pale: soft(0.9, 0.76, 0.56),
    sand: soft(0.58, 0.39, 0.21),
    coat: stuff.plain({ baseColor: [0.9, 0.43, 0.018], roughness: 0.42, clearcoat: 0.55 }),
    lining: stuff.plain({ baseColor: [0.62, 0.56, 0.42], roughness: 0.9 }),
    seam: stuff.plain({ baseColor: [0.6, 0.24, 0.012], roughness: 0.6 }),
    boot: stuff.plain({ baseColor: [0.012, 0.075, 0.13], roughness: 0.3, clearcoat: 0.8 }),
    sole: stuff.plain({ baseColor: [0.62, 0.52, 0.36], roughness: 0.8 }),
    scarf: stuff.plain({ baseColor: [0.62, 0.028, 0.018], roughness: 0.9 }),
    stripe: stuff.plain({ baseColor: [0.86, 0.74, 0.52], roughness: 0.9 }),
    leather: stuff.plain({ baseColor: [0.16, 0.06, 0.022], roughness: 0.55 }),
    brass: stuff.plain({ baseColor: [0.86, 0.55, 0.2], roughness: 0.28, metallic: 1 }),
    copper: stuff.plain({ baseColor: [0.9, 0.46, 0.28], roughness: 0.24, metallic: 1 }),
    white: stuff.plain({ baseColor: [0.86, 0.84, 0.8], roughness: 0.12, clearcoat: 1 }),
    iris: stuff.plain({ baseColor: [0.13, 0.045, 0.01], roughness: 0.15, clearcoat: 1 }),
    black: stuff.plain({ baseColor: [0.008, 0.007, 0.009], roughness: 0.12, clearcoat: 1 }),
    nose: stuff.plain({ baseColor: [0.035, 0.018, 0.018], roughness: 0.28, clearcoat: 0.7 }),
    shine: stuff.plain({ baseColor: [0.9, 0.9, 0.9], roughness: 0.3, emissive: [1.1, 1.1, 1.1] }),
    tongue: stuff.plain({ baseColor: [0.7, 0.16, 0.14], roughness: 0.45 }),
    blush: stuff.plain({ baseColor: [0.5, 0.2, 0.13], roughness: 0.9 }),
    tooth: stuff.plain({ baseColor: [0.86, 0.82, 0.72], roughness: 0.3 }),
    enamel: stuff.of("enamel", 0xf2eee2, { clearcoat: 0.8 }),
    blue: stuff.of("enamel", 0x23489a, { clearcoat: 0.8 }),
    wood: stuff.of("board", 0xc98a52, { clearcoat: 0.3 }),
  };
}
type Palette = ReturnType<typeof palette>;

/** Rings from below: height, half width, half depth, how far ahead its middle is. */
type Ring = readonly [number, number, number, number];
function shell(
  m: Mesher,
  rings: readonly Ring[],
  sides: number,
  from = 0,
  to = TAU,
  flip = false,
  bend?: (p: V3, a: number, row: number) => V3,
): void {
  const closed = to - from > TAU - 1e-6;
  const n = closed ? sides : sides + 1;
  const rows = rings.map(([y, rx, rz, z], row) =>
    Array.from({ length: n }, (_, k): V3 => {
      const a = from + ((to - from) * k) / sides;
      const p: V3 = [Math.sin(a) * rx, y, z + Math.cos(a) * rz];
      return bend ? bend(p, a, row) : p;
    }),
  );
  m.grid(flip ? rows.toReversed() : rows, closed);
}

const skin = (make: (m: Mesher) => void): MeshData => {
  const m = new Mesher();
  make(m);
  return m.build(180);
};
const all = (...lists: (Shape | Model)[]): Shape =>
  lists.flatMap((l) => (l instanceof Model ? l.meshes(50) : l));

export function shapes(kit: Kit) {
  const c = palette(kit);
  const lean = isLean(kit.engine.context.quality.tier);
  let seed = 7;
  const mix = {
    [c.brown]: [
      [c.light, 0.3],
      [c.dark, 0.22],
    ],
    [c.dark]: [[c.brown, 0.3]],
    [c.cream]: [
      [c.pale, 0.3],
      [c.sand, 0.22],
    ],
  } satisfies Coat["mix"];
  /** Fewer and thicker hairs on small screens. */
  const furry = (mesh: MeshData, plain: Coat): Shape => {
    const coat = { mix, ...plain };
    return fur(
      mesh,
      lean ? { ...coat, hairs: Math.round(coat.hairs * 0.4), wide: coat.wide * 1.5 } : coat,
      ++seed,
    );
  };
  return {
    c,
    head: () => head(c, furry),
    ear: (side: number) => ear(c, furry, side),
    eye: () => eye(c),
    iris: () => iris(c),
    lid: () => lid(c, furry),
    brow: (side: number) => brow(c, side),
    smile: () => smile(c),
    gape: () => gape(c),
    chest: () => chest(c, furry),
    hips: () => hips(c),
    upper: (side: number) => upper(c, side),
    fore: () => fore(c, furry),
    hand: (side: number) => hand(c, furry, side),
    thigh: () => thigh(c),
    shin: () => shin(c),
    foot: (side: number) => foot(c, side),
    tail: (i: number) => tail(c, furry, i),
    knot: () => knot(c),
    ribbon: (i: number) => ribbon(c, i),
    pack: () => pack(c),
    cover: () => cover(c),
    handle: () => handle(c),
  };
}
type Furry = (mesh: MeshData, coat: Coat) => Shape;

/** Joint: the top of the neck. Broad and rather flat, with full cheeks, as otters are. */
function head(c: Palette, furry: Furry): Shape {
  const middle: V3 = [0, 0.24, 0.015];
  const skull = skin((m) =>
    ball(m, middle, [0.285, 0.245, 0.262], 36, 0.94, ([x, y, z]) => {
      // Fuller below, flatter on top.
      const low = Math.max(0, -y / 0.245);
      const cheeks = 1 + 0.09 * Math.sin(Math.min(1, low * 1.5) * Math.PI);
      return [x * cheeks, y > 0 ? y * 0.93 : y, z * (1 + 0.03 * low)];
    }),
  );
  const snout = skin((m) => {
    ball(m, [0, 0.165, 0.225], [0.118, 0.082, 0.098], 26);
    for (const side of [-1, 1]) ball(m, [side * 0.052, 0.163, 0.272], [0.072, 0.062, 0.066], 20);
  });
  // The light of the face: muzzle, cheeks and throat, up between the eyes in a point.
  const pale = ([x, y, z]: V3): boolean => {
    const h = y - middle[1];
    const w = Math.abs(x);
    if (z < -0.02 - h * 0.25) return false;
    return h < -0.035 - w * 0.12 + 0.03 * Math.sin(w * 26 + 1);
  };
  const tone = (p: V3, n: V3): MaterialId => (pale(p) ? c.cream : n[2] < -0.75 ? c.dark : c.brown);
  const model = new Model();
  ball(model.round(c.nose), [0, 0.216, 0.318], [0.052, 0.036, 0.034], 20, 0.85, ([x, y, z]) => [
    x * (1 + 4 * y),
    y,
    z,
  ]);
  ball(model.round(c.shine), [0.017, 0.236, 0.343], [0.011, 0.007, 0.005], 8);
  // Whiskers.
  for (const side of [-1, 1])
    for (const [y, dy, long] of [
      [0.178, 0.06, 0.2],
      [0.163, 0.01, 0.215],
      [0.147, -0.045, 0.19],
    ] as const) {
      const at: V3 = [side * 0.098, y, 0.298];
      limb(
        model.round(c.stripe),
        [
          at,
          [at[0] + side * long * 0.55, y + dy * 0.7, at[2] - 0.02],
          [at[0] + side * long, y + dy * 0.8 - 0.015, at[2] - 0.075],
        ],
        [0.0042, 0.003, 0.0012],
        4,
      );
    }
  for (const side of [-1, 1])
    ball(model.round(c.blush), [side * 0.205, 0.158, 0.168], [0.03, 0.02, 0.016], 12);
  // A tuft that never lies flat.
  const mop = model.round(c.dark);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const r = 0.011 * Math.sqrt(i);
    const [x, z] = [Math.sin(a) * r * 1.25, 0.045 + Math.cos(a) * r];
    const tall = 0.13 - 0.016 * Math.sqrt(i) + 0.012 * Math.sin(i * 5);
    limb(
      mop,
      [
        [x, 0.45, z],
        [x * 1.5, 0.465 + tall * 0.45, z * 1.1 - 0.004],
        [x * 2.5, 0.465 + tall * 0.85, z * 1.5 + 0.012],
        [x * 3.1, 0.465 + tall, z * 1.9 + 0.045],
      ],
      [0.017, 0.016, 0.009, 0.001],
      10,
    );
  }
  return all(
    furry(skull, {
      hairs: 9000,
      long: 0.05,
      wide: 0.0085,
      blend: 0.022,
      comb: [0, -0.55, -0.83],
      flat: 0.8,
      tone,
      grow: ([x, y, z]) => {
        // Short around the eyes, long at the cheeks.
        const near = Math.hypot(Math.abs(x) - EYE[0], y - EYE[1], z - EYE[2]);
        if (near < 0.075) return 0;
        const cheek = Math.max(0, Math.abs(x) - 0.17) * Math.max(0, 0.27 - y) * 60;
        return Math.min(1, 0.36 + (near - 0.075) * 5) * (0.75 + Math.min(1.1, cheek));
      },
    }),
    furry(snout, {
      hairs: 2200,
      long: 0.02,
      blend: 0.012,
      wide: 0.006,
      comb: [0, -0.4, -0.9],
      flat: 0.85,
      tone: ([x, y]) => (y > 0.222 + Math.abs(x) * 0.3 ? c.brown : c.cream),
    }),
    model,
  );
}

/** Joint: its foot on the head. Small and round. */
function ear(c: Palette, furry: Furry, side: number): Shape {
  const cup = skin((m) => ball(m, [0, 0.045, 0], [0.068, 0.068, 0.034], 20));
  const inner = new Model();
  ball(inner.round(c.blush), [side * 0.006, 0.043, 0.019], [0.044, 0.044, 0.02], 16);
  return all(
    furry(cup, {
      hairs: 650,
      long: 0.026,
      wide: 0.007,
      comb: [side * 0.3, 0.6, -0.5],
      flat: 0.7,
      tone: () => c.dark,
      grow: ([, , z]) => (z > 0.022 ? 0.4 : 1),
    }),
    inner,
  );
}

/** Joint: the middle of the ball. */
function eye(c: Palette): Shape {
  const m = new Model();
  ball(m.round(c.white), [0, 0, 0], [0.08, 0.08, 0.08], 24);
  return all(m);
}
function iris(c: Palette): Shape {
  const m = new Model();
  spot(m.round(c.iris), [0, 0, 0.0665], [0, 0, 1], 0.054, 0.054, 24);
  spot(m.round(c.black), [0, 0, 0.0745], [0, 0, 1], 0.036, 0.036, 20);
  ball(m.round(c.shine), [0.017, 0.022, 0.0815], [0.0135, 0.015, 0.006], 10);
  ball(m.round(c.shine), [-0.017, -0.018, 0.0805], [0.006, 0.006, 0.004], 8);
  return all(m);
}
/** The upper lid: half a ball that rolls down over the eye. */
function lid(c: Palette, furry: Furry): Shape {
  const half = skin((m) => {
    const rows: V3[][] = [];
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * (Math.PI / 2);
      rows.push(
        Array.from({ length: 24 }, (_, k): V3 => {
          const b = (k / 24) * TAU;
          return [
            Math.sin(b) * Math.cos(a) * 0.0915,
            Math.sin(a) * 0.0915,
            Math.cos(b) * Math.cos(a) * 0.0915,
          ];
        }),
      );
    }
    m.grid(rows, true);
  });
  const lash = new Model();
  const edge = Array.from({ length: 15 }, (_, i): V3 => {
    const a = ((i / 14) * 2 - 1) * 1.25;
    return [Math.sin(a) * 0.092, 0, Math.cos(a) * 0.092];
  });
  // Shut, it shows a merry bow; open, that has gone up into the head.
  const bow = Array.from({ length: 15 }, (_, i): V3 => {
    const a = ((i / 14) * 2 - 1) * 0.86;
    const up = 1.14 - a * a * 0.42;
    return [
      Math.sin(a) * Math.cos(up) * 0.105 + Math.sin(a) * 0.03,
      Math.sin(up) * 0.093,
      Math.cos(a) * Math.cos(up) * 0.093,
    ];
  });
  limb(lash.round(c.black), bow, (t) => 0.003 + 0.0045 * Math.sin(t * Math.PI), 6);
  limb(lash.round(c.black), edge, (t) => 0.0025 + 0.004 * Math.sin(t * Math.PI), 6);
  return all(
    furry(half, {
      hairs: 260,
      long: 0.012,
      wide: 0.006,
      comb: [0, 1, 0],
      flat: 0.9,
      tone: () => c.brown,
    }),
    lash,
  );
}
function brow(c: Palette, side: number): Shape {
  const m = new Model();
  limb(
    m.round(c.dark),
    [
      [side * -0.05, -0.006, 0.004],
      [side * -0.015, 0.012, 0.01],
      [side * 0.025, 0.01, 0.004],
      [side * 0.058, -0.012, -0.03],
    ],
    [0.006, 0.0125, 0.011, 0.003],
    8,
  );
  return all(m);
}

/** Both mouths have the place under the nose as their joint. */
function smile(c: Palette): Shape {
  const m = new Model();
  const line = m.round(c.nose);
  limb(
    line,
    [
      [0, 0.034, 0.012],
      [0, 0.006, 0.012],
    ],
    [0.004, 0.005],
    6,
  );
  for (const side of [-1, 1])
    limb(
      line,
      [
        [0, 0.007, 0.012],
        [side * 0.022, -0.012, 0.011],
        [side * 0.052, -0.012, 0.002],
        [side * 0.083, 0.012, -0.024],
      ],
      [0.005, 0.0058, 0.0052, 0.002],
      6,
    );
  return all(m);
}
/** A laughing mouth: from flat above to round below, both ends lifted. */
const grin = ([x, y, z]: V3): V3 => {
  const up = x * x * 6;
  return [x, (y > 0 ? y * 0.16 : y) + up, z - x * x * 4.5];
};
/** Open and laughing: its corners turn up. Narrower and longer it is a cry, see `index.ts`. */
function gape(c: Palette): Shape {
  const m = new Model();
  ball(m.round(c.nose), [0, 0.002, -0.004], [0.078, 0.068, 0.026], 28, 0.9, grin);
  ball(m.round(c.tongue), [0, -0.034, 0.01], [0.036, 0.018, 0.0145], 16);
  for (const side of [-1, 1])
    m.flat(c.tooth).box([side * 0.0125, -0.006, 0.0215], [0.0115, 0.0125, 0.005], 0.003);
  return all(m);
}

/** The raincoat from its hem to its collar, `grow` larger. */
const slicker = (grow: number): Ring[] =>
  smooth<Ring>(
    [
      [-0.1, 0.225 + grow, 0.205 + grow, -0.004],
      [-0.03, 0.2 + grow, 0.18 + grow, 0.0],
      [0.07, 0.188 + grow, 0.168 + grow, 0.006],
      [0.18, 0.178 + grow, 0.15 + grow, 0.004],
      [0.26, 0.145 + grow, 0.12 + grow, 0.0],
      [0.315, 0.098 + grow, 0.092 + grow, 0.0],
    ],
    4,
  );
/** Half the angle that is open in front. */
const SLIT = 0.17;
/** Its folds, deeper at the hem. */
const folds = (p: V3, a: number, row: number): V3 => {
  const hem = Math.max(0, 1 - row / 9);
  const wave = 1 + 0.045 * hem * Math.sin(a * 7) + 0.012 * Math.sin(a * 11 + row * 0.6);
  return [p[0] * wave, p[1] - 0.012 * hem * Math.cos(a * 3), p[2] * wave];
};

/** Joint: the hips' middle. A slicker with its hood down, over a light belly. */
function chest(c: Palette, furry: Furry): Shape {
  const inside = skin((m) =>
    shell(
      m,
      smooth<Ring>(
        [
          [-0.02, 0.05, 0.05, 0.0],
          [0.0, 0.14, 0.12, 0.0],
          [0.1, 0.165, 0.145, 0.01],
          [0.2, 0.145, 0.125, 0.008],
          [0.3, 0.095, 0.09, 0.0],
          [0.36, 0.085, 0.085, 0.0],
        ],
        3,
      ),
      24,
    ),
  );
  const m = new Model();
  shell(m.round(c.coat), slicker(0.012), 44, SLIT, TAU - SLIT, false, folds);
  shell(m.round(c.lining), slicker(0.0), 44, SLIT, TAU - SLIT, true, folds);
  // The rim that lends it thickness: along the front, around the hem.
  const outer = slicker(0.006);
  for (const a of [SLIT, TAU - SLIT])
    limb(
      m.round(c.coat),
      outer.map(([y, rx, rz, z], row) =>
        folds([Math.sin(a) * rx, y, z + Math.cos(a) * rz], a, row),
      ),
      () => 0.0115,
      8,
    );
  const [hy, hx, hz, h0] = outer[0]!;
  const hem = Array.from({ length: 45 }, (_, k): V3 => {
    const a = SLIT + ((TAU - 2 * SLIT) * k) / 44;
    return folds([Math.sin(a) * hx, hy, h0 + Math.cos(a) * hz], a, 0);
  });
  limb(m.round(c.coat), hem, () => 0.0115, 8);
  limb(
    m.round(c.seam),
    hem.map(([x, y, z]): V3 => [x * 1.035, y + 0.032, z * 1.035]),
    () => 0.0035,
    5,
  );
  // Buttons and loops, pockets with flaps.
  for (const y of [0.02, 0.1, 0.18])
    ball(
      m.round(c.brass),
      [-0.052, y, 0.183 - Math.max(0, y - 0.05) * 0.16],
      [0.017, 0.017, 0.009],
      12,
    );
  for (const side of [-1, 1]) {
    const a = side * 0.78;
    const at: V3 = [Math.sin(a) * 0.213, -0.018, Math.cos(a) * 0.196];
    m.flat(c.coat).box(at, [0.052, 0.04, 0.01], 0.006, a);
    m.flat(c.seam).box([at[0], at[1] + 0.034, at[2]], [0.056, 0.011, 0.0135], 0.005, a);
  }
  // The hood lies on the shoulders, behind the neck.
  ball(m.round(c.coat), [0, 0.3, -0.088], [0.128, 0.052, 0.082], 24, 0.9, ([x, y, z]) => [
    x,
    y - 0.25 * Math.max(0, -z),
    z,
  ]);
  ball(m.round(c.lining), [0, 0.328, -0.07], [0.098, 0.036, 0.058], 20);
  // Straps over the shoulders, to the pack.
  for (const side of [-1, 1]) {
    const x = side * 0.108;
    limb(
      m.round(c.leather),
      [
        [x, 0.24, -0.16],
        [x, 0.312, -0.06],
        [x, 0.3, 0.05],
        [side * 0.118, 0.2, 0.146],
        [side * 0.135, 0.09, 0.148],
        [side * 0.196, 0.03, 0.06],
        [side * 0.18, 0.03, -0.11],
      ],
      () => 0.0155,
      8,
    );
    m.flat(c.brass).box([side * 0.121, 0.17, 0.16], [0.021, 0.016, 0.006], 0.004, side * 0.5);
  }
  return all(
    furry(inside, {
      hairs: 1300,
      long: 0.034,
      wide: 0.008,
      tone: (_, n) => (n[2] > 0.35 ? c.cream : null),
    }),
    m,
  );
}
/** Joint: as the chest's, but it does not lean. */
function hips(c: Palette): Shape {
  const m = new Model();
  ball(m.round(c.dark), [0, 0.01, -0.005], [0.165, 0.115, 0.15], 24);
  return all(m);
}

/** Joint: the shoulder; it hangs down. */
function upper(c: Palette, side: number): Shape {
  const m = new Model();
  ball(m.round(c.coat), [0, 0, 0], [0.066, 0.064, 0.066], 18);
  limb(
    m.round(c.coat),
    [
      [0, 0.01, 0],
      [side * 0.006, -0.07, 0],
      [0, -UPPER, 0],
    ],
    [0.064, 0.06, 0.056],
    16,
  );
  return all(m);
}
/** Joint: the elbow. The sleeve ends in a turned up cuff. */
function fore(c: Palette, furry: Furry): Shape {
  const m = new Model();
  ball(m.round(c.coat), [0, 0, 0], [0.057, 0.057, 0.057], 16);
  limb(
    m.round(c.coat),
    [
      [0, 0, 0],
      [0, -0.035, 0],
      [0, -0.075, 0],
    ],
    [0.056, 0.057, 0.063],
    16,
  );
  turned(
    m.round(c.lining),
    [0, -0.1, 0],
    [
      [0.03, 0.05],
      [-0.004, 0.056],
      [-0.006, 0.066],
      [0.004, 0.071],
      [0.032, 0.07],
      [0.036, 0.062],
    ],
    20,
  );
  const wrist = skin((w) =>
    shell(
      w,
      [
        [-FORE - 0.02, 0.034, 0.034, 0],
        [-FORE, 0.038, 0.038, 0],
        [-0.07, 0.04, 0.04, 0],
      ],
      16,
    ),
  );
  return all(
    m,
    furry(wrist, { hairs: 420, long: 0.026, wide: 0.007, flat: 0.85, tone: () => c.brown }),
  );
}
/** Joint: the wrist. A paw with four short fingers and a thumb that points ahead. */
function hand(c: Palette, furry: Furry, side: number): Shape {
  const palm = skin((m) => ball(m, [0, -0.034, 0.004], [0.034, 0.046, 0.045], 18));
  const m = new Model();
  const skinned = m.round(c.dark);
  for (let i = 0; i < 4; i++) {
    const z = -0.03 + i * 0.022;
    limb(
      skinned,
      [
        [0, -0.058, z],
        [side * -0.006, -0.087, z * 1.25],
        [side * -0.018, -0.104, z * 1.3],
      ],
      [0.0145, 0.0145, 0.012],
      8,
    );
    ball(skinned, [side * -0.018, -0.104, z * 1.3], [0.0125, 0.0125, 0.0125], 8);
  }
  limb(
    skinned,
    [
      [0, -0.03, 0.036],
      [side * -0.014, -0.052, 0.062],
    ],
    [0.016, 0.0125],
    8,
  );
  ball(skinned, [side * -0.014, -0.052, 0.062], [0.0135, 0.0135, 0.0135], 8);
  return all(
    furry(palm, { hairs: 420, long: 0.022, wide: 0.007, flat: 0.85, tone: () => c.brown }),
    m,
  );
}

/** Joint: the hip. */
function thigh(c: Palette): Shape {
  const m = new Model();
  const cloth = m.round(c.dark);
  ball(cloth, [0, 0, 0], [0.078, 0.078, 0.082], 18);
  limb(
    cloth,
    [
      [0, 0, 0],
      [0, -0.08, 0],
      [0, -THIGH, 0],
    ],
    [0.076, 0.069, 0.058],
    16,
  );
  return all(m);
}
/** Joint: the knee. The leg of a rubber boot, wider at its top. */
function shin(c: Palette): Shape {
  const m = new Model();
  ball(m.round(c.dark), [0, -0.012, 0], [0.069, 0.05, 0.069], 16);
  turned(
    m.round(c.boot),
    [0, 0, 0],
    [
      [-SHIN - 0.02, 0.05],
      [-SHIN, 0.056],
      [-0.11, 0.06],
      [-0.05, 0.072],
      [-0.034, 0.077],
      [-0.03, 0.07],
      [-0.05, 0.055],
    ],
    24,
  );
  turned(
    m.round(c.scarf),
    [0, 0, 0],
    [
      [-0.056, 0.073],
      [-0.055, 0.0775],
      [-0.034, 0.081],
      [-0.028, 0.0745],
      [-0.034, 0.068],
    ],
    24,
  );
  return all(m);
}
/** Joint: the ankle. The sole lies 0.055 below it. */
function foot(c: Palette, side: number): Shape {
  const m = new Model();
  ball(m.round(c.boot), [0, -0.004, 0.0], [0.06, 0.052, 0.068], 18);
  ball(m.round(c.boot), [side * 0.006, -0.012, 0.085], [0.068, 0.047, 0.094], 22, 0.88);
  const outline = Array.from({ length: 28 }, (_, i): [number, number] => {
    const a = (i / 28) * TAU;
    const z = Math.cos(a) * 0.132;
    const x = Math.sin(a) * (0.062 + 0.012 * Math.sin((z / 0.132) * 1.4));
    return [x + side * 0.004 * (z > 0 ? 1 : 0), z];
  });
  m.flat(c.sole).prism(outline, [0, -0.0435, 0.054], [1, 0, 0], [0, 0, 1], 0.0115);
  return all(m);
}

/** Joint: where the last piece ends; it points back, -z. Thick at its root, flat below. */
const THICK = [0.082, 0.07, 0.059, 0.048, 0.037, 0.025, 0.006] as const;
function tail(c: Palette, furry: Furry, i: number): Shape {
  const long = TAIL[i]!;
  const [a, b] = [THICK[i]!, THICK[i + 1]!];
  const piece = skin((m) => {
    const rows = smooth<[number, number]>(
      [
        [a * 0.55, a * 0.72],
        [0, a],
        [-long * 0.5, (a + b) / 2],
        [-long, b],
        [-long - b * 0.75, b * 0.6],
        [-long - b, 0.0012],
      ],
      3,
    ).map(([z, r]) =>
      Array.from({ length: 16 }, (_, k): V3 => {
        const t = (k / 16) * TAU;
        return [Math.cos(t) * r * 1.08, Math.sin(t) * r * 0.88, z];
      }),
    );
    m.grid(rows.toReversed(), true);
  });
  return furry(piece, {
    hairs: 760 - i * 70,
    long: 0.036,
    wide: 0.008,
    comb: [0, 0, -1],
    flat: 0.85,
    tone: (_, n) => (n[1] < -0.45 ? c.light : i > 3 ? c.dark : c.brown),
  });
}

/** Joint: the neck. Wound twice, with its knot behind her left ear. */
function knot(c: Palette): Shape {
  const m = new Model();
  for (const [y, r, tilt, thick] of [
    [0.0, 0.118, 0.12, 0.04],
    [0.036, 0.107, -0.1, 0.036],
  ] as const) {
    const ring = Array.from({ length: 33 }, (_, k): V3 => {
      const a = (k / 32) * TAU + 2.7;
      return [
        Math.sin(a) * r * 1.06,
        y + tilt * Math.cos(a) * -0.16 + 0.006 * Math.sin(a * 5),
        Math.cos(a) * r,
      ];
    });
    limb(m.round(c.scarf), ring, (t) => thick + 0.0035 * Math.sin(t * 40), 12);
  }
  ball(m.round(c.scarf), [0.075, 0.012, -0.115], [0.043, 0.038, 0.034], 14);
  return all(m);
}
/** Joint: where the last piece ends; it hangs back, -z. */
function ribbon(c: Palette, i: number): Shape {
  const m = new Model();
  const wide = (t: number): number => 0.04 + 0.012 * (i + t);
  const rows = (from: number, to: number, lift: number): V3[][] =>
    Array.from({ length: 5 }, (_, j) => {
      const t = from + ((to - from) * j) / 4;
      return Array.from({ length: 6 }, (__, k): V3 => {
        const u = (k / 5) * 2 - 1;
        return [u * wide(t), lift + 0.007 * Math.cos(u * 5) - 0.004, -t * RIBBON];
      });
    });
  const strip = (material: MaterialId, from: number, to: number): void => {
    m.round(material).grid(rows(from, to, 0.006));
    m.round(material).grid(rows(from, to, -0.006).map((r) => r.toReversed()));
  };
  if (i < 2) strip(c.scarf, -0.08, 1.04);
  else {
    strip(c.scarf, -0.08, 0.3);
    strip(c.stripe, 0.3, 0.52);
    strip(c.scarf, 0.52, 0.72);
    strip(c.stripe, 0.72, 0.94);
    for (let k = 0; k < 9; k++) {
      const x = ((k / 8) * 2 - 1) * wide(1) * 0.92;
      limb(
        m.round(c.scarf),
        [
          [x, 0, -RIBBON * 0.92],
          [x * 1.08, -0.004, -RIBBON * 1.22],
        ],
        [0.0065, 0.004],
        5,
      );
    }
  }
  return all(m);
}

/** Joint: the bottom of the kettle, which stands upright behind her back; the spout goes away from her. */
function pack(c: Palette): Shape {
  const m = new Model();
  const k = 0.46;
  const s = (p: [number, number][]): [number, number][] => p.map(([y, r]) => [y * k * 1.06, r * k]);
  turned(
    m.round(c.enamel),
    [0, 0, 0],
    s([
      [0, 0],
      [0, 0.34],
      [0.03, 0.4],
      [0.12, 0.445],
      [0.24, 0.45],
      [0.36, 0.42],
      [0.47, 0.35],
      [0.54, 0.28],
      [0.56, 0.255],
      [0.56, 0],
    ]),
    36,
  );
  for (const band of [
    [
      [-0.012, 0.3],
      [-0.012, 0.385],
      [0.02, 0.408],
      [0.05, 0.42],
      [0.052, 0.38],
    ],
    [
      [0.545, 0.25],
      [0.55, 0.285],
      [0.572, 0.29],
      [0.585, 0.27],
      [0.58, 0.24],
    ],
  ] as [number, number][][])
    turned(m.round(c.blue), [0, 0, 0], s(band), 36);
  const way: [number, number, number][] = [
    [0.36, 0.16, 0.15],
    [0.46, 0.19, 0.125],
    [0.56, 0.27, 0.098],
    [0.63, 0.38, 0.08],
    [0.69, 0.48, 0.072],
    [0.75, 0.54, 0.076],
  ];
  const spout = way.map(([z, y, r], i) => {
    const [a, b] = [way[Math.max(0, i - 1)]!, way[Math.min(way.length - 1, i + 1)]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [dz, dy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    return Array.from({ length: 16 }, (_, q): V3 => {
      const t = (q / 16) * TAU;
      const [u, v] = [Math.cos(t) * r, Math.sin(t) * r];
      return [-u * k, (y + v * dz) * k, -(z - v * dy) * k];
    });
  });
  m.round(c.enamel).grid(spout, true);
  m.round(c.enamel).grid(spout.toReversed(), true);
  const lip = spout.at(-1)!;
  m.round(c.blue).pipe([...lip, lip[0]!, lip[1]!], 0.009, 7);
  for (const side of [-1, 1])
    ball(m.round(c.copper), [side * 0.33 * k, 0.5 * k, 0], [0.02, 0.027, 0.027], 12);
  // The harness: a belt around the belly and one below.
  turned(
    m.round(c.leather),
    [0, 0, 0],
    [
      [0.09, 0.205],
      [0.09, 0.213],
      [0.122, 0.213],
      [0.122, 0.205],
    ],
    36,
  );
  m.flat(c.brass).box([0.15, 0.106, -0.152], [0.022, 0.022, 0.008], 0.005, -0.78 + Math.PI);
  for (const side of [-1, 1])
    limb(
      m.round(c.leather),
      [
        [side * 0.09, 0.11, 0.19],
        [side * 0.095, -0.004, 0.14],
        [side * 0.095, -0.012, 0],
        [side * 0.095, -0.004, -0.13],
        [side * 0.09, 0.1, -0.186],
      ],
      () => 0.011,
      7,
    );
  return all(m);
}
export const SPOUT: V3 = [0, 0.27, -0.36];
function cover(c: Palette): Shape {
  const m = new Model();
  const k = 0.46;
  turned(
    m.round(c.blue),
    [0, 0, 0],
    [
      [0, 0.26 * k],
      [0.02 * k, 0.272 * k],
      [0.045 * k, 0.25 * k],
      [0.09 * k, 0.17 * k],
      [0.115 * k, 0.08 * k],
      [0.12 * k, 0],
    ],
    28,
  );
  ball(m.round(c.wood), [0, 0.19 * k, 0], [0.031, 0.027, 0.031], 14);
  return all(m);
}
/** Its foot is its hinge. */
function handle(c: Palette): Shape {
  const m = new Model();
  const bow = Array.from({ length: 19 }, (_, i): V3 => {
    const t = (i / 18) * Math.PI;
    return [Math.cos(t) * 0.16, Math.sin(t) ** 0.8 * 0.18, 0];
  });
  m.round(c.copper).pipe(bow, 0.0085, 8);
  m.round(c.wood).pipe(bow.slice(6, 13), 0.017, 10);
  return all(m);
}
