/** The shapes of all that grows, lies about or is put up. Hexagons with soft edges, painted; nothing is bought and nothing is a cube. */
import { CORNER } from "../core/grid";
import { bar, block, type Kit, Model, P, prism, R, type Shape } from "./kit";

const TAU = Math.PI * 2;
type V = readonly [number, number, number];
const at = (a: number, r: number, y: number): [number, number, number] => [Math.cos(a) * r, y, Math.sin(a) * r]; // prettier-ignore

/** A blade of grass or a leaf: three-sided, bent outwards. */
function blade(
  s: Shape,
  x: number,
  z: number,
  y: number,
  high: number,
  a: number,
  lean: number,
  wide: number,
  tile: number,
): void {
  // prettier-ignore
  const [c, n] = [Math.cos(a), Math.sin(a)];
  const mid: V = [x + c * lean * 0.35, y + high * 0.58, z + n * lean * 0.35];
  bar(s, [x, y, z], mid, wide, tile, { sides: 3, end: wide * 0.85 });
  bar(s, mid, [x + c * lean, y + high, z + n * lean], wide * 0.85, tile, { sides: 3, end: 0.002 });
}
/** A heap of leaves: a six-sided cushion. */
function cushion(
  s: Shape,
  x: number,
  y: number,
  z: number,
  r: number,
  high: number,
  tile: number,
  turn: number,
): void {
  // prettier-ignore
  prism(s, [{ y: 0, r: r * 0.5 }, { y: high * 0.22, r: r * 0.95 }, { y: high * 0.55, r }, { y: high * 0.86, r: r * 0.74 }, { y: high, r: r * 0.4 }], tile, { x, y, z, turn, soft: 0.42, scale: 0.6 }); // prettier-ignore
}

