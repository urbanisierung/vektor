/** All that moves on the clock: the keepers' figures and what comes out of the night. Built looking along +z, standing on 0. */
import type { V3 } from "@vektor/shell";
import type { KeeperName, Kind, Weapon } from "../core/tuning";
import { type Kit, Model } from "./kit";

type P2 = readonly [number, number];
const TAU = Math.PI * 2;

/** What each weapon shines in: the colour of its self's lamp, of its shots, and of its card. */
export const COLOURS: Readonly<Record<Weapon, number>> = {
  needle: 0xffe29a,
  pendulum: 0xff9c4a,
  bell: 0x9fd8ff,
  spark: 0xb79bff,
  mortar: 0xff6a4d,
  winter: 0x7ff0ff,
  trap: 0xc8e06a,
  thread: 0xff7fb8,
  lantern: 0xfff1c9,
  music: 0x7ce8a8,
};
const COATS: Readonly<Record<KeeperName, readonly [coat: number, trim: number]>> = {
  ines: [0xb3372f, 0xe8b04a],
  bram: [0x2f6b4f, 0xd9a35a],
  odile: [0x6a3d8f, 0xf0c9d8],
  tock: [0xb98a45, 0x5fb7c9],
};
interface Stuff {
  coat: number;
  trim: number;
  skin: number;
  dark: number;
}
/** A figure as from a glockenspiel: one piece from hem to hat. `make` says what a colour is made of. */
function figure(
  make: (colour: number, kind: "felt" | "brass" | "plain") => never,
  s: Stuff,
): Model {
  const m = new Model();
  const coat = m.round(make(s.coat, "felt"));
  coat.lathe(
    [
      [0.02, 0],
      [0.02, 0.33],
      [0.07, 0.36],
      [0.3, 0.27],
      [0.55, 0.19],
      [0.66, 0.13],
      [0.68, 0],
    ],
    18,
    [0, 0, 0],
    "y",
  );
  // Arms: one down, one up with the lamp.
  coat.pipe(
    [
      [-0.17, 0.58, 0],
      [-0.29, 0.43, 0.05],
      [-0.27, 0.32, 0.17],
    ],
    0.058,
    8,
  );
  coat.pipe(
    [
      [0.17, 0.58, 0],
      [0.31, 0.5, 0.08],
      [0.35, 0.6, 0.2],
    ],
    0.058,
    8,
  );
  const trim = m.round(make(s.trim, "brass"));
  trim.lathe(
    [
      [0.0, 0.3],
      [0.0, 0.37],
      [0.06, 0.385],
      [0.1, 0.35],
    ],
    18,
    [0, 0, 0],
    "y",
  );
  trim.lathe(
    [
      [0.4, 0.232],
      [0.4, 0.252],
      [0.45, 0.24],
      [0.45, 0.21],
    ],
    18,
    [0, 0, 0],
    "y",
  );
  for (const y of [0.2, 0.31, 0.52])
    trim.box([0, y, 0.33 - y * 0.22], [0.022, 0.022, 0.022], 0.008);
  const skin = m.round(make(s.skin, "plain"));
  skin.lathe([[0.64, 0], [0.66, 0.08], [0.73, 0.145], [0.81, 0.155], [0.89, 0.12], [0.94, 0]], 16, [0, 0, 0], "y"); // prettier-ignore
  skin.box([0, 0.785, 0.16], [0.018, 0.02, 0.022], 0.01);
  for (const at of [
    [-0.27, 0.31, 0.19],
    [0.355, 0.62, 0.22],
  ] as V3[])
    skin.box(at, [0.042, 0.042, 0.042], 0.025);
  const dark = m.round(make(s.dark, "felt"));
  // Hat with a brim, and eyes that one sees from above.
  dark.lathe([[0.875, 0], [0.875, 0.235], [0.895, 0.235], [0.905, 0.145], [1.03, 0.125], [1.05, 0.1], [1.05, 0]], 18, [0, 0, 0], "y"); // prettier-ignore
  for (const x of [-0.055, 0.055]) dark.box([x, 0.815, 0.142], [0.016, 0.024, 0.012], 0.006);
  trim.lathe(
    [
      [0.905, 0.14],
      [0.905, 0.152],
      [0.94, 0.147],
      [0.94, 0.13],
    ],
    18,
    [0, 0, 0],
    "y",
  );
  // The staff that the lamp hangs from.
  dark.pipe(
    [
      [0.36, 0.02, 0.24],
      [0.36, 0.98, 0.24],
      [0.36, 1.06, 0.3],
      [0.36, 1.02, 0.38],
    ],
    0.016,
    6,
  );
  return m;
}
export function living(kit: Kit, keeper: KeeperName): Model {
  const [coat, trim] = COATS[keeper];
  const skin = keeper === "tock" ? 0xd9b36b : 0xe7b48f;
  return figure(
    ((colour: number, kind: "felt" | "brass" | "plain") =>
      kind === "plain"
        ? kit.material({ baseColor: rgbOf(colour), roughness: 0.6 })
        : kit.of(kind, colour, kind === "brass" ? { metallic: 1 } : {})) as never,
    { coat, trim, skin, dark: 0x1c1a22 },
  );
}
/** An earlier self: made of moonlight. */
export function shade(kit: Kit): Model {
  const times: Record<number, number> = { 1: 0.32, 2: 1.15, 3: 0.62, 4: 0.12 };
  return figure(
    ((k: number) =>
      kit.material({
        baseColor: [0.05, 0.12, 0.25],
        roughness: 0.4,
        emissive: [0.16 * times[k]!, 0.5 * times[k]!, 1.0 * times[k]!],
      })) as never,
    { coat: 1, trim: 2, skin: 3, dark: 4 },
  );
}
const rgbOf = (hex: number): [number, number, number] => [
  ((hex >> 16) / 255) ** 2.2,
  (((hex >> 8) & 255) / 255) ** 2.2,
  ((hex & 255) / 255) ** 2.2,
];
/** The key in the back. */
export function key(kit: Kit): Model {
  const m = new Model();
  const b = m.round(kit.of("brass", 0xe0ab45, { metallic: 1 }));
  b.pipe(
    [
      [0, 0, 0],
      [0, 0, -0.16],
    ],
    0.022,
    8,
  );
  for (const s of [-1, 1])
    b.pipe(
      Array.from({ length: 9 }, (_, i): V3 => {
        const a = (i / 8) * Math.PI * 1.7 + 0.45;
        return [s * (0.09 - Math.cos(a) * 0.075), Math.sin(a) * 0.075, -0.17];
      }),
      0.017,
      6,
    );
  return m;
}
export function lamp(kit: Kit, colour: number): Model {
  const m = new Model();
  m.round(kit.glow(colour, 9)).lathe([[-0.07, 0], [-0.05, 0.05], [0, 0.07], [0.05, 0.05], [0.07, 0]], 10, [0, 0, 0], "y"); // prettier-ignore
  return m;
}

