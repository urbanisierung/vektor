/** People from above: hats, coats, shoes that swing. They are a little larger than in life, so that one can tell them apart. */
import type { MaterialId } from "@vektor/engine";
import type { Kit } from "./kit";
import { Model } from "./kit";

export interface Body {
  /** The coat, blank, without legs and head. */
  coat: Model;
  blank: MaterialId;
  arm: Model;
  leg: Model;
  heads: Model[];
}
/** A basset: long, low, with ears that nearly sweep the street. +x is ahead. */
export function hound(kit: Kit): { trunk: Model; tail: Model } {
  const [brown, white, dark] = [kit.of("cloth", 0xa8672f), kit.of("cloth", 0xf1e6d2), kit.of("cloth", 0x5a3418)]; // prettier-ignore
  const trunk = new Model();
  trunk.round(brown).lathe([[-0.5, 0], [-0.44, 0.13], [-0.1, 0.17], [0.28, 0.16], [0.4, 0.08], [0.44, 0]], 12, [0, 0.36, 0], "x"); // prettier-ignore
  trunk.round(white).lathe(
    [
      [-0.12, 0.176],
      [0.02, 0.18],
      [0.12, 0.176],
    ],
    12,
    [0, 0.36, 0],
    "x",
  );
  trunk.round(brown).lathe([[-0.1, 0], [-0.04, 0.12], [0.1, 0.12], [0.18, 0.07], [0.32, 0.06], [0.35, 0]], 10, [0.48, 0.56, 0], "x"); // prettier-ignore
  trunk.round(dark).lathe(
    [
      [-0.02, 0],
      [0.01, 0.035],
      [0.04, 0],
    ],
    7,
    [0.83, 0.58, 0],
    "x",
  );
  for (const s of [-1, 1]) {
    trunk.flat(dark).box([0.5, 0.48, s * 0.14], [0.07, 0.15, 0.025], 0.02);
    for (const x of [-0.32, 0.26]) trunk.round(white).pipe([[x, 0.3, s * 0.1], [x + 0.02, 0.03, s * 0.11]], 0.045, 6); // prettier-ignore
  }
  // What tells one at once that it is not just any dog.
  trunk.round(kit.of("cloth", 0xc62a1e)).lathe([[-0.03, 0.125], [0.03, 0.125]], 10, [0.4, 0.5, 0], "x"); // prettier-ignore
  const tail = new Model();
  tail.round(brown).pipe(
    [
      [0, 0, 0],
      [-0.14, 0.16, 0],
      [-0.2, 0.34, 0],
    ],
    0.028,
    6,
  );
  return { trunk, tail };
}
export const cloth = (kit: Kit, colour: number): MaterialId => kit.of("cloth", colour);
/** +x is ahead. The coat reaches from the knee to the shoulders. */
export function body(kit: Kit): Body {
  const blank = kit.of("cloth", 0x808082);
  const skin = kit.plain(0xe2ad86, 0.7);
  const hair = kit.plain(0x4b3323, 0.8);
  const dark = kit.of("cloth", 0x2b2c33);
  const coat = new Model();
  coat.round(blank).lathe([[0.5, 0.2], [0.52, 0.32], [0.95, 0.24], [1.28, 0.27], [1.46, 0.2], [1.5, 0]], 12, [0, 0, 0], "y"); // prettier-ignore
  coat.flat(kit.plain(0xf0e6cf, 0.8)).box([0.2, 1.42, 0], [0.05, 0.08, 0.05], 0.01);
  coat.flat(dark).box([0, 0.96, 0], [0.255, 0.035, 0.255], 0.05);
  const arm = new Model();
  arm.round(blank).pipe(
    [
      [0, 0, 0],
      [0.04, -0.3, 0.02],
      [0.12, -0.55, 0],
    ],
    0.075,
    7,
  );
  arm.round(skin).lathe(
    [
      [-0.07, 0],
      [0, 0.07],
      [0.07, 0],
    ],
    7,
    [0.13, -0.6, 0],
    "y",
  );
  const leg = new Model();
  leg.round(dark).pipe(
    [
      [0, 0, 0],
      [0, -0.5, 0],
    ],
    0.085,
    7,
  );
  leg.flat(kit.plain(0x23201e, 0.5)).box([0.06, -0.54, 0], [0.16, 0.055, 0.08], 0.03);
  const head = (more: (m: Model) => void): Model => {
    const m = new Model();
    m.round(skin).lathe([[-0.05, 0.08], [0.02, 0.15], [0.14, 0.175], [0.27, 0.13], [0.32, 0]], 12, [0, 1.52, 0], "y"); // prettier-ignore
    more(m);
    return m;
  };
  const felt = kit.of("cloth", 0xb58a5a);
  const straw = kit.of("cloth", 0xffe39a);
  const cap = kit.of("cloth", 0x3b74b4);
  const white = kit.of("cloth", 0xfbf8ee);
  const scarf = kit.of("cloth", 0xe2475a);
  const heads = [
    // 0 bare, 1 trilby, 2 broad hat with a band, 3 cap, 4 constable, 5 beret, 6 a sailor, 7 a headscarf, 8 a bowler.
    head((m) => m.round(hair).lathe([[0.1, 0.19], [0.22, 0.18], [0.33, 0.1], [0.36, 0]], 12, [-0.03, 1.52, 0], "y")), // prettier-ignore
    head((m) => {
      m.round(felt).lathe([[0.2, 0], [0.2, 0.31], [0.235, 0.31], [0.25, 0.19], [0.42, 0.16], [0.44, 0]], 14, [0, 1.52, 0], "y"); // prettier-ignore
      m.round(dark).lathe(
        [
          [0.25, 0.196],
          [0.31, 0.19],
        ],
        14,
        [0, 1.52, 0],
        "y",
      );
    }),
    head((m) => {
      m.round(straw).lathe([[0.18, 0], [0.18, 0.42], [0.21, 0.42], [0.24, 0.19], [0.36, 0.16], [0.4, 0]], 16, [0, 1.52, 0], "y"); // prettier-ignore
      m.round(kit.of("cloth", 0xc23b4a)).lathe(
        [
          [0.235, 0.2],
          [0.3, 0.19],
        ],
        16,
        [0, 1.52, 0],
        "y",
      );
    }),
    head((m) => {
      m.round(cap).lathe([[0.18, 0.18], [0.26, 0.22], [0.34, 0.17], [0.37, 0]], 12, [0, 1.52, 0], "y"); // prettier-ignore
      m.flat(dark).box([0.19, 1.73, 0], [0.09, 0.014, 0.12], 0.01);
    }),
    head((m) => {
      m.round(dark).lathe([[0.16, 0.24], [0.2, 0.21], [0.38, 0.17], [0.5, 0.08], [0.53, 0]], 12, [0, 1.52, 0], "y"); // prettier-ignore
      m.round(kit.plain(0xe3e6e6, 0.2, { metallic: 1 })).lathe([[0, 0.05], [0.03, 0]], 8, [0.19, 1.82, 0], "x"); // prettier-ignore
    }),
    head((m) => m.round(kit.of("cloth", 0xd2453a)).lathe([[0.2, 0.17], [0.25, 0.27], [0.3, 0.26], [0.35, 0.12], [0.35, 0.03], [0.41, 0]], 14, [-0.03, 1.52, 0.04], "y")), // prettier-ignore
    head((m) => {
      m.round(white).lathe([[0.2, 0.19], [0.27, 0.25], [0.33, 0.24], [0.33, 0.14], [0.36, 0]], 14, [-0.02, 1.52, 0], "y"); // prettier-ignore
      m.round(cap).lathe([[0.17, 0.2], [0.21, 0.2]], 14, [-0.02, 1.52, 0], "y"); // prettier-ignore
    }),
    head((m) => {
      m.round(scarf).lathe([[-0.02, 0.17], [0.12, 0.215], [0.26, 0.18], [0.35, 0.07], [0.37, 0]], 12, [-0.045, 1.52, 0], "y"); // prettier-ignore
      m.flat(scarf).face(
        [
          [-0.2, 1.62, -0.13],
          [-0.2, 1.62, 0.13],
          [-0.36, 1.42, 0],
        ],
        [-1, 0.5, 0],
      );
    }),
    head((m) => m.round(dark).lathe([[0.2, 0], [0.2, 0.27], [0.235, 0.27], [0.25, 0.19], [0.34, 0.18], [0.43, 0.1], [0.45, 0]], 14, [0, 1.52, 0], "y")), // prettier-ignore
  ];
  return { coat, blank, arm, leg, heads };
}