export function pine(kit: Kit, far: boolean): Model {
  const m = new Model(kit);
  prism(m.props, [{ y: -0.1, r: 0.24 }, { y: 0.5, r: 0.16 }, { y: 3.2, r: 0.07 }], P.bark, { sides: far ? 4 : 6 }); // prettier-ignore
  const floors = far ? 3 : 6;
  for (let i = 0; i < floors; i++) {
    const t = i / (floors - 1);
    const y = 1.05 + t * 3.5;
    const r = 1.35 * (1 - t) ** 0.8 + 0.24;
    const high = (far ? 1.7 : 1.02) * (1 - 0.28 * t);
    prism(m.leaf, [{ y: 0, r: r * 0.42 }, { y: 0.1, r }, { y: 0.24, r: r * 0.93 }, { y: high, r: r * 0.2 }], P.pine, { y, turn: i * 0.52, soft: 0.35, scale: 0.45 }); // prettier-ignore
  }
  return m;
}
export function oak(kit: Kit, far: boolean): Model {
  const m = new Model(kit);
  prism(m.props, [{ y: -0.1, r: 0.3 }, { y: 0.4, r: 0.19 }, { y: 1.5, r: 0.15 }, { y: 2.1, r: 0.2 }], P.bark, { sides: far ? 4 : 6 }); // prettier-ignore
  if (!far)
    for (const [a, r, y] of [[0.4, 0.95, 2.4], [2.6, 0.9, 2.2], [4.5, 0.85, 2.6]] as const) bar(m.props, [0, 1.35, 0], at(a, r, y), 0.09, P.bark, { end: 0.05 }); // prettier-ignore
  const heads: readonly [number, number, number, number, number, number][] = far
    ? [[0, 2.2, 0, 1.55, 1.9, P.oak]]
    : [[0.9, 2.0, 0.35, 0.95, 1.0, P.oak], [-0.75, 1.85, 0.7, 0.98, 1.05, P.oak], [-0.2, 2.05, -0.95, 0.92, 1.0, P.oak], [0.15, 2.6, 0.05, 1.18, 1.25, P.oak], [0.75, 2.65, -0.55, 0.62, 0.7, P.gold]]; // prettier-ignore
  for (const [i, [x, y, z, r, high, tile]] of heads.entries()) cushion(m.leaf, x, y, z, r, high, tile, i * 0.7); // prettier-ignore
  return m;
}
export function stump(kit: Kit): Model {
  const m = new Model(kit);
  prism(m.props, [{ y: -0.05, r: 0.34 }, { y: 0.12, r: 0.24 }, { y: 0.33, r: 0.21 }, { y: 0.35, r: 0.19 }], P.bark, { top: P.wood }); // prettier-ignore
  for (const a of [0.3, 2.2, 4.4]) bar(m.props, at(a, 0.15, 0.12), at(a, 0.45, -0.04), 0.07, P.bark, { end: 0.03 }); // prettier-ignore
  return m;
}
export function bush(kit: Kit, ripe: boolean): Model {
  const m = new Model(kit);
  for (const [x, z, r, high, t] of [[0.12, 0.05, 0.36, 0.55, 0], [-0.2, 0.12, 0.27, 0.4, 1], [-0.02, -0.24, 0.25, 0.38, 2]] as const) cushion(m.leaf, x, 0, z, r, high, P.oak, t); // prettier-ignore
  if (ripe)
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const y = 0.16 + (i % 5) * 0.085;
      prism(m.props, [{ y: 0, r: 0.02 }, { y: 0.03, r: 0.042 }, { y: 0.07, r: 0.02 }], P.red, { x: 0.1 + Math.cos(a) * (0.42 - y * 0.35), y, z: Math.sin(a) * (0.4 - y * 0.35), scale: 3 }); // prettier-ignore
    }
  return m;
}
export function reeds(kit: Kit, flowers: number | null): Model {
  const m = new Model(kit);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const r = 0.1 + 0.27 * ((i * 0.38) % 1);
    const high = flowers === null ? 0.95 + 0.45 * ((i * 0.62) % 1) : 0.5 + 0.25 * ((i * 0.62) % 1);
    const [x, , z] = at(a, r, 0);
    blade(m.leaf, x, z, 0, high, a, 0.16, 0.017, P.blade);
    const tip = at(a, r + 0.12, high * 0.92);
    if (flowers === null && i % 2 === 0) bar(m.props, tip, [tip[0], tip[1] + 0.2, tip[2]], 0.032, P.bark); // prettier-ignore
    if (flowers !== null) prism(m.props, [{ y: 0, r: 0.012 }, { y: 0.03, r: 0.05 }, { y: 0.045, r: 0.02 }], P.bloom, { x: tip[0] * 1.05, y: tip[1], z: tip[2] * 1.05, scale: 0 }); // prettier-ignore
  }
  if (flowers !== null) bloom(m.props, flowers);
  return m;
}
/** The sheet's last tile has four colours: takes one of them for every flower's head that was made with `scale` 0. */
function bloom(s: Shape, k: number, from = 0): void {
  s.paint(from, (P.bloom & 3) + 0.25 + 0.5 * (k & 1), (P.bloom >> 2) + 0.25 + 0.5 * (k >> 1));
}
export function tuft(kit: Kit): Model {
  const m = new Model(kit);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const [x, , z] = at(a, 0.04 + 0.34 * ((i * 0.38) % 1), 0);
    blade(m.leaf, x, z, -0.02, 0.15 + 0.17 * ((i * 0.62) % 1), a + i, 0.09, 0.02, P.blade);
  }
  return m;
}
export function flower(kit: Kit, colour: number): Model {
  const m = tuft(kit);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + colour;
    const [x, , z] = at(a, 0.08 + 0.25 * ((i * 0.38) % 1), 0);
    const high = 0.25 + 0.14 * ((i * 0.62) % 1);
    bar(m.leaf, [x, 0, z], [x, high, z], 0.009, P.blade, { sides: 3 });
    prism(m.props, [{ y: 0, r: 0.01 }, { y: 0.022, r: 0.066 }, { y: 0.035, r: 0.05 }], P.bloom, { x, y: high, z, turn: a, scale: 0 }); // prettier-ignore
  }
  bloom(m.props, colour);
  return m;
}
export function kelp(kit: Kit): Model {
  const m = new Model(kit);
  for (let i = 0; i < 4; i++) {
    const [x, , z] = at(i * 1.7, 0.2, 0);
    let from: V = [x, 0, z];
    for (let k = 1; k <= 5; k++) {
      const to: V = [x + 0.1 * Math.sin(k * 1.3 + i), k * (0.3 + 0.05 * i), z + 0.1 * Math.cos(k * 1.1 + i)]; // prettier-ignore
      bar(m.leaf, from, to, 0.02, P.blade, { sides: 3 });
      blade(m.leaf, to[0], to[2], to[1], 0.22, k * 2 + i, 0.22, 0.045, P.blade);
      from = to;
    }
  }
  return m;
}
export function coral(kit: Kit): Model {
  const m = new Model(kit);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + 0.4;
    const knee = at(a, 0.16, 0.2 + 0.04 * i);
    bar(m.props, at(a, 0.07, -0.03), knee, 0.06, P.coral, { end: 0.045 });
    for (const [t, high] of [[-0.5, 0.2], [0.45, 0.26]] as const) bar(m.props, knee, [knee[0] + Math.cos(a + t) * 0.16, knee[1] + high, knee[2] + Math.sin(a + t) * 0.16], 0.045, P.coral, { end: 0.034 }); // prettier-ignore
  }
  return m;
}
export function shell(kit: Kit): Model {
  const m = new Model(kit);
  for (const [x, z, r, t] of [
    [0.05, 0, 0.13, 0.4],
    [-0.17, 0.14, 0.085, 2.2],
  ] as const) {
    const from = m.props.vertices;
    for (let k = -3; k <= 3; k++) bar(m.props, [0, 0.02, 0], [Math.cos(k * 0.36) * r, 0.05 - Math.abs(k) * 0.008, Math.sin(k * 0.36) * r], 0.012, P.shell, { sides: 5, end: r * 0.2 }); // prettier-ignore
    m.props.shift(from, x, 0, z, t);
  }
  return m;
}
export function drift(kit: Kit): Model {
  const m = new Model(kit);
  bar(m.props, [-0.42, 0.09, 0.05], [0.4, 0.1, -0.06], 0.095, P.wood, { end: 0.07 });
  bar(m.props, [0.05, 0.12, 0], [0.2, 0.3, 0.17], 0.04, P.wood, { end: 0.02 });
  bar(m.props, [-0.2, 0.05, 0.25], [0.25, 0.06, 0.3], 0.05, P.wood, { end: 0.03 });
  return m;
}
export function amber(kit: Kit): Model {
  const m = new Model(kit);
  const s = m.on(kit.of("props", { emissive: [0.16, 0.055, 0.005], translucency: 0.001 }));
  for (const [x, z, r, high, t] of [[0, 0, 0.1, 0.2, 0], [0.14, 0.06, 0.06, 0.1, 1], [-0.08, 0.13, 0.05, 0.09, 2]] as const) prism(s, [{ y: -0.02, r: r * 0.7 }, { y: high * 0.4, r }, { y: high, r: r * 0.3 }], P.amber, { x, z, turn: t }); // prettier-ignore
  return m;
}
export function mushroom(kit: Kit): Model {
  const m = new Model(kit);
  const cap = m.on(kit.of("props", { emissive: [0.1, 0.5, 0.42], translucency: 0.001 }));
  for (const [x, z, high, r] of [
    [0, 0, 0.26, 0.13],
    [0.16, 0.08, 0.15, 0.08],
    [-0.13, 0.12, 0.18, 0.09],
    [-0.05, -0.18, 0.1, 0.06],
  ] as const) {
    // prettier-ignore
    bar(m.props, [x, -0.02, z], [x, high, z], 0.03, P.cream);
    prism(cap, [{ y: 0, r: r * 0.7 }, { y: 0.02, r }, { y: r * 0.7, r: r * 0.35 }], P.green, { x, y: high - 0.02, z }); // prettier-ignore
  }
  return m;
}
export function bottle(kit: Kit): Model {
  const m = new Model(kit);
  const from = m.props.vertices;
  prism(m.props, [{ y: 0, r: 0.06 }, { y: 0.02, r: 0.075 }, { y: 0.24, r: 0.075 }, { y: 0.31, r: 0.03 }, { y: 0.4, r: 0.028 }], P.green, { sides: 8 }); // prettier-ignore
  prism(
    m.props,
    [
      { y: 0.39, r: 0.026 },
      { y: 0.45, r: 0.032 },
    ],
    P.wood,
    { sides: 8 },
  );
  prism(
    m.props,
    [
      { y: 0.08, r: 0.079 },
      { y: 0.2, r: 0.079 },
    ],
    P.cream,
    { sides: 8 },
  );
  // It leans in the sand.
  m.props.bend(from, (p) => {
    [p[0], p[1]] = [p[0] * 0.55 + p[1] * 0.83 - 0.15, -p[0] * 0.83 + p[1] * 0.55 + 0.06];
  }, (n) => {
    [n[0], n[1]] = [n[0] * 0.55 + n[1] * 0.83, -n[0] * 0.83 + n[1] * 0.55];
  }); // prettier-ignore
  return m;
}
export function bundle(kit: Kit): Model {
  const m = new Model(kit);
  block(m.props, 0.3, 0, 0.3, P.cream, { top: P.cream }, 0.09);
  prism(
    m.props,
    [
      { y: 0.27, r: 0.17 },
      { y: 0.4, r: 0.06 },
      { y: 0.46, r: 0.13 },
    ],
    P.cream,
  );
  prism(
    m.props,
    [
      { y: 0.37, r: 0.075 },
      { y: 0.41, r: 0.075 },
    ],
    P.red,
  );
  prism(
    m.props,
    [
      { y: 0.11, r: 0.312 },
      { y: 0.16, r: 0.312 },
    ],
    P.red,
  );
  return m;
}
export function sapling(kit: Kit): Model {
  const m = new Model(kit);
  bar(m.props, [0, -0.02, 0], [0, 0.4, 0], 0.02, P.bark);
  for (let i = 0; i < 6; i++)
    blade(m.leaf, 0, 0, 0.16 + i * 0.045, 0.14, i * 2.4, 0.2, 0.04, P.oak);
  return m;
}
export function stones(kit: Kit): Model {
  const m = new Model(kit);
  for (const [x, z, r, high, t] of [[0.02, 0, 0.21, 0.2, 0.2], [-0.24, 0.15, 0.12, 0.12, 1], [0.2, 0.22, 0.09, 0.08, 2]] as const) prism(m.rock, [{ y: -0.03, r: r * 0.9 }, { y: high * 0.4, r }, { y: high, r: r * 0.55 }], R.pale, { x, z, turn: t, sides: 6 }); // prettier-ignore
  return m;
}
/** Stands as high as the tide may come; its rings count half metres. */
export function tidestone(kit: Kit): Model {
  const m = new Model(kit);
  block(m.rock, 0.42, -0.02, 0.14, R.tower);
  prism(m.rock, [{ y: 0.12, r: 0.3 }, { y: 0.2, r: 0.27 }, { y: 1.02, r: 0.2 }, { y: 1.12, r: 0.24 }, { y: 1.3, r: 0.13 }], R.tower); // prettier-ignore
  for (const y of [0.42, 0.62, 0.82]) prism(m.props, [{ y, r: 0.262 - y * 0.05 }, { y: y + 0.05, r: 0.26 - y * 0.05 }], P.copper); // prettier-ignore
  const eye = m.on(kit.glow(0x7fe8ff, 1.6));
  prism(
    eye,
    [
      { y: 1.28, r: 0.05 },
      { y: 1.36, r: 0.085 },
      { y: 1.5, r: 0.01 },
    ],
    0,
  );
  return m;
}
export function hearth(kit: Kit): Model {
  const m = new Model(kit);
  for (let k = 0; k < 6; k++) {
    const [x, , z] = at((k * TAU) / 6, 0.4, 0);
    block(m.rock, 0.17, -0.02, 0.2 + 0.03 * (k % 2), R.old, { x, z, turn: k });
  }
  for (let k = 0; k < 3; k++) bar(m.props, at(k * 2.1, 0.26, 0.05), at(k * 2.1 + 3.1, 0.12, 0.26), 0.05, P.bark); // prettier-ignore
  return m;
}
/** One of the six that the sea has kept, on a foot of old stone. */
export function relic(kit: Kit, i: number, bare = false): Model {
  const m = new Model(kit);
  if (!bare) {
    block(m.rock, 0.46, -0.02, 0.18, R.old);
    block(m.rock, 0.32, 0.16, 0.34, R.tower);
  }
  const s = m.on(kit.of("props", { metallic: 1, metalMap: true, translucency: 0, emissive: [0.05, 0.02, 0.004] })); // prettier-ignore
  const from = s.vertices;
  switch (i) {
    case 0:
      bar(s, [0, 0.05, 0], [0, 0.55, 0], 0.035, P.copper);
      prism(s, [{ y: 0, r: 0.05 }, { y: 0.06, r: 0.12 }, { y: 0.16, r: 0.12 }, { y: 0.24, r: 0.04 }], P.copper); // prettier-ignore
      break;
    case 1:
      bar(s, [-0.42, 0.2, 0], [0.42, 0.2, 0], 0.075, P.copper);
      for (const x of [-0.3, 0, 0.3]) bar(s, [x, 0.02, 0], [x, 0.42, 0], 0.035, P.copper);
      break;
    case 2:
      wheel(s, 0.34, 0.4, P.copper);
      break;
    case 3:
      prism(s, [{ y: 0, r: 0.4 }, { y: 0.05, r: 0.42 }, { y: 0.22, r: 0.3 }, { y: 0.26, r: 0.27 }], P.copper, { sides: 12 }); // prettier-ignore
      break;
    case 4:
      prism(s, [{ y: 0, r: 0.27 }, { y: 0.2, r: 0.22 }, { y: 0.32, r: 0.1 }, { y: 0.4, r: 0.05 }, { y: 0.48, r: 0.07 }], P.copper, { sides: 12 }); // prettier-ignore
      break;
    default:
      prism(
        s,
        [
          { y: 0, r: 0.24 },
          { y: 0.03, r: 0.26 },
          { y: 0.09, r: 0.26 },
          { y: 0.12, r: 0.2 },
        ],
        P.copper,
      );
      prism(
        s,
        [
          { y: 0.12, r: 0.12 },
          { y: 0.15, r: 0.09 },
        ],
        P.green,
      );
  }
  if (!bare) s.shift(from, 0, 0.36, 0);
  return m;
}
/** A wheel in the plane of x and y. */
export function wheel(s: Shape, r: number, y: number, tile: number, thick = 0.035): void {
  for (let k = 0; k < 6; k++) {
    const [a, b] = [(k * TAU) / 6, ((k + 1) * TAU) / 6];
    const p: V = [Math.cos(a) * r, y + Math.sin(a) * r, 0];
    bar(s, p, [Math.cos(b) * r, y + Math.sin(b) * r, 0], thick, tile);
    if (k < 3) bar(s, p, [-p[0], 2 * y - p[1], 0], thick * 0.7, tile);
  }
}

