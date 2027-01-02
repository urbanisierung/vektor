/** What moves or changes in the city: doors, lifts, cradles, chests, plates, boards, one's own knell, the First Bell. */
import type { V3 } from "@vektor/shell";
import { createGround } from "../core/ground";
import { BOARDS, CRADLES, DOORS, LIFTS, MOULDS, NAMES, regionOf } from "../core/map";
import type { World } from "../core/world";
import type { Lamp } from "./city";
import { smooth } from "./moves";
import { type Kit, Model } from "./kit";
import { bell, TAU } from "./shapes";
import type { Stuff } from "./stuff";
import { lerp } from "./actors";

const { sin, cos, max, min } = Math;
const ground = createGround();
const regionY = (x: number, z: number): number => ground.floor(x, z);
/** Three legs, a ring, and a crucible on a chain. Legs apart from the rest, for one that walks. */
export function cradleParts(s: Stuff, cold = false): { leg: Model; ring: Model; pot: Model } {
  const [leg, ring, pot] = [new Model(), new Model(), new Model()];
  leg.round(s.iron).pipe(
    [
      [0, 0, 0],
      [0, -0.75, 0.34],
      [0, -1.5, 0.62],
      [0, -1.62, 0.72],
    ],
    0.042,
    7,
  );
  leg.round(s.iron).pipe(
    [
      [0, -0.75, 0.34],
      [0.1, -0.86, 0.36],
      [0, -0.98, 0.42],
    ],
    0.018,
    5,
  );
  ring.round(s.iron).lathe(
    [
      [-0.05, 0.1],
      [-0.03, 0.16],
      [0.04, 0.16],
      [0.07, 0.1],
      [0.07, 0],
    ],
    14,
    [0, 0, 0],
    "y",
  );
  ring.round(s.bronze).pipe([[0, 0.05, 0], [0, 0.2, 0], [0.05, 0.27, 0], [0, 0.33, 0], [-0.05, 0.27, 0], [0, 0.2, 0]], 0.02, 6); // prettier-ignore
  for (let i = 0; i < 6; i++) {
    const y = -0.08 - i * 0.075;
    const k = i % 2 ? [0.022, 0] : [0, 0.022];
    ring.round(s.iron).pipe([[k[0]!, y, k[1]!], [k[0]!, y - 0.08, k[1]!], [-k[0]!, y - 0.08, -k[1]!], [-k[0]!, y, -k[1]!], [k[0]!, y, k[1]!]], 0.009, 4); // prettier-ignore
  }
  const clay = s.brickDark;
  pot.round(clay).lathe([[-0.42, 0], [-0.42, 0.16], [-0.36, 0.23], [-0.2, 0.285], [0, 0.29], [0.04, 0.3], [0.05, 0.27], [0.02, 0.25], [-0.05, 0.24]], 20, [0, 0, 0], "y"); // prettier-ignore
  pot.round(cold ? s.black : s.melt).lathe(
    [
      [-0.05, 0.242],
      [-0.045, 0.12],
      [-0.043, 0],
    ],
    20,
    [0, 0, 0],
    "y",
  );
  pot.round(s.iron).pipe(
    [
      [-0.29, 0, 0],
      [-0.24, 0.3, 0],
      [0, 0.42, 0],
      [0.24, 0.3, 0],
      [0.29, 0, 0],
    ],
    0.02,
    6,
  );
  pot.round(s.iron).lathe(
    [
      [-0.18, 0.285],
      [-0.17, 0.31],
      [-0.13, 0.31],
      [-0.12, 0.285],
    ],
    20,
    [0, 0, 0],
    "y",
  );
  return { leg, ring, pot };
}