/** Wings to both sides, a little raised: scaled in height they beat. */
function wings(
  m: Model,
  material: ReturnType<Kit["of"]>,
  sheets: readonly (readonly P2[])[],
  lift = 0.42,
): void {
  // prettier-ignore
  const w = m.flat(material);
  for (const side of [-1, 1])
    sheets.forEach((outline, i) => {
      const u: V3 = [side * Math.cos(lift), Math.sin(lift), 0];
      w.prism(side > 0 ? outline : outline.toReversed(), [0, 0.02 * i, 0], u, [0, 0, 1], 0.006);
    });
}
const eyes = (
  m: Model,
  kit: Kit,
  x: number,
  y: number,
  z: number,
  r: number,
  colour = 0xff5a2a,
  times = 7,
): void => {
  // prettier-ignore
  for (const s of [-1, 1]) m.round(kit.glow(colour, times)).box([s * x, y, z], [r, r, r], r * 0.6);
};
/** Legs to both sides, bent at the knee. */
function legs(
  m: Model,
  material: ReturnType<Kit["of"]>,
  wide: number,
  high: number,
  at: readonly number[],
  thick: number,
): void {
  // prettier-ignore
  for (const s of [-1, 1])
    for (const z of at)
      m.round(material).pipe(
        [[s * wide * 0.4, high * 0.6, z * 0.6], [s * wide * 0.85, high, z], [s * wide * 1.2, 0, z * 1.35]],
        thick,
        5,
      );
}
/** An egg along z: length, width and height as halves. */
function egg(
  m: Model,
  material: ReturnType<Kit["of"]>,
  at: V3,
  [w, h, l]: V3,
  from = -1,
  to = 1,
): void {
  // prettier-ignore
  const rows: V3[][] = [];
  const [n, k] = [12, 14];
  for (let i = 0; i <= n; i++) {
    const t = from + ((to - from) * i) / n;
    const r = Math.sqrt(Math.max(0, 1 - t * t));
    rows.push(
      Array.from({ length: k }, (_, j): V3 => {
        const a = (j / k) * TAU;
        return [at[0] + Math.cos(a) * r * w, at[1] + Math.sin(a) * r * h, at[2] + t * l];
      }),
    );
  }
  // From row to row along +z, around counter-clockwise: turned outwards.
  m.round(material).grid(rows, true);
}