// ---- what one puts up ----

export function lamp(kit: Kit, on: boolean): Model {
  const m = new Model(kit);
  const { props } = m;
  block(m.rock, 0.17, 0, 0.09, R.pale);
  bar(props, [0, 0.05, 0], [0, 0.62, 0], 0.045, P.bark, { end: 0.035 });
  block(props, 0.15, 0.58, 0.64, P.iron, {}, 0.015);
  const light = on ? m.on(kit.glow(0xffb040, 9)) : props;
  prism(
    light,
    [
      { y: 0.64, r: 0.085 },
      { y: 0.72, r: 0.115 },
      { y: 0.84, r: 0.09 },
    ],
    P.amber,
  );
  for (let k = 0; k < 6; k++) bar(props, at((k * TAU) / 6 + TAU / 12, 0.13, 0.63), at((k * TAU) / 6 + TAU / 12, 0.11, 0.88), 0.012, P.iron, { sides: 4 }); // prettier-ignore
  prism(props, [{ y: 0.86, r: 0.17 }, { y: 0.89, r: 0.17 }, { y: 1, r: 0.03 }, { y: 1.04, r: 0.035 }], P.iron); // prettier-ignore
  return m;
}
export function sluice(kit: Kit): Model {
  const m = new Model(kit);
  block(m.rock, CORNER, 0, 0.1, R.plank);
  block(m.rock, CORNER, 0.4, 0.5, R.plank);
  for (let k = 0; k < 6; k++) bar(m.props, at((k + 0.5) * TAU / 6, CORNER - 0.07, 0.05), at((k + 0.5) * TAU / 6, CORNER - 0.07, 0.45), 0.07, P.wood); // prettier-ignore
  block(m.props, 0.43, 0.08, 0.42, P.green, {}, 0.02);
  wheel(m.props, 0.16, 0.68, P.copper, 0.025);
  bar(m.props, [0, 0.48, 0], [0, 0.68, 0], 0.03, P.copper);
  return m;
}
export function pump(kit: Kit): Model {
  const m = new Model(kit);
  block(m.rock, CORNER, 0, 0.16, R.brick);
  block(m.rock, 0.34, 0.14, 0.42, R.plank, {}, 0.02);
  for (const y of [0.2, 0.34])
    prism(
      m.props,
      [
        { y, r: 0.352 },
        { y: y + 0.035, r: 0.352 },
      ],
      P.copper,
    );
  prism(m.props, [{ y: 0.4, r: 0.12 }, { y: 0.78, r: 0.1 }, { y: 0.82, r: 0.13 }, { y: 0.88, r: 0.04 }], P.copper); // prettier-ignore
  bar(m.props, [0, 0.62, 0], [0.4, 0.55, 0], 0.05, P.copper);
  bar(m.props, [0.4, 0.57, 0], [0.42, 0.42, 0], 0.05, P.copper);
  return m;
}
export function pumpLever(kit: Kit): Model {
  const m = new Model(kit);
  bar(m.props, [0.05, 0, 0], [-0.55, 0.12, 0], 0.03, P.wood);
  bar(m.props, [-0.55, 0.12, -0.09], [-0.55, 0.12, 0.09], 0.03, P.wood);
  return m;
}
export function windmill(kit: Kit): Model {
  const m = new Model(kit);
  block(m.rock, CORNER, 0, 0.3, R.pale);
  prism(m.rock, [{ y: 0.28, r: 0.45 }, { y: 0.36, r: 0.46 }, { y: 2.3, r: 0.32 }, { y: 2.34, r: 0.34 }], R.lime, { scale: 0.5 }); // prettier-ignore
  prism(m.rock, [{ y: 2.32, r: 0.47 }, { y: 2.38, r: 0.47 }, { y: 2.95, r: 0.05 }, { y: 3, r: 0.02 }], R.roof); // prettier-ignore
  bar(m.props, [0, 2.45, 0], [0, 2.45, 0.55], 0.06, P.wood);
  block(m.props, 0.1, 1.0, 1.4, P.iron, { z: 0.33 }, 0.02);
  return m;
}
/** Sails in the plane of x and y, about the origin. */
export function sails(kit: Kit): Model {
  const m = new Model(kit);
  for (let k = 0; k < 6; k++) {
    const a = (k * TAU) / 6;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    bar(m.props, [0, 0, 0], [c * 1.4, n * 1.4, 0], 0.03, P.wood);
    const from = m.props.vertices;
    block(m.props, 0.2, -0.012, 0.012, k % 2 ? P.red : P.cream, { squash: 2.1 }, 0.004);
    m.props.bend(from, (p) => {
      const [x, y, z] = p;
      const along = 0.92 + z;
      const side = x + 0.15;
      p[0] = c * along - n * side;
      p[1] = n * along + c * side;
      p[2] = y + side * 0.25;
    }, (v) => {
      const [x, y, z] = v;
      v[0] = c * z - n * x;
      v[1] = n * z + c * x;
      v[2] = y;
    }); // prettier-ignore
  }
  prism(
    m.props,
    [
      { y: -0.1, r: 0.09 },
      { y: 0.1, r: 0.09 },
    ],
    P.copper,
  );
  return m;
}
export function bell(kit: Kit): Model {
  const m = new Model(kit);
  for (const x of [-0.36, 0.36]) {
    block(m.rock, 0.13, 0, 0.08, R.pale, { x });
    bar(m.props, [x, 0.04, 0], [x, 1.05, 0], 0.05, P.wood);
    bar(m.props, [x, 0.7, 0], [x * 0.4, 1.0, 0], 0.03, P.wood);
  }
  bar(m.props, [-0.5, 1.04, 0], [0.5, 1.04, 0], 0.055, P.wood);
  return m;
}
/** Hangs from its origin. */
export function bellBody(kit: Kit, size = 1): Model {
  const m = new Model(kit);
  const s = m.on(kit.of("props", { metallic: 1, metalMap: true }));
  prism(s, [{ y: -0.52, r: 0.255 }, { y: -0.47, r: 0.26 }, { y: -0.36, r: 0.19 }, { y: -0.14, r: 0.14 }, { y: -0.05, r: 0.07 }, { y: 0, r: 0.05 }], P.copper, { sides: 12 }); // prettier-ignore
  bar(m.props, [0, -0.2, 0], [0, -0.56, 0], 0.02, P.iron);
  prism(
    m.props,
    [
      { y: -0.62, r: 0.03 },
      { y: -0.57, r: 0.055 },
      { y: -0.52, r: 0.03 },
    ],
    P.iron,
  );
  for (const shape of m.parts.values()) shape.shift(0, 0, 0, 0, 0, size);
  return m;
}
export function bridge(kit: Kit): Model {
  const m = new Model(kit);
  // Six boards of a hexagon, on two beams.
  for (let i = -2; i <= 2; i++) {
    const z = i * 0.2;
    const half = Math.min(0.5, (CORNER - Math.abs(z)) * 1.732 + 0.02);
    const from = m.rock.vertices;
    prism(m.rock, [{ y: 0.4, r: 0.13 }, { y: 0.415, r: 0.14 }, { y: 0.485, r: 0.14 }, { y: 0.5, r: 0.13 }], R.plank, { sides: 4, turn: 0 }); // prettier-ignore
    m.rock.bend(from, (p) => {
      p[0] *= (half * 2) / 0.2;
      p[2] = p[2] * 0.93 + z;
    });
  }
  for (const z of [-0.3, 0.3]) bar(m.props, [-0.36, 0.34, z], [0.36, 0.34, z], 0.06, P.bark);
  return m;
}
export function ladder(kit: Kit): Model {
  const m = new Model(kit);
  for (const z of [-0.18, 0.18]) bar(m.props, [0.43, -0.01, z], [0.43, 0.51, z], 0.028, P.wood);
  for (const y of [0.1, 0.35]) bar(m.props, [0.43, y, -0.2], [0.43, y, 0.2], 0.022, P.wood);
  return m;
}
export function bed(kit: Kit): Model {
  const m = new Model(kit);
  block(m.rock, CORNER - 0.02, 0, 0.24, R.plank);
  block(m.props, CORNER - 0.06, 0.22, 0.4, P.cream, {}, 0.06);
  prism(m.props, [{ y: 0.3, r: 0.545 }, { y: 0.4, r: 0.55 }, { y: 0.46, r: 0.47 }], P.red, { squash: 0.72, z: 0.1 }); // prettier-ignore
  block(m.props, 0.2, 0.38, 0.5, P.cream, { x: 0, z: -0.3, squash: 0.6 }, 0.05);
  return m;
}
export function bench(kit: Kit): Model {
  const m = new Model(kit);
  for (let k = 0; k < 6; k += 1) bar(m.props, at((k + 0.5) * TAU / 6, 0.42, 0), at((k + 0.5) * TAU / 6, 0.4, 0.4), 0.06, P.bark); // prettier-ignore
  block(m.rock, CORNER - 0.01, 0.37, 0.5, R.plank, {}, 0.03);
  // Tools lie on it.
  bar(m.props, [-0.3, 0.53, 0.1], [0.05, 0.53, 0.22], 0.022, P.wood);
  block(m.props, 0.07, 0.5, 0.56, P.iron, { x: 0.08, z: 0.23 }, 0.01);
  block(m.props, 0.1, 0.5, 0.62, P.copper, { x: 0.15, z: -0.2 }, 0.02);
  bar(m.props, [-0.25, 0.525, -0.2], [-0.02, 0.525, -0.28], 0.025, P.rope);
  return m;
}
export function kiln(kit: Kit): Model {
  const m = new Model(kit);
  prism(m.rock, [{ y: 0, r: 0.5 }, { y: 0.03, r: 0.54 }, { y: 0.3, r: 0.52 }, { y: 0.62, r: 0.34 }, { y: 0.66, r: 0.31 }], R.brick, { scale: 0.7 }); // prettier-ignore
  prism(m.rock, [{ y: 0.6, r: 0.18 }, { y: 1.02, r: 0.15 }, { y: 1.06, r: 0.18 }, { y: 1.1, r: 0.17 }], R.brick, { scale: 0.7 }); // prettier-ignore
  block(m.on(kit.glow(0xff7a20, 5)), 0.13, 0.1, 0.32, 0, { z: 0.4 }, 0.03);
  for (let k = 0; k < 5; k++) block(m.rock, 0.055, 0.08 + 0.09 * Math.sin((k / 4) * Math.PI) + 0.13, 0.17 + 0.09 * Math.sin((k / 4) * Math.PI) + 0.13, R.pale, { x: -0.17 + k * 0.085, z: 0.47 }, 0.01); // prettier-ignore
  return m;
}
/** Four metres of marks: every ring is a layer. */
export function pole(kit: Kit): Model {
  const m = new Model(kit);
  block(m.rock, 0.2, 0, 0.12, R.pale);
  for (let i = 0; i < 12; i++) prism(m.props, [{ y: 0.1 + i * 0.4, r: 0.068 }, { y: 0.1 + (i + 1) * 0.4, r: 0.068 }], i % 2 ? P.red : P.cream, { scale: 2 }); // prettier-ignore
  prism(
    m.props,
    [
      { y: 4.9, r: 0.09 },
      { y: 4.96, r: 0.09 },
      { y: 5.08, r: 0.02 },
    ],
    P.copper,
  );
  return m;
}
export function door(kit: Kit, open: boolean): Model {
  const m = new Model(kit);
  for (const z of [-0.26, 0.26]) bar(m.props, [0, 0, z], [0, 0.5, z], 0.05, P.bark);
  const from = m.rock.vertices;
  prism(m.rock, [{ y: 0.01, r: 0.32 }, { y: 0.02, r: 0.33 }, { y: 0.48, r: 0.33 }, { y: 0.49, r: 0.32 }], R.plank, { sides: 4, turn: 0 }); // prettier-ignore
  m.rock.bend(from, (p) => {
    [p[0], p[2]] = open ? [p[0] * 1.05 + 0.24, p[2] * 0.12 - 0.25] : [p[0] * 0.12, p[2] * 1.05];
  });
  const h = open ? ([0.4, 0.25, -0.2] as V) : ([0.06, 0.25, 0.14] as V);
  prism(m.props, [{ y: 0, r: 0.02 }, { y: 0.03, r: 0.035 }, { y: 0.06, r: 0.02 }], P.copper, { x: h[0], y: h[1], z: h[2] }); // prettier-ignore
  return m;
}
export function flag(kit: Kit): Model {
  const m = new Model(kit);
  block(m.rock, 0.16, 0, 0.1, R.pale);
  bar(m.props, [0, 0.05, 0], [0, 2.7, 0], 0.035, P.wood, { end: 0.025 });
  prism(
    m.props,
    [
      { y: 2.7, r: 0.03 },
      { y: 2.74, r: 0.06 },
      { y: 2.8, r: 0.02 },
    ],
    P.copper,
  );
  return m;
}
/** Eight strips of cloth from the pole outwards along x; they are bent by the wind one by one. */
export function cloth(kit: Kit, k: number): Model {
  const m = new Model(kit);
  const from = m.props.vertices;
  block(
    m.props,
    0.1,
    -0.012,
    0.012,
    k % 2 ? P.cream : P.red,
    { sides: 4, turn: 0, scale: 0.9 },
    0.004,
  );
  m.props.bend(from, (p) => {
    [p[0], p[1], p[2]] = [(p[0] / 0.2 + 0.5) * 0.15, (p[2] / 0.2) * (0.62 - k * 0.055), p[1]];
  }, (n) => {
    [n[1], n[2]] = [n[2], n[1]];
  }); // prettier-ignore
  return m;
}
export function fence(kit: Kit): Model {
  const m = new Model(kit);
  bar(m.props, [0, 0, 0], [0, 0.56, 0], 0.075, P.wood, { end: 0.06 });
  for (let k = 0; k < 3; k++) for (const y of [0.18, 0.4]) bar(m.props, at((k * TAU) / 6, 0.5, y), at((k * TAU) / 6 + Math.PI, 0.5, y), 0.03, P.bark); // prettier-ignore
  return m;
}
export function pot(kit: Kit): Model {
  const m = new Model(kit);
  prism(m.rock, [{ y: 0, r: 0.15 }, { y: 0.26, r: 0.23 }, { y: 0.28, r: 0.26 }, { y: 0.34, r: 0.26 }, { y: 0.35, r: 0.22 }], R.brick, { top: R.black }); // prettier-ignore
  const from = m.props.vertices;
  for (let i = 0; i < 7; i++) {
    const [x, , z] = at(i * 2.4, 0.05 + 0.1 * ((i * 0.38) % 1), 0);
    blade(m.leaf, x, z, 0.33, 0.2, i * 2.4, 0.13, 0.025, P.blade);
    prism(m.props, [{ y: 0, r: 0.012 }, { y: 0.03, r: 0.07 }, { y: 0.045, r: 0.04 }], P.bloom, { x: x * 1.9, y: 0.5 + 0.03 * i, z: z * 1.9, turn: i, scale: 0 }); // prettier-ignore
  }
  bloom(m.props, 2, from);
  return m;
}
/** A pane as large as its cell, in a thin frame. */
export function glass(kit: Kit): Model {
  const m = new Model(kit);
  block(m.on(kit.material({ baseColor: [0.55, 0.85, 0.85], roughness: 0.05, opacity: 0.16 })), CORNER - 0.015, 0.02, 0.48, 0, {}, 0.02); // prettier-ignore
  for (let k = 0; k < 6; k++) {
    const [a, b] = [at((k + 0.5) * TAU / 6, CORNER - 0.03, 0), at((k + 1.5) * TAU / 6, CORNER - 0.03, 0)]; // prettier-ignore
    bar(m.props, a, [a[0], 0.5, a[2]], 0.022, P.wood, { sides: 4 });
    for (const y of [0.02, 0.48]) bar(m.props, [a[0], y, a[2]], [b[0], y, b[2]], 0.02, P.wood, { sides: 4 }); // prettier-ignore
  }
  return m;
}