export interface Works {
  update(w: World, alpha: number, dt: number, time: number): void;
  readonly lamps: readonly Lamp[];
}
const dim = (l: { lamp: Lamp; full: V3 }, k: number): void => {
  const c = l.lamp.colour as unknown as number[];
  for (let i = 0; i < 3; i++) c[i] = l.full[i]! * k;
};
const curve = (r: number, y: number, z: number): V3[] => Array.from({ length: 9 }, (_, i): V3 => { const a = (i / 8 - 0.5) * 1.5; return [sin(a) * r, y + sin(i * 2.1) * (y > 0.4 ? 0.05 : 0.01), cos(a) * r - 0.24 + z]; }); // prettier-ignore
/** `extra`: lamps that belong to these; their colour is written each frame. */
export function createWorks(kit: Kit, s: Stuff, lamps: Lamp[]): Works {
  const lamp = (
    x: number,
    y: number,
    z: number,
    colour: V3,
    reach: number,
    flicker = 1,
  ): { lamp: Lamp; full: V3 } => {
    const l: Lamp = { x, y, z, colour: [...colour], reach, flicker };
    lamps.push(l);
    return { lamp: l, full: colour };
  };

  // Cradles.
  const cradle = cradleParts(s);
  const legs = kit.mover(cradle.leg, CRADLES.length * 3);
  const rings = kit.mover(cradle.ring, CRADLES.length);
  const pots = kit.mover(cradle.pot, CRADLES.length);
  const coldPot = cradleParts(s, true).pot;
  const colds = kit.mover(coldPot, CRADLES.length);
  const hearth = new Model();
  hearth.round(s.brickDark).lathe(
    [
      [0, 0.62],
      [0.1, 0.6],
      [0.13, 0.52],
      [0.05, 0.46],
      [0.04, 0],
    ],
    9,
    [0, 0, 0],
    "y",
  );
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    hearth
      .flat(s.black)
      .box([sin(a) * 0.05 * i, 0.09, cos(a) * 0.05 * i], [0.07, 0.05, 0.06], 0.015, a);
  }
  const hearths = kit.mover(hearth, CRADLES.length);
  const coals = new Model();
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + 1;
    coals
      .flat(s.coal)
      .box([sin(a) * 0.036 * i, 0.12, cos(a) * 0.036 * i], [0.05, 0.035, 0.045], 0.012, a);
  }
  const fires = kit.mover(coals, CRADLES.length, false);
  const glows = CRADLES.map((c) => ({
    c,
    y: 0,
    l: lamp(c.x, regionY(c.x, c.z) + 1.15, c.z, [15, 6.6, 1.9], 9),
  }));
  const lit = new Float32Array(CRADLES.length);

  // Doors, by kind.
  // Not all metal: with only a dark yard to mirror they would be two black holes.
  const leaf = kit.bronze(0xffcf88, { metallic: 0.3 });
  const leafDark = kit.bronze(0xb07a44, { metallic: 0.3 });
  const doors = DOORS.map((d) => {
    const m = new Model();
    const [x0, z0, x1, z1] = d.box;
    const alongX = x1 - x0 > z1 - z0;
    const wide = max(x1 - x0, z1 - z0);
    const h = d.high;
    if (d.kind === "latch") {
      // Planks with iron straps; one leaf.
      for (let i = 0; i < 7; i++) m.flat(s.timber).box([wide / 14 + (i * wide) / 7, h * 0.5, 0], [wide / 14 - 0.012, h * 0.5, 0.055], 0.012); // prettier-ignore
      for (const y of [0.5, h * 0.5, h - 0.6]) {
        m.flat(s.iron).box([wide / 2, y, 0], [wide / 2 - 0.05, 0.05, 0.075], 0.01);
        for (let i = 0; i < 7; i++) m.flat(s.iron).box([wide / 14 + (i * wide) / 7, y, 0], [0.022, 0.022, 0.09], 0.01); // prettier-ignore
      }
      m.round(s.bronze).pipe(Array.from({ length: 11 }, (_, i): V3 => [wide - 0.35 + sin((i / 10) * TAU) * 0.11, 1.15 + cos((i / 10) * TAU) * 0.11, 0.1]), 0.018, 6); // prettier-ignore
      return { d, slot: kit.mover(m), extra: -1, wide, alongX };
    }
    if (d.kind === "note") {
      // Half a leaf, all bronze: rows of small bells in relief. The other half is its mirror image.
      const w = wide / 2;
      m.flat(leafDark).box([w / 2, h / 2, 0], [w / 2 - 0.015, h / 2, 0.14], 0.03);
      const [nx, ny] = [max(1, Math.round(w / 0.95)), max(2, Math.round(h / 1.25))];
      for (let ix = 0; ix < nx; ix++)
        for (let iy = 0; iy < ny; iy++) {
          const [cx, cy] = [((ix + 0.5) / nx) * w, ((iy + 0.5) / ny) * h];
          for (const z of [-0.15, 0.15]) {
            m.flat(leaf).box([cx, cy, z], [w / nx / 2 - 0.09, h / ny / 2 - 0.09, 0.012], 0.01);
            const r = min(w / nx, h / ny) * 0.62;
            m.round(leaf).grid(relief(cx, cy - r * 0.44, z, r, Math.sign(z)));
          }
        }
      m.round(s.gold).pipe(
        [
          [w - 0.03, 0.05, 0.16],
          [w - 0.03, h - 0.05, 0.16],
        ],
        0.022,
        6,
      );
      return { d, slot: kit.mover(m, 2), extra: -1, wide, alongX };
    }
    if (d.kind === "hollow") {
      // Brickwork laid in a hurry: it bulges, and has lost some.
      const n = Math.round(wide / 0.42);
      const rows = Math.round(h / 0.24);
      for (let iy = 0; iy < rows; iy++)
        for (let ix = 0; ix <= n; ix++) {
          const j = sin(ix * 12.9 + iy * 78.2) * 43758.5;
          const q = j - Math.floor(j);
          if (q > 0.965 && iy > 2) continue;
          const x = ((ix + (iy % 2) * 0.5) / n) * wide - 0.1;
          m.flat(q > 0.5 ? s.brick : s.brickDark).box([min(wide - 0.05, x), (iy + 0.5) * (h / rows), (q - 0.5) * 0.12], [wide / n / 2 - 0.014, h / rows / 2 - 0.014, 0.17], 0.02, (q - 0.5) * 0.08); // prettier-ignore
        }
      return { d, slot: kit.mover(m), extra: -1, wide, alongX };
    }
    if (d.kind === "gate") {
      for (let i = 0; i <= 9; i++) m.round(s.iron).pipe([[(i / 9) * wide, 0, 0], [(i / 9) * wide, h, 0], [(i / 9) * wide, h + 0.12, 0]], 0.022, 5); // prettier-ignore
      for (const y of [0.25, h * 0.45, h - 0.2])
        m.flat(s.iron).box([wide / 2, y, 0], [wide / 2, 0.035, 0.022], 0.006);
      return { d, slot: kit.mover(m), extra: -1, wide, alongX };
    }
    // Falling water, one sheet behind the other.
    const fall = kit.material({ baseColor: [0.02, 0.12, 0.11], roughness: 0.25, emissive: [0.06, 0.5, 0.42], opacity: 0.5, glow: kit.index("ripple") }); // prettier-ignore
    const sheet = (z: number, by: number): V3[][] =>
      Array.from({ length: 9 }, (_, iy) => Array.from({ length: 17 }, (__, ix): V3 => [(ix / 16) * wide, (1 - iy / 8) * h, z + sin(ix * 1.9 + by) * 0.035])); // prettier-ignore
    m.round(fall).grid(sheet(0.06, 0));
    m.round(fall).grid(sheet(-0.06, 2).map((r) => r.toReversed()));
    return { d, slot: kit.mover(m, 1, false), extra: -1, wide, alongX };
  });

  // Lifts: a platform of planks in an iron frame, with chains.
  const lifts = LIFTS.map((l) => {
    const r = regionOf(l.id).box!;
    const [w, dd] = [(r[2] - r[0]) / 2, (r[3] - r[1]) / 2];
    const m = new Model();
    const n = 9;
    for (let i = 0; i < n; i++) m.flat(s.timber).box([-w + ((i + 0.5) / n) * w * 2, -0.06, 0], [w / n - 0.012, 0.055, dd - 0.04], 0.012); // prettier-ignore
    for (const k of [-1, 1]) {
      m.flat(s.iron).box([0, -0.17, k * (dd - 0.12)], [w - 0.02, 0.08, 0.08], 0.01);
      m.flat(s.iron).box([k * (w - 0.12), -0.17, 0], [0.08, 0.08, dd - 0.02], 0.01);
      for (const q of [-1, 1]) m.round(s.iron).pipe([[k * (w - 0.16), 0, q * (dd - 0.16)], [k * (w - 0.16), 6, q * (dd - 0.16)], [k * (w - 0.16), 30, q * (dd - 0.16)]], 0.024, 5); // prettier-ignore
    }
    bell(m.round(s.bronze), [w - 0.35, 1.0, dd - 0.35], 0.26, 14);
    m.flat(s.timberDark).box([w - 0.35, 0.65, dd - 0.2], [0.05, 0.75, 0.05], 0.01);
    return { l, slot: kit.mover(m), x: (r[0] + r[2]) / 2, z: (r[1] + r[3]) / 2 };
  });
  // Bell pulls that call them.
  const post = new Model();
  post.flat(s.timberDark).box([0, 1.1, 0], [0.07, 1.1, 0.07], 0.015);
  post.flat(s.timberDark).box([0, 2.15, 0.16], [0.05, 0.05, 0.22], 0.01);
  bell(post.round(s.bronze), [0, 1.8, 0.3], 0.26, 14);
  post.round(s.rope).pipe(
    [
      [0.02, 1.86, 0.3],
      [0.03, 1.4, 0.31],
      [0.02, 0.95, 0.3],
    ],
    0.017,
    5,
  );
  post.round(s.cloth[0]!).pipe(
    [
      [0.02, 1.25, 0.305],
      [0.02, 1.02, 0.3],
    ],
    0.034,
    6,
  );
  const posts = kit.mover(post, LIFTS.length * 2);
  LIFTS.forEach((l, i) =>
    l.levers.forEach(([x, z], k) =>
      kit.put(posts + i * 2 + k, x, l.ends[k]!, z, i === 1 ? 1.57 : 0),
    ),
  );

  // Moulds: two halves of a flask of sand, clamped; open once something was taken.
  const [base, lid, gold] = [new Model(), new Model(), new Model()];
  base.flat(s.timber).box([0, 0.2, 0], [0.55, 0.2, 0.36], 0.025);
  for (const k of [-1, 1]) base.flat(s.iron).box([k * 0.4, 0.2, 0], [0.035, 0.215, 0.375], 0.01);
  base.round(s.pale).lathe(
    [
      [0.385, 0.27],
      [0.4, 0.2],
      [0.33, 0.14],
      [0.3, 0],
    ],
    16,
    [0, 0, 0],
    "y",
  );
  lid.flat(s.timber).box([0, 0.15, 0.36], [0.55, 0.15, 0.36], 0.025);
  for (const k of [-1, 1]) lid.flat(s.iron).box([k * 0.4, 0.15, 0.36], [0.035, 0.165, 0.375], 0.01);
  lid.round(s.bronze).lathe(
    [
      [0.29, 0.09],
      [0.31, 0.1],
      [0.38, 0.05],
      [0.4, 0],
    ],
    12,
    [0, 0, 0.36],
    "y",
  );
  gold.round(s.melt).lathe(
    [
      [0.408, 0.1],
      [0.41, 0],
    ],
    16,
    [0, 0, 0],
    "y",
  );
  const [bases, lids, golds] = [kit.mover(base, MOULDS.length), kit.mover(lid, MOULDS.length), kit.mover(gold, MOULDS.length, false)]; // prettier-ignore
  const lidOpen = new Float32Array(MOULDS.length);
  const wasTaken = MOULDS.map(() => false);

  // Name plates: a broken piece of a small bell, upright in the rubble.
  const plate = new Model();
  const shard = [
    curve(0.33, 0.02, 0),
    curve(0.31, 0.2, 0),
    curve(0.29, 0.45, 0),
    curve(0.25, 0.58, 0),
  ];
  plate.round(s.gold).grid(shard);
  plate
    .round(s.gold)
    .grid(shard.map((r) => r.map(([x, y, z]): V3 => [x * 0.94, y, z - 0.03])).toReversed());
  const plates = kit.mover(plate, NAMES.length);

  // Peal boards on two posts.
  const board = new Model();
  for (const k of [-1, 1])
    board.flat(s.timberDark).box([k * 0.52, 0.85, 0], [0.05, 0.85, 0.05], 0.012);
  board.flat(s.timber).box([0, 1.22, 0.03], [0.5, 0.36, 0.03], 0.012);
  board.flat(s.gold).box([0, 1.22, 0.05], [0.46, 0.325, 0.014], 0.008);
  board.flat(s.black).box([0, 1.22, 0.06], [0.44, 0.305, 0.014], 0.006);
  for (let i = 0; i < 6; i++) board.flat(s.gold).box([sin(i * 5) * 0.02, 1.42 - i * 0.075, 0.075], [0.3 + 0.08 * sin(i * 3.3), 0.012, 0.004], 0.002); // prettier-ignore
  board.flat(s.timberDark).box([0, 1.64, 0.02], [0.64, 0.04, 0.11], 0.014);
  const boards = kit.mover(board, BOARDS.length);
  BOARDS.forEach((b, i) => kit.put(boards + i, b.x, regionY(b.x, b.z), b.z, b.yaw ?? 0));

  // One's own bell, where one fell.
  const own = new Model();
  bell(own.round(s.bronze), [0, 0, 0], 0.95, 28);
  own.flat(s.timberDark).box([0, 1.32, 0], [0.62, 0.05, 0.06], 0.012);
  for (const k of [-1, 1])
    own.flat(s.timberDark).box([k * 0.58, 0.66, 0], [0.05, 0.68, 0.06], 0.012);
  own.round(s.iron).pipe(
    [
      [0, 0.92, 0],
      [0, 1.15, 0],
      [0, 1.3, 0],
    ],
    0.025,
    6,
  );
  own.round(s.melt).lathe(
    [
      [0.02, 0.3],
      [0.03, 0],
    ],
    12,
    [0, 0, 0],
    "y",
  );
  const knell = kit.mover(own);
  const knellLamp = lamp(0, -50, 0, [10, 5, 1.6], 7);

  // The First Bell, above the last floor.
  const first = new Model();
  bell(first.round(s.bronze), [0, -5.4, 0], 5.2, 56);
  first.flat(s.timberDark).box([0, 0, 0], [3.4, 0.35, 0.42], 0.06);
  for (const k of [-1, 1]) first.round(s.iron).lathe([[-0.3, 0.5], [-0.25, 0.6], [0.25, 0.6], [0.3, 0.5]], 14, [k * 1.2, 0, 0], "y"); // prettier-ignore
  const firstBell = kit.mover(first);
  const tongue = new Model();
  tongue.round(s.iron).lathe([[-5.3, 0], [-5.2, 0.24], [-4.9, 0.3], [-4.6, 0.2], [-4.2, 0.09], [-1, 0.07], [-0.9, 0]], 14, [0, 0, 0], "y"); // prettier-ignore
  const clapper = kit.mover(tongue);

  let swingBell = 1;
  return {
    lamps,
    update(w, alpha, dt, time) {
      const { p } = w;
      CRADLES.forEach((c, i) => {
        const there = !c.after || p.stilled.includes(c.after);
        const y = regionY(c.x, c.z);
        const burns = there && p.lit.includes(c.id);
        lit[i] = lerp(lit[i]!, Number(burns), 1 - Math.exp(-dt * 2.5));
        const k = lit[i]!;
        dim(glows[i]!.l, k);
        if (!there) {
          for (let j = 0; j < 3; j++) kit.hide(legs + i * 3 + j);
          for (const o of [rings, pots, hearths, fires, colds]) kit.hide(o + i);
          return;
        }
        for (let j = 0; j < 3; j++)
          kit.put(legs + i * 3 + j, c.x, y + 1.62, c.z, c.yaw + (j / 3) * TAU);
        kit.put(rings + i, c.x, y + 1.62, c.z);
        const swing = sin(time * 0.9 + i) * 0.03;
        if (k > 0.5) {
          kit.put(pots + i, c.x + swing, y + 0.72, c.z, 0, 0, swing);
          kit.hide(colds + i);
          kit.put(fires + i, c.x, y, c.z, 0, 0, 0, 1, 0.9 + 0.1 * sin(time * 5 + i));
        } else {
          kit.put(colds + i, c.x, y + 0.72, c.z);
          kit.hide(pots + i);
          kit.hide(fires + i);
        }
        kit.put(hearths + i, c.x, y, c.z, i);
      });
      doors.forEach(({ d, slot, alongX }, i) => {
        const o = w.open[i]!;
        const [x0, z0, x1, z1] = d.box;
        const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
        const yaw = alongX ? 0 : -Math.PI / 2;
        // Its left end, seen along it.
        const [sx, sz] = alongX ? [x0, cz] : [cx, z0];
        if (d.kind === "note") {
          const turn = smooth(o) * 1.62;
          const into = d.id === "great" || d.id === "sluice" ? 1 : -1;
          kit.put(slot, sx, d.y, sz, yaw + turn * into);
          const [ex, ez] = alongX ? [x1, cz] : [cx, z1];
          kit.put(slot + 1, ex, d.y, ez, yaw + Math.PI - turn * into);
          return;
        }
        if (d.kind === "latch") {
          kit.put(
            slot,
            sx,
            d.y,
            sz,
            yaw + smooth(o) * 1.75 * (d.side === "n" || d.side === "e" ? 1 : -1),
          );
          return;
        }
        if (d.kind === "hollow") {
          if (o >= 1) kit.hide(slot);
          else kit.put(slot, sx, d.y - o * 0.8, sz, yaw, o * 0.6, 0, 1, max(0.05, 1 - o));
          return;
        }
        if (d.kind === "gate") {
          kit.put(slot, sx, d.y + smooth(o) * (d.high - 0.15), sz, yaw);
          return;
        }
        // Water: open it is a rim of drops, closed a curtain.
        if (o > 0.98) kit.hide(slot);
        else kit.put(slot, sx, d.y + d.high * o, sz, yaw, 0, 0, 1, 1 - o);
      });
      lifts.forEach(({ slot, x, z }, i) => {
        const l = w.lifts[i]!;
        kit.put(slot, x, lerp(l.py, l.y, alpha), z);
      });
      MOULDS.forEach((m, i) => {
        const taken = p.taken.includes(m.id);
        if (taken && !wasTaken[i] && dt === 0) lidOpen[i] = 1;
        wasTaken[i] = taken;
        lidOpen[i] = min(1, max(0, lidOpen[i]! + (taken ? dt * 1.8 : -9)));
        const y = regionY(m.x, m.z);
        const yaw = m.yaw ?? 0;
        kit.put(bases + i, m.x, y, m.z, yaw);
        const o = smooth(lidOpen[i]!);
        kit.put(lids + i, m.x - sin(yaw) * 0.36, y + 0.4, m.z - cos(yaw) * 0.36, yaw, -o * 1.9);
        if (o > 0.02 && o < 0.99) kit.put(golds + i, m.x, y, m.z, yaw);
        else kit.hide(golds + i);
      });
      NAMES.forEach((n, i) => {
        if (p.names.includes(n.id)) kit.hide(plates + i);
        else kit.put(plates + i, n.x, regionY(n.x, n.z), n.z, i * 1.3, -0.2);
      });
      const { knell: k } = p;
      if (k && w.mode === "story") {
        const l = knellLamp.lamp as { x: number; y: number; z: number };
        kit.put(knell, k.x, k.y + 0.02, k.z, 0.6, sin(time * 1.6) * 0.02);
        [l.x, l.y, l.z] = [k.x, k.y + 0.9, k.z];
        dim(knellLamp, 1);
      } else {
        kit.hide(knell);
        dim(knellLamp, 0);
      }
      const rings1 = w.ending ? Number(w.ending !== "still") * 1.4 : Number(!p.stilled.includes("ashlar") || w.mode !== "story"); // prettier-ignore
      swingBell += (rings1 - swingBell) * (1 - Math.exp(-dt * 0.35));
      const a = sin(time * 1.15) * 0.32 * swingBell;
      kit.put(firstBell, 36, 47.4, -256, 0, a);
      kit.put(clapper, 36, 47.4, -256, 0, a * 0.55 - sin(time * 1.15 - 0.6) * 0.2 * swingBell);
    },
  };
}
/** A bell in half relief: rows of a grid. */
function relief(x: number, y: number, z: number, size: number, out: number): V3[][] {
  const rows = [
    [0, 0.5],
    [0.05, 0.5],
    [0.16, 0.42],
    [0.42, 0.32],
    [0.7, 0.27],
    [0.85, 0.2],
    [0.9, 0],
  ].map(([h, r]) =>
    Array.from({ length: 9 }, (_, i): V3 => {
      const a = (i / 8 - 0.5) * Math.PI;
      return [x + sin(a) * r! * size * out, y + h! * size, z + cos(a) * r! * size * 0.35 * out];
    }),
  );
  return rows;
}