export interface Beast {
  body: Model;
  /** Beats. */
  wings?: Model;
  /** How high it flies. */
  high: number;
  most: number;
}
export function beast(kit: Kit, kind: Kind): Beast {
  const body = new Model();
  const flap = new Model();
  switch (kind) {
    case "moth":
    case "mother": {
      const big = kind === "mother";
      const s = big ? 1.75 : 1;
      const fur = kit.of("felt", big ? 0x6b3142 : 0x8f8571);
      egg(body, fur, [0, 0, -0.05 * s], [0.06 * s * (big ? 1.5 : 1), 0.06 * s * (big ? 1.4 : 1), 0.19 * s]); // prettier-ignore
      egg(body, fur, [0, 0.02 * s, 0.12 * s], [0.07 * s, 0.065 * s, 0.07 * s]);
      eyes(body, kit, 0.04 * s, 0.04 * s, 0.18 * s, 0.018 * s);
      const pale = kit.of("shell", big ? 0xd98a9a : 0xcfc2a0, {
        emissive: big ? [0.16, 0.03, 0.05] : [0.1, 0.085, 0.05],
      });
      wings(flap, pale, [
        [[0.03, 0.1], [0.2, 0.24], [0.4, 0.22], [0.36, 0.04], [0.2, -0.06], [0.03, -0.04]].map(([x, y]) => [x! * s, y! * s]) as P2[], // prettier-ignore
        [[0.03, -0.02], [0.25, -0.05], [0.29, -0.18], [0.16, -0.3], [0.05, -0.17]].map(([x, y]) => [x! * s, y! * s]) as P2[], // prettier-ignore
      ]);
      return { body, wings: flap, high: big ? 0.75 : 0.6, most: big ? 24 : 170 };
    }
    case "wasp": {
      const yellow = kit.of("shell", 0xf2a71b, { emissive: [0.12, 0.06, 0] });
      const black = kit.of("shell", 0x1a1410);
      for (let i = 0; i < 5; i++)
        egg(body, i % 2 ? black : yellow, [0, 0, -0.09], [0.075, 0.075, 0.2], -1 + i * 0.4, -0.6 + i * 0.4); // prettier-ignore
      egg(body, black, [0, 0.01, 0.15], [0.06, 0.06, 0.07]);
      egg(body, yellow, [0, 0.01, 0.25], [0.05, 0.05, 0.045]);
      body.round(black).pipe(
        [
          [0, 0, -0.27],
          [0, -0.03, -0.37],
        ],
        0.012,
        5,
      );
      eyes(body, kit, 0.035, 0.03, 0.27, 0.017, 0xff2a1a);
      const glassy = kit.of("shell", 0xaec4d8, { roughness: 0.5, emissive: [0.03, 0.04, 0.06] });
      wings(
        flap,
        glassy,
        [
          [
            [0.03, 0.16],
            [0.2, 0.2],
            [0.34, 0.08],
            [0.3, -0.02],
            [0.04, 0.1],
          ],
        ],
        0.5,
      );
      return { body, wings: flap, high: 0.62, most: 48 };
    }
    case "beetle":
    case "stag": {
      const stag = kind === "stag";
      const shell = kit.of("shell", stag ? 0xa03a28 : 0x2f9a80, {
        clearcoat: 0.8,
        metallic: 0.35,
        emissive: stag ? [0.09, 0.015, 0.01] : [0.01, 0.07, 0.05],
      });
      const dark = kit.of("shell", 0x17130f);
      egg(body, shell, [0, 0.2, -0.1], [0.25, 0.2, 0.34]);
      body.flat(dark).box([0, 0.395, -0.12], [0.008, 0.012, 0.28]);
      egg(body, dark, [0, 0.17, 0.24], [0.19, 0.13, 0.14]);
      egg(body, dark, [0, 0.16, 0.39], [0.11, 0.09, 0.1]);
      legs(body, dark, 0.34, 0.24, [-0.28, 0, 0.24], 0.022);
      eyes(body, kit, 0.075, 0.21, 0.44, 0.022);
      for (const s of [-1, 1])
        body.round(dark).pipe(
          stag
            ? [
                [s * 0.06, 0.16, 0.46],
                [s * 0.22, 0.2, 0.6],
                [s * 0.2, 0.24, 0.8],
                [s * 0.06, 0.24, 0.92],
              ]
            : [
                [s * 0.05, 0.15, 0.46],
                [s * 0.1, 0.14, 0.55],
                [s * 0.03, 0.14, 0.6],
              ],
          stag ? 0.03 : 0.018,
          6,
        );
      return { body, high: 0, most: stag ? 20 : 56 };
    }
    case "louse": {
      const plate = kit.of("shell", 0xa4b0cc, { metallic: 0.4, emissive: [0.035, 0.045, 0.07] });
      const dark = kit.of("shell", 0x2a2d38);
      for (let i = 0; i < 6; i++) {
        const z = -0.3 + i * 0.115;
        const w = 0.27 - Math.abs(i - 2.6) * 0.03;
        egg(
          body,
          i === 5 ? dark : plate,
          [0, 0.03, z],
          [w, 0.25 - Math.abs(i - 2.6) * 0.022, 0.11],
        );
      }
      // The shield that it carries before itself.
      body.round(plate).prism([[-0.26, 0], [0.26, 0], [0.24, 0.24], [0.1, 0.38], [-0.1, 0.38], [-0.24, 0.24]], [0, 0.02, 0.38], [1, 0, 0], [0, 1, 0], 0.025); // prettier-ignore
      legs(body, dark, 0.3, 0.12, [-0.25, -0.08, 0.09, 0.24], 0.016);
      eyes(body, kit, 0.07, 0.3, 0.41, 0.018, 0xffc14a);
      return { body, high: 0, most: 40 };
    }
    case "spider": {
      const fur = kit.of("felt", 0x7a559c, { emissive: [0.045, 0.02, 0.075] });
      egg(body, fur, [0, 0.27, -0.16], [0.19, 0.17, 0.21]);
      egg(body, fur, [0, 0.23, 0.1], [0.11, 0.09, 0.12]);
      legs(body, fur, 0.44, 0.44, [-0.32, -0.12, 0.1, 0.3], 0.017);
      eyes(body, kit, 0.035, 0.28, 0.2, 0.017, 0x9dff5a);
      eyes(body, kit, 0.075, 0.27, 0.17, 0.012, 0x9dff5a);
      body.round(kit.glow(0x9dff5a, 1.6)).box([0, 0.44, -0.18], [0.03, 0.01, 0.07], 0.008);
      return { body, high: 0, most: 32 };
    }
    case "queen": {
      const fur = kit.of("felt", 0xe6dccb);
      egg(body, fur, [0, 0, -0.35], [0.24, 0.23, 0.62]);
      egg(body, fur, [0, 0.06, 0.26], [0.27, 0.25, 0.27]);
      egg(body, kit.of("felt", 0x9c2f3c), [0, 0.08, 0.52], [0.16, 0.15, 0.14]);
      const gold = kit.of("brass", 0xe0ab45, { metallic: 1 });
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        body.round(gold).pipe([[Math.cos(a) * 0.1, 0.22, 0.5 + Math.sin(a) * 0.1], [Math.cos(a) * 0.15, 0.36, 0.5 + Math.sin(a) * 0.15]], 0.016, 5); // prettier-ignore
      }
      for (const s of [-1, 1]) body.round(fur).pipe([[s * 0.06, 0.14, 0.62], [s * 0.22, 0.22, 0.85], [s * 0.4, 0.2, 0.92]], 0.02, 5); // prettier-ignore
      eyes(body, kit, 0.09, 0.12, 0.63, 0.042, 0xff3a4a, 10);
      const wing = kit.of("shell", 0xe9d8b0, { emissive: [0.2, 0.13, 0.07] });
      const spot = kit.glow(0xff5a3a, 1.8);
      wings(flap, wing, [
        [
          [0.12, 0.32],
          [0.75, 0.92],
          [1.45, 0.86],
          [1.35, 0.25],
          [0.8, -0.1],
          [0.12, -0.1],
        ],
        [
          [0.12, -0.05],
          [0.95, -0.12],
          [1.1, -0.62],
          [0.62, -1.12],
          [0.2, -0.65],
        ],
      ]);
      for (const s of [-1, 1])
        flap.flat(spot).prism(
          Array.from({ length: 12 }, (_, i): P2 => [0.98 + Math.cos((i / 12) * TAU * s) * 0.15, 0.45 + Math.sin((i / 12) * TAU * s) * 0.15]), // prettier-ignore
          [0, 0, 0],
          [s * Math.cos(0.42), Math.sin(0.42), 0],
          [0, 0, 1],
          0.02,
        );
      return { body, wings: flap, high: 1.35, most: 2 };
    }
    case "midnight": {
      // A cloak without anybody in it, a clock for a face, and a hammer.
      const cloak = kit.of("felt", 0x3a3560, { emissive: [0.012, 0.01, 0.035] });
      const gold = kit.of("brass", 0xcf9a3a, { metallic: 1 });
      body.round(cloak).lathe([[0.05, 0], [0.05, 0.95], [0.3, 0.9], [1.1, 0.62], [1.9, 0.5], [2.2, 0.36], [2.3, 0]], 22, [0, 0, 0], "y"); // prettier-ignore
      egg(body, cloak, [0, 2.45, -0.08], [0.44, 0.5, 0.42]);
      const disc = (r: number, z: number): P2[] => Array.from({ length: 28 }, (_, i) => [Math.cos((i / 28) * TAU) * r, Math.sin((i / 28) * TAU) * r + z]); // prettier-ignore
      body.flat(gold).prism(disc(0.4, 0), [0, 2.45, 0.3], [1, 0, 0], [0, 1, 0], 0.05);
      body.flat(kit.glow(0xffe3a8, 3)).prism(disc(0.33, 0), [0, 2.45, 0.34], [1, 0, 0], [0, 1, 0], 0.03); // prettier-ignore
      const black = body.flat(kit.of("felt", 0x05050a));
      black.box([0, 2.57, 0.385], [0.02, 0.14, 0.008]);
      black.box([0, 2.535, 0.39], [0.03, 0.1, 0.008]);
      for (let i = 0; i < 12; i++)
        black.box([Math.sin((i / 12) * TAU) * 0.27, 2.45 + Math.cos((i / 12) * TAU) * 0.27, 0.38], [0.016, 0.016, 0.006]); // prettier-ignore
      body.round(cloak).pipe(
        [
          [0.4, 1.9, 0],
          [0.85, 1.6, 0.25],
          [0.95, 1.5, 0.7],
        ],
        0.15,
        10,
      );
      body.round(cloak).pipe(
        [
          [-0.4, 1.9, 0],
          [-0.8, 1.5, 0.3],
          [-0.6, 1.2, 0.7],
        ],
        0.15,
        10,
      );
      body.round(kit.of("wood", 0x5a3622)).pipe(
        [
          [0.95, 0.5, 0.75],
          [0.95, 2.9, 0.75],
        ],
        0.05,
        8,
      );
      body.round(gold).box([0.95, 2.95, 0.75], [0.22, 0.24, 0.42], 0.05);
      return { body, high: 0, most: 1 };
    }
  }
}
/** Ice around who is chilled. */
export function ice(kit: Kit): Model {
  const m = new Model();
  const f = m.flat(kit.material({ baseColor: [0.4, 0.7, 0.9], roughness: 0.1, emissive: [0.12, 0.42, 0.6] })); // prettier-ignore
  for (let i = 0; i < 5; i++) {
    const a = i * 2.51;
    const [x, z] = [Math.cos(a) * 0.4, Math.sin(a) * 0.4];
    const top: V3 = [x * 1.3, 0.3 + (i % 3) * 0.12, z * 1.3];
    const foot = Array.from({ length: 4 }, (_, k): V3 => [x + Math.cos(k * 1.57) * 0.07, 0, z + Math.sin(k * 1.57) * 0.07]); // prettier-ignore
    foot.forEach((p, k) => f.face([p, foot[(k + 1) % 4]!, top], [p[0] - x, 0.1, p[2] - z]));
  }
  return m;
}
const make = (build: (m: Model) => void): Model => {
  const m = new Model();
  build(m);
  return m;
};
export function shots(
  kit: Kit,
): Record<"needle" | "note" | "weight" | "trap" | "splinter" | "spit", Model> {
  // prettier-ignore
  const brass = kit.of("brass", 0xe0ab45, { metallic: 1 });
  return {
    needle: make((m) =>
      m.round(kit.glow(COLOURS.needle, 9)).pipe(
        [
          [0, 0, -0.2],
          [0, 0, 0.2],
        ],
        0.02,
        5,
      ),
    ),
    note: make((m) => {
      const g = kit.glow(COLOURS.music, 6);
      egg(m, g, [0, 0, 0], [0.07, 0.055, 0.09]);
      m.round(g).pipe(
        [
          [0.06, 0, 0],
          [0.06, 0.28, 0],
          [0.16, 0.22, 0],
        ],
        0.014,
        5,
      );
    }),
    weight: make((m) => {
      m.round(brass).lathe([[-0.2, 0], [-0.2, 0.11], [-0.16, 0.13], [0.14, 0.13], [0.18, 0.1], [0.24, 0.03], [0.24, 0]], 14, [0, 0, 0], "y"); // prettier-ignore
      m.round(kit.glow(COLOURS.mortar, 6)).lathe([[-0.02, 0.12], [-0.02, 0.136], [0.03, 0.136], [0.03, 0.12]], 14, [0, 0, 0], "y"); // prettier-ignore
    }),
    trap: make((m) => {
      m.round(brass).lathe([[0, 0.24], [0, 0.27], [0.05, 0.25], [0.05, 0.2], [0.02, 0.19]], 16, [0, 0.01, 0], "y"); // prettier-ignore
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        m.round(brass).pipe([[Math.cos(a) * 0.23, 0.04, Math.sin(a) * 0.23], [Math.cos(a) * 0.2, 0.17, Math.sin(a) * 0.2]], 0.014, 4); // prettier-ignore
      }
      m.round(kit.glow(COLOURS.trap, 4)).lathe([[0, 0], [0, 0.07], [0.05, 0.05], [0.07, 0]], 10, [0, 0.02, 0], "y"); // prettier-ignore
    }),
    splinter: make((m) => m.flat(kit.glow(0xffb46a, 7)).box([0, 0, 0], [0.018, 0.018, 0.1])),
    spit: make((m) => egg(m, kit.glow(0x9dff5a, 6), [0, 0, 0], [0.11, 0.11, 0.15])),
  };
}