// ---- who comes out of the water ----

/** Looks to +z. */
export function nipper(kit: Kit): Model {
  const m = new Model(kit);
  prism(m.props, [{ y: 0.14, r: 0.2 }, { y: 0.22, r: 0.33 }, { y: 0.34, r: 0.27 }, { y: 0.42, r: 0.13 }], P.coral, { squash: 0.8, turn: Math.PI / 6 }); // prettier-ignore
  for (const [x, z] of [[0.1, -0.05], [-0.12, 0.02], [0, 0.1]] as const) prism(m.props, [{ y: 0.35, r: 0.05 }, { y: 0.44, r: 0.015 }], P.shell, { x, z }); // prettier-ignore
  const eyes = m.on(kit.glow(0xffe08a, 4));
  for (const x of [-0.09, 0.09]) {
    bar(m.props, [x, 0.3, 0.2], [x * 1.3, 0.45, 0.25], 0.02, P.coral);
    prism(eyes, [{ y: 0, r: 0.015 }, { y: 0.03, r: 0.038 }, { y: 0.06, r: 0.015 }], 0, { x: x * 1.3, y: 0.43, z: 0.25 }); // prettier-ignore
  }
  return m;
}
export function nipperLeg(kit: Kit): Model {
  const m = new Model(kit);
  bar(m.props, [0, 0, 0], [0.2, 0.09, 0], 0.03, P.coral);
  bar(m.props, [0.2, 0.09, 0], [0.33, -0.2, 0], 0.027, P.coral, { end: 0.008 });
  return m;
}
export function nipperClaw(kit: Kit): Model {
  const m = new Model(kit);
  bar(m.props, [0, 0, 0], [0.05, 0.03, 0.16], 0.035, P.coral);
  prism(m.props, [{ y: -0.04, r: 0.06 }, { y: 0, r: 0.1 }, { y: 0.06, r: 0.05 }], P.coral, { x: 0.05, y: 0.03, z: 0.24, squash: 1.2 }); // prettier-ignore
  bar(m.props, [0.1, 0.04, 0.3], [0.05, 0.05, 0.46], 0.035, P.shell, { end: 0.008 });
  bar(m.props, [0, 0.04, 0.3], [0.02, 0.05, 0.43], 0.03, P.shell, { end: 0.008 });
  return m;
}
export function drifter(kit: Kit): Model {
  const m = new Model(kit);
  const s = m.on(kit.of("props", { emissive: [0.12, 0.75, 0.85], translucency: 0.3 }));
  prism(s, [{ y: 0.18, r: 0.27 }, { y: 0.2, r: 0.33 }, { y: 0.34, r: 0.33 }, { y: 0.5, r: 0.2 }, { y: 0.55, r: 0.08 }], P.shell, { sides: 6, soft: 0.4 }); // prettier-ignore
  prism(m.on(kit.glow(0x9ff4ff, 6)), [{ y: 0.14, r: 0.05 }, { y: 0.24, r: 0.12 }, { y: 0.32, r: 0.05 }], 0); // prettier-ignore
  return m;
}
export function tentacle(kit: Kit): Model {
  const m = new Model(kit);
  const s = m.on(kit.of("props", { emissive: [0.05, 0.42, 0.5], translucency: 0.3 }));
  bar(s, [0, 0, 0], [0, -0.3, 0.03], 0.022, P.shell, { sides: 4, end: 0.016 });
  bar(s, [0, -0.3, 0.03], [0, -0.62, 0], 0.016, P.shell, { sides: 4, end: 0.004 });
  return m;
}
export function siltback(kit: Kit): Model {
  const m = new Model(kit);
  prism(m.rock, [{ y: 0.05, r: 0.62 }, { y: 0.2, r: 0.85 }, { y: 0.5, r: 0.78 }, { y: 0.82, r: 0.45 }, { y: 0.92, r: 0.2 }], R.lichen, { scale: 0.6 }); // prettier-ignore
  for (let k = 0; k < 6; k++) prism(m.rock, [{ y: 0, r: 0.2 }, { y: 0.16, r: 0.26 }, { y: 0.26, r: 0.12 }], R.slate, { x: Math.cos((k * TAU) / 6) * 0.55, y: 0.38 + 0.07 * (k % 2), z: Math.sin((k * TAU) / 6) * 0.55, turn: k }); // prettier-ignore
  prism(m.props, [{ y: 0.08, r: 0.2 }, { y: 0.2, r: 0.27 }, { y: 0.36, r: 0.16 }], P.bark, { z: 0.85, squash: 1.1 }); // prettier-ignore
  const eyes = m.on(kit.glow(0xc8ff9a, 3));
  for (const x of [-0.14, 0.14]) prism(eyes, [{ y: 0.26, r: 0.015 }, { y: 0.29, r: 0.04 }, { y: 0.32, r: 0.015 }], 0, { x, z: 1.04 }); // prettier-ignore
  for (const [x, z] of [[0.2, 0.1], [-0.25, -0.15], [0.05, -0.3]] as const) blade(m.leaf, x, z, 0.75, 0.4, x * 9, 0.15, 0.04, P.blade); // prettier-ignore
  return m;
}
export function flame(s: Shape, r: number, high: number): void {
  prism(s, [{ y: 0, r: r * 0.5 }, { y: high * 0.28, r }, { y: high * 0.6, r: r * 0.62 }, { y: high, r: 0.006 }], 0); // prettier-ignore
}

// ---- the tower's head ----

export function wheelBig(kit: Kit): Model {
  const m = new Model(kit);
  wheel(m.on(kit.of("props", { metallic: 1, metalMap: true })), 0.95, 0, P.copper, 0.06);
  return m;
}
/** A blue roof on six posts, from the edge of the wall up. */
export function roof(kit: Kit): Model {
  const m = new Model(kit);
  for (let k = 0; k < 6; k++) bar(m.props, at((k * TAU) / 6, 2.45, -0.05), at((k * TAU) / 6, 2.35, 1.75), 0.12, P.wood); // prettier-ignore
  prism(m.rock, [{ y: 1.7, r: 3.1 }, { y: 1.78, r: 3.3 }, { y: 1.95, r: 3.28 }, { y: 2.9, r: 2.05 }, { y: 4.1, r: 0.95 }, { y: 5.5, r: 0.12 }, { y: 5.55, r: 0.05 }], R.roof, { turn: Math.PI / 6, scale: 0.3 }); // prettier-ignore
  prism(m.props, [{ y: 5.4, r: 0.1 }, { y: 5.6, r: 0.2 }, { y: 5.75, r: 0.09 }, { y: 6.5, r: 0.02 }], P.copper); // prettier-ignore
  return m;
}
export function beacon(kit: Kit): Model {
  const m = new Model(kit);
  bar(m.props, [0, 3.2, 0], [0, 3.55, 0], 0.03, P.iron);
  prism(m.on(kit.glow(0xffb84a, 14)), [{ y: 2.86, r: 0.16 }, { y: 3.0, r: 0.38 }, { y: 3.3, r: 0.34 }, { y: 3.48, r: 0.1 }], 0); // prettier-ignore
  return m;
}
