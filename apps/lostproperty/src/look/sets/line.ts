/** The train of thought and where it goes: sleeping car, engine, the shore of Forgood, and the lamp at its end. */
import type { V3 } from "@vektor/shell";
import { Chance } from "../../core/chance";
import { Model } from "../kit";
import { chair, dial, hanging, heap, sign, suitcase, table } from "../shapes";
import type { Set } from "../stage";
import { mitten, sheet } from "./office";
import { rug, stageLight } from "./town";

/** Hills, telegraph poles and somebody's lit window go by. `far` is how deep the view is. */
function passing(s: Set, x0: number, x1: number, z: number, y: number, speed = 5): void {
  const { kit } = s;
  const c = new Chance(8);
  const w = x1 - x0;
  const strip = (
    deep: number,
    high: number,
    hex: number,
    share: number,
    more: (m: Model) => void,
  ): void => {
    const m = new Model();
    const top = Array.from({ length: 25 }, (_, i) => [(i / 24) * w, high * (0.6 + 0.4 * Math.sin((i / 24) * Math.PI * 4 + deep))] as const); // prettier-ignore
    m.cut(
      kit.of("snow", hex),
      0,
      0,
      0,
      [[0, -3], [w, -3], ...top.toReversed()].toReversed() as [number, number][],
      0.1,
    );
    more(m);
    const slots = [kit.mover(m, false), kit.mover(m, false)];
    s.tick(({ time }) => {
      const at = (time * speed * share) % w;
      slots.forEach((slot, i) => kit.put(slot, x0 - at + i * w, y, z - deep));
    });
  };
  strip(6, 1.5, 0x5a70a8, 0.18, () => {});
  strip(4, 0.9, 0x7a92c8, 0.4, (m) => {
    for (let i = 0; i < 9; i++) {
      const x = 0.4 + (i / 9) * w;
      m.cut(kit.of("leaf", 0x24483f), x, 0.1, 0.2, [[-0.4, 0], [0.4, 0], [0, 1.3 + c.next() * 0.8]], 0.05); // prettier-ignore
    }
    m.box(kit.of("plaster", 0x8a6a5a), w * 0.4, 0.3, 0.2, 0.9, 0.6, 0.2).cut(kit.of("snow", 0xffffff), w * 0.4, 0.9, 0.2, [[-0.55, 0], [0.55, 0], [0, 0.45]], 0.3).box(kit.glow(0xffb850, 3), w * 0.4 + 0.2, 0.45, 0.32, 0.2, 0.25, 0.03); // prettier-ignore
  });
  strip(2, 0.25, 0xb0c4ec, 1, (m) => {
    for (let i = 0; i < 2; i++) m.post(kit.of("wood", 0x3a2a24), (i + 0.5) * (w / 2), 0, 0, 0.05, 3.4).box(kit.of("wood", 0x3a2a24), (i + 0.5) * (w / 2), 3, 0, 0.9, 0.07, 0.07); // prettier-ignore
  });
}

const arch = (z: number): V3 => {
  const t = (z + 2.5) / 4.4;
  return [0, 3.05 + 0.62 * Math.sin(t * Math.PI), z];
};
/** On a circle around the middle. */
const p = (q: number, r: number, y: number): V3 => [Math.sin(q) * r, y, Math.cos(q) * r];
export function sleeper(s: Set): void {
  const { kit, m } = s;
  s.air({ sun: [0.2, 0.6, 0.6], sunHex: 0x88a8ff, sunPower: 0.4, sky: 0.45, ambient: 0x8088b8, ambientPower: 0.32, fog: 0x141a30, exposure: 1.12 }); // prettier-ignore
  const wood = kit.of("wood", 0x8a4a2c);
  const dark = kit.of("wood", 0x54301f);
  const gold = kit.brass(0xe0ac48, 0.35);
  const plush = kit.of("cloth", 0x2f6a78);
  const cream = kit.of("wood", 0xe8d8b8);
  // The carriage, cut open towards us, and what rolls under it.
  m.box(kit.of("cloth", 0x8a2f3a), 0, -0.1, -0.2, 14.4, 0.1, 4.6).box(gold, 0, -0.16, 2.12, 14.6, 0.16, 0.08, 0.02).box(kit.of("metal", 0x2a3f7a), 0, -0.75, 2.1, 14.8, 0.6, 0.12, 0.03); // prettier-ignore
  const windows = [-4.4, -1.9, 1.35, 3.4];
  // The wall behind with its windows: between them wood, above them the nets.
  let x = -7;
  const panel = (a: number, b: number): void => {
    m.box(wood, (a + b) / 2, 1.05, -2.5, b - a, 1.75, 0.1);
  };
  for (const at of windows) {
    panel(x, at - 0.6);
    x = at + 0.6;
    for (const a of [-1, 1]) m.box(gold, at + a * 0.6, 1.02, -2.44, 0.07, 1.42, 0.08, 0.02);
    m.box(gold, at, 1.0, -2.44, 1.26, 0.07, 0.1, 0.02).box(gold, at, 2.4, -2.44, 1.26, 0.07, 0.08, 0.02).box(wood, at, 2.44, -2.5, 1.2, 0.36, 0.1); // prettier-ignore
    for (const a of [-1, 1]) m.sheet(kit.of("cloth", 0xc88a3a), Array.from({ length: 4 }, (__, i) => Array.from({ length: 6 }, (_, k): V3 => [at + a * (0.58 - k * 0.045), 2.42 - i * 0.45, -2.38 + 0.03 * Math.sin(k * 2.5)]))); // prettier-ignore
  }
  panel(x, 4.95);
  m.box(cream, -1, 0, -2.5, 12, 1.05, 0.12)
    .box(dark, 0, 1.0, -2.42, 10, 0.06, 0.1, 0.02)
    .box(wood, 0, 2.8, -2.5, 14.2, 0.5, 0.12);
  passing(s, -9, 9, -3, 0.9);
  // The roof bends over it.
  m.sheet(cream, [-7.1, 7.1].map((px) => Array.from({ length: 10 }, (_, i): V3 => [px, arch(-2.5 + i * 0.36)[1], -2.5 + i * 0.36]))); // prettier-ignore
  for (const px of [-5.4, -3.2, -0.6, 2.6, 4.7]) m.pipe(gold, Array.from({ length: 10 }, (_, i): V3 => [px, arch(-2.45 + i * 0.36)[1] - 0.04, -2.45 + i * 0.36]), 0.035, 6); // prettier-ignore
  // Two berths left, one above the other; seats in the middle and on the right.
  m.box(plush, -4.4, 0.3, -1.85, 2.4, 0.2, 1.1, 0.07).box(wood, -4.4, 0, -1.85, 2.3, 0.3, 1).box(wood, -4.4, 1.52, -1.95, 2.4, 0.1, 1.05, 0.02).box(kit.of("cloth", 0xf0e8d8), -4.4, 1.62, -1.95, 2.3, 0.14, 0.95, 0.05).ball(kit.of("cloth", 0xfaf6ee), -5.2, 1.86, -1.95, 0.32, [1, 0.45, 1], 12); // prettier-ignore
  for (const a of [-5.6, -3.2])
    m.box(dark, a, 0, -1.42, 0.09, 3.1, 0.09, 0.02).box(dark, a, 0, -1.95, 0.06, 2.4, 1.05);
  for (let i = 0; i < 5; i++)
    m.pipe(
      gold,
      [
        [-3.45, 0.35 + i * 0.27, -1.35],
        [-3.1, 0.35 + i * 0.27, -1.35],
      ],
      0.018,
      5,
    );
  m.box(plush, 0.6, 0.62, -1.75, 3.4, 0.16, 1.1, 0.07).box(plush, 0.6, 0.78, -2.32, 3.4, 0.75, 0.14, 0.06).box(plush, 3.9, 0.3, -2.0, 1.6, 0.2, 0.9, 0.07).box(plush, 3.9, 0.5, -2.36, 1.6, 0.9, 0.12, 0.05).box(wood, 3.9, 0, -2.0, 1.5, 0.3, 0.8); // prettier-ignore
  for (const a of [-1.05, 2.25]) m.box(wood, a, 0, -1.75, 0.09, 0.95, 1.1, 0.02);
  // What is under it.
  const [tx, , tz] = s.at("trunk");
  const base = new Model().box(kit.of("cloth", 0x5a3a7a), 0, 0, 0, 1.25, 0.36, 0.72, 0.03);
  for (const a of [-0.45, 0.45]) base.box(gold, a, 0, 0, 0.08, 0.37, 0.75, 0.01);
  s.part(new Model().add(base, 0, 0, 0).box(kit.of("cloth", 0x5a3a7a), 0, 0.36, 0, 1.29, 0.14, 0.76, 0.05).box(gold, 0, 0.32, 0.38, 0.13, 0.13, 0.03, 0.01), tx, 0, tz, (n) => !n.fact("openmind.taken")); // prettier-ignore
  s.part(new Model().add(base, 0, 0, 0).add(new Model().box(kit.of("cloth", 0x5a3a7a), 0, 0, 0, 1.29, 0.12, 0.7, 0.05), 0, 0.4, -0.35, 0, 1, -1.3), tx, 0, tz, (n) => n.fact("openmind.taken")); // prettier-ignore
  // Nets for luggage and for what has nodded off in them.
  const mesh = kit.plain(0xc8a878, 0.9);
  for (const a of [-1.9, 1.35, 3.4]) {
    m.pipe(
      gold,
      [
        [a - 0.85, 2.72, -2.4],
        [a - 0.85, 2.62, -1.75],
        [a + 0.85, 2.62, -1.75],
        [a + 0.85, 2.72, -2.4],
      ],
      0.022,
      6,
    );
    for (let i = 0; i < 9; i++) m.pipe(mesh, [[a - 0.8 + i * 0.2, 2.68, -2.4], [a - 0.8 + i * 0.2, 2.5, -2.05], [a - 0.8 + i * 0.2, 2.62, -1.76]], 0.007, 4); // prettier-ignore
  }
  m.add(suitcase(kit, 0.8, 0.36, 0.45, 0x8a5a3a), -1.8, 2.52, -2.1).add(suitcase(kit, 0.55, 0.3, 0.4, 0x3f6a8a), 1.1, 2.52, -2.1, 0.2); // prettier-ignore
  const [jx, jy, jz] = s.at("tiredjoke");
  const loud = kit.plain(0xe0a030, 0.5);
  const joke = kit.mover(new Model().ball(loud, 0, 0, 0, 0.2, [1.2, 0.8, 0.9], 14).turned(kit.plain(0xff5a8a, 0.5), -0.2, 0.05, 0.02, [[0, 0.14], [0.26, 0.02]], 10).ball(kit.plain(0xf4ecd8, 0.4), 0.06, -0.02, 0.13, 0.07, [1.2, 0.5, 0.6], 8)); // prettier-ignore
  s.tick(({ time, fact }) => {
    if (fact("tired.taken")) kit.hide(joke);
    else kit.put(joke, jx, jy + 0.35, jz - 0.1, 0, 0, -0.15, 1, 1 + 0.07 * Math.sin(time * 1.7), 1);
  });
  // The cord, the ends of the carriage.
  const [cx, cy] = s.at("cord");
  m.pipe(kit.plain(0xc8322a, 0.6), [[cx, 3, -2.35], [cx, cy, -2.35]], 0.012, 5).turned(kit.of("cloth", 0xc8322a), cx, cy - 0.14, -2.35, [[0, 0.055], [0.12, 0.03], [0.15, 0.01]], 10).box(kit.of("metal", 0xc8322a), cx, 2.85, -2.41, 0.26, 0.2, 0.05, 0.02); // prettier-ignore
  for (const [ex, a] of [
    [-7.05, 1],
    [7.05, -1],
  ] as const) {
    m.box(wood, ex, 0, -1.85, 0.12, 3.1, 1.4)
      .box(wood, ex, 0, 1.4, 0.12, 3.1, 1.5)
      .box(wood, ex, 2.5, -0.2, 0.12, 0.7, 2);
    m.box(gold, ex + a * 0.05, 0, -1.12, 0.1, 2.55, 0.1, 0.02).box(gold, ex + a * 0.05, 0, 0.72, 0.1, 2.55, 0.1, 0.02).box(gold, ex + a * 0.05, 2.5, -0.2, 0.1, 0.1, 1.9, 0.02); // prettier-ignore
  }
  m.box(wood, -7.05, 0, -0.2, 0.08, 1.1, 1.8).box(kit.glow(0x2f4a88, 1), -7.12, 1.1, -0.2, 0.03, 1.4, 1.8).box(gold, -7, 1.08, -0.2, 0.1, 0.06, 1.8).box(gold, -7, 1.1, -0.2, 0.05, 1.4, 0.05); // prettier-ignore
  m.box(kit.glow(0xff9a48, 1), 7.35, 0, -0.2, 0.03, 2.5, 1.8);
  // The door to get out by.
  m.box(kit.of("wood", 0xa83a34), 5.7, 0, -2.5, 1.2, 2.55, 0.1, 0.02).box(kit.glow(0x4a6ab0, 1), 5.7, 1.35, -2.43, 0.75, 0.85, 0.03).box(gold, 5.7, 1.3, -2.42, 0.85, 0.06, 0.06).ball(gold, 5.24, 1.1, -2.4, 0.05).box(wood, 6.65, 0, -2.5, 0.75, 2.9, 0.1).box(wood, 5.02, 0, -2.5, 0.14, 2.9, 0.1).box(wood, 5.7, 2.55, -2.5, 1.3, 0.3, 0.1); // prettier-ignore
  kit.board(
    kit.painted(384, 64, sign(["PLEASE THINK QUIETLY"], "#f6e2b0", "#5a2418", "#d9a648")),
    0.7,
    2.98,
    -2.42,
    2.2,
    0.28,
  );
  m.box(kit.of("cloth", 0xb8453a), 0, 0, 0.9, 13.8, 0.015, 1).box(gold, 0, 0, 0.42, 13.8, 0.018, 0.05).box(gold, 0, 0, 1.38, 13.8, 0.018, 0.05); // prettier-ignore
  // Light: lamps that can be put out, and what is left then.
  const lamps = [-3.2, 0, 3.0].map((lx) => {
    m.pipe(
      gold,
      [
        [lx, 3.6, -0.6],
        [lx, 3.12, -0.6],
      ],
      0.02,
      5,
    ).turned(
      gold,
      lx,
      3.02,
      -0.6,
      [
        [0, 0.17],
        [0.1, 0.1],
        [0.14, 0.02],
      ],
      14,
    );
    return { on: kit.mover(new Model().ball(kit.glow(0xffc878, 6), 0, 0, 0, 0.12)), off: kit.mover(new Model().ball(kit.plain(0x5a5a68, 0.3), 0, 0, 0, 0.12)), shine: s.light({ at: [lx, 2.75, -0.4], hex: 0xffb868, power: 26, range: 7 }), x: lx }; // prettier-ignore
  });
  const day = s.light({ at: [-3, 6.5, 8], to: [0, 0.6, -1.2], hex: 0xffe0c0, power: 360, range: 26, wide: 0.7, shadow: true, dry: true }); // prettier-ignore
  const moon = s.light({
    at: [2, 6, 7],
    to: [0.4, 0.6, -1.2],
    hex: 0x8aa8ff,
    power: 430,
    range: 24,
    wide: 0.7,
    dry: true,
  });
  const idea = s.light({ at: [3.9, 1.8, -0.9], hex: 0xffe070, power: 46, range: 9 });
  const bulb = s.light({ at: [-4.3, 2.5, -1], hex: 0xfff0b0, power: 26, range: 6 });
  let bright = -1;
  s.tick(({ fact, dt, time }) => {
    const want = fact("dark") ? 0 : 1;
    bright = bright < 0 ? want : bright + (want - bright) * Math.min(1, dt * 5);
    for (const l of lamps) {
      const sw = 0.03 * Math.sin(time * 2.1 + l.x);
      kit.put(want ? l.on : l.off, l.x + sw, 2.98, -0.6);
      kit.hide(want ? l.off : l.on);
      l.shine(bright);
    }
    day(0.12 + bright * 0.88);
    moon(1 - bright * 0.8);
    idea(fact("lit") ? 1 + 0.06 * Math.sin(time * 6) : 0);
    bulb(fact("dark") && !fact("lit") ? 1 : 0.12);
  });
}

export function cab(s: Set): void {
  const { kit, m } = s;
  s.air({ sun: [0.2, 0.6, 0.6], sunHex: 0x88a8ff, sunPower: 0.5, sky: 0.5, ambient: 0x7a84b0, ambientPower: 0.32, fog: 0x141a30, exposure: 1.12 }); // prettier-ignore
  const iron = kit.of("metal", 0x3b424e);
  const green = kit.of("metal", 0x2f6a58);
  const brass = kit.brass();
  const copper = kit.brass(0xd8804a, 0.28);
  const wood = kit.of("wood", 0x9a5a34);
  m.box(kit.of("planks", 0x8a5a3a), 0.2, -0.2, 0.2, 8.6, 0.2, 4.6).box(green, 0.2, -0.9, 2.5, 8.8, 0.8, 0.14, 0.03).box(brass, 0.2, -0.14, 2.58, 8.8, 0.08, 0.06, 0.02); // prettier-ignore
  passing(s, -11, 11, -3.4, 0.4, 7);
  // The wall in front of us, with two windows ahead.
  m.box(green, 0.2, 0, -2.6, 8.6, 1.6, 0.14)
    .box(green, 0.2, 3.2, -2.6, 8.6, 0.7, 0.14)
    .box(green, 0.3, 1.6, -2.6, 2.2, 1.6, 0.14);
  for (const [a, b] of [
    [-4, 0.3],
    [4.35, 0.3],
    [2.95, 0.12],
  ] as const)
    m.box(green, a, 1.6, -2.6, b, 1.6, 0.14);
  for (const a of [-2.3, 2.1, 3.6]) {
    const w = a < 0 ? 2.7 : 1.15;
    m.box(brass, a, 1.55, -2.52, w + 0.1, 0.08, 0.08, 0.02).box(
      brass,
      a,
      3.17,
      -2.52,
      w + 0.1,
      0.08,
      0.08,
      0.02,
    );
    for (const b of [-1, 1]) m.box(brass, a + (b * w) / 2, 1.55, -2.52, 0.08, 1.65, 0.08, 0.02);
  }
  m.sheet(
    iron,
    [-4.2, 4.6].map((x) =>
      Array.from({ length: 9 }, (_, i): V3 => [
        x,
        3.85 + 0.4 * Math.sin((i / 8) * Math.PI),
        -2.6 + i * 0.4,
      ]),
    ),
  );
  for (const x of [-4.1, 4.5]) m.box(green, x, 0, -1.7, 0.12, 1.3, 1.9).box(green, x, 1.3, -2.3, 0.12, 2.6, 0.6).post(brass, x, 0, 0.6, 0.035, 3.8); // prettier-ignore
  // The boiler's back: firebox, gauges, wheels, pipes, more than any mind needs.
  const [fx, fy] = s.at("firebox");
  m.disc(iron, fx, 1.85, -2.1, 1.28, 0.8, 34)
    .disc(copper, fx, 1.85, -1.72, 1.28, 0.06, 34, 1.18)
    .box(iron, fx, 0, -2.1, 1.9, 1.4, 0.8, 0.05);
  for (let i = 0; i < 22; i++)
    m.ball(
      brass,
      fx + Math.sin(i * 0.2856) * 1.1,
      1.85 + Math.cos(i * 0.2856) * 1.1,
      -1.7,
      0.028,
      [1, 1, 0.6],
      6,
    );
  m.box(copper, fx, fy - 0.42, -1.69, 1.05, 0.84, 0.06, 0.03).box(
    kit.plain(0x140a08, 1),
    fx,
    fy - 0.33,
    -1.67,
    0.84,
    0.64,
    0.04,
  );
  const flames = Array.from({ length: 5 }, (_, i) => kit.mover(new Model().turned(kit.glow([0xff7a20, 0xffb030, 0xff5a18][i % 3]!, 8), 0, 0, 0, [[0, 0.02], [0.1, 0.11], [0.3, 0.07], [0.52, 0.005]], 8), false)); // prettier-ignore
  const flap = kit.mover(
    new Model().box(iron, 0.22, -0.34, 0, 0.44, 0.68, 0.05, 0.02).ball(brass, 0.36, 0, 0.05, 0.04),
  );
  const flap2 = kit.mover(
    new Model()
      .box(iron, -0.22, -0.34, 0, 0.44, 0.68, 0.05, 0.02)
      .ball(brass, -0.36, 0, 0.05, 0.04),
  );
  const fire = s.light({ at: [fx, fy, -0.9], hex: 0xff8430, power: 34, range: 7 });
  s.tick(({ time }) => {
    flames.forEach((slot, i) => kit.put(slot, fx - 0.3 + i * 0.15, fy - 0.32, -1.62, 0, 0, 0.1 * Math.sin(time * 7 + i), 1, 0.85 + 0.3 * Math.sin(time * 11 + i * 1.9), 0.5)); // prettier-ignore
    kit.put(flap, fx - 0.46, fy, -1.6, -2.2 + 0.05 * Math.sin(time * 9));
    kit.put(flap2, fx + 0.46, fy, -1.6, 2.2 + 0.05 * Math.sin(time * 8));
    fire(0.9 + 0.12 * Math.sin(time * 10) + 0.08 * Math.sin(time * 23));
  });
  for (const [a, b, r, t] of [
    [-0.55, 2.35, 0.24, 2],
    [0.1, 2.6, 0.28, 8],
    [0.72, 2.3, 0.22, 5],
  ] as const) {
    m.disc(brass, a, b, -1.62, r, 0.12, 24);
    kit.board(kit.painted(128, 128, (c, w, h) => {
      c.fillStyle = "#f7ecd2";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#2a2430";
      c.lineWidth = 3;
      for (let i = 0; i < 11; i++) {
        const q = 2.4 + i * 0.47;
        c.beginPath();
        c.moveTo(64 + Math.cos(q) * 40, 64 + Math.sin(q) * 40);
        c.lineTo(64 + Math.cos(q) * 52, 64 + Math.sin(q) * 52);
        c.stroke();
      }
      c.strokeStyle = "#c8322a";
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(64, 64);
      c.lineTo(64 + Math.cos(2.4 + t * 0.47) * 42, 64 + Math.sin(2.4 + t * 0.47) * 42);
      c.stroke();
    }), a, b, -1.55, r * 1.7, r * 1.7, 0, 0, true); // prettier-ignore
  }
  m.pipe(copper, [[-1.2, 1.5, -1.9], [-1.5, 1.5, -1.8], [-1.5, 3.0, -2], [-0.9, 3.5, -2.1]], 0.06, 9).pipe(copper, [[1.3, 2.4, -1.9], [1.7, 2.6, -1.9], [1.7, 3.6, -2.1]], 0.05, 9).pipe(brass, [[-0.7, 0.5, -1.66], [-1.25, 0.5, -1.5], [-1.25, 0.02, -1.4]], 0.04, 8); // prettier-ignore
  for (const [a, b, r] of [[-0.95, 1.55, 0.17], [0.95, 1.6, 0.2]] as const) m.ring(kit.plain(0xc8322a, 0.4), a, b, -1.52, r, 0.024, 18).pipe(kit.plain(0xc8322a, 0.4), [[a - r, b, -1.52], [a + r, b, -1.52]], 0.015, 5).pipe(kit.plain(0xc8322a, 0.4), [[a, b - r, -1.52], [a, b + r, -1.52]], 0.015, 5); // prettier-ignore
  // The wheel the mind holds on to, and the lever it does not look at.
  const helm = kit.mover(new Model().ring(wood, 0, 0, 0, 0.42, 0.04, 26).pipe(wood, [[-0.42, 0, 0], [0.42, 0, 0]], 0.025, 6).pipe(wood, [[0, -0.42, 0], [0, 0.42, 0]], 0.025, 6).ball(brass, 0, 0, 0.02, 0.09)); // prettier-ignore
  m.box(iron, -2.45, 0, -2.2, 0.3, 1.25, 0.3, 0.04);
  const [lx, , lz] = s.at("lever");
  m.box(iron, lx, 0, lz, 0.55, 0.3, 0.6, 0.04).box(brass, lx, 0.3, lz, 0.4, 0.04, 0.5, 0.01);
  const lever = kit.mover(new Model().pipe(kit.brass(0xb0bcc4, 0.3), [[0, 0, 0], [0, 1.25, 0]], 0.03, 8).pipe(kit.plain(0xc8322a, 0.4), [[0, 1.05, 0], [0, 1.35, 0]], 0.055, 9)); // prettier-ignore
  let over = -1;
  s.tick(({ time, fact, dt }) => {
    const want = fact("branch") ? 1 : 0;
    over = over < 0 ? want : over + (want - over) * Math.min(1, dt * 4);
    kit.put(
      helm,
      -2.45,
      1.4,
      -1.95,
      0.0,
      -0.35,
      fact("branch") ? 0.5 * Math.sin(time * 0.8) : 0.015 * Math.sin(time * 13),
    );
    kit.put(lever, lx, 0.28, lz, 0, 0, 0.42 - over * 0.84);
  });
  const signal = (text: string, when: (on: boolean) => boolean): void => {
    s.part(sheet(s, [text], 1.0, 0.24, "#fff0c0", "#2a3a4a"), -2.3, 3.44, -2.48, (n) =>
      when(n.fact("branch")),
    );
  };
  signal("STRAIGHT ON", (b) => !b);
  signal("FORGOOD", (b) => b);
  // The crate in the tender: food for thought. And coal, and a shovel.
  const [cx, , cz] = s.at("food");
  const crate = kit.of("planks", 0xb8884e);
  m.box(crate, cx, 0, cz, 1.25, 0.55, 0.95, 0.02);
  for (const a of [-1, 1]) m.box(wood, cx + a * 0.5, 0, cz + 0.49, 0.1, 0.56, 0.03);
  for (const [i, hex] of [0xc8322a, 0xe0a030, 0x7a9a3a, 0xc87a34, 0x8a4a8a, 0xe8d8a0].entries()) m.ball(kit.plain(hex, 0.5), cx - 0.42 + (i % 3) * 0.4, 0.6, cz - 0.2 + Math.floor(i / 3) * 0.38, 0.17, [1, 0.85, 1], 12); // prettier-ignore
  m.pipe(
    kit.of("sand", 0xd89a4a),
    [
      [cx - 0.3, 0.62, cz + 0.2],
      [cx + 0.25, 0.86, cz - 0.1],
    ],
    0.08,
    9,
  );
  kit.board(
    kit.painted(256, 80, sign(["FOR THOUGHT"], "#3a2418", "#e8cc98")),
    cx,
    0.28,
    cz + 0.52,
    0.7,
    0.22,
  );
  const c = new Chance(5);
  for (let i = 0; i < 36; i++) m.ball(kit.plain(0x1c1a22, 0.35), 3.2 + c.next() * 1.1, 0.12 + c.next() * 0.5, -1.7 + c.next() * 0.8, 0.12 + c.next() * 0.1, [1, 0.8, 1], 5); // prettier-ignore
  m.add(new Model().pipe(wood, [[0, 0, 0], [0, 1.3, 0]], 0.022, 6).box(iron, 0, -0.34, 0, 0.3, 0.38, 0.04, 0.02), 2.75, 0.4, -2.1, 0, 1, -0.2, 0.1); // prettier-ignore
  s.tick(({ dt }) => {
    if (Math.random() < dt * 2.2) s.puff(1.75, 3.6, -2, -1.2, 0.3, 0.5, 1);
  });
  m.add(hanging(kit, 0xc8433a, 1, 0.8), 1.3, 3.2, 0);
  s.light({ at: [1.3, 3, 0.1], hex: 0xffb868, power: 20, range: 6 });
  stageLight(s, 0xd8dcff, 300, [-3, 6, 7]);
}

export function forgood(s: Set): void {
  const { kit, m } = s;
  // Pale, wide and quiet: neither evening nor morning.
  s.air({ sun: [-0.75, 0.55, 0.5], sunHex: 0xffd8b4, sunPower: 4.8, sky: 1.8, ambient: 0xc8c8f0, ambientPower: 0.5, fog: 0xf0d0d0, fogDensity: 0.004, night: 0, exposure: 1.15, clouds: 0.5 }); // prettier-ignore
  const sand = kit.of("sand", 0xe0cdb8);
  const wood = kit.of("wood", 0xa88a74);
  const brass = kit.brass();
  m.box(sand, 0, -0.4, 1, 60, 0.4, 14);
  heap(m, sand, -9.5, -0.3, -5, 9, 1.3, 5, 3);
  heap(m, sand, 11, -0.4, -6, 10, 1.2, 5, 5);
  heap(m, sand, 0, -0.2, 6.2, 16, 0.5, 2, 7);
  // A sea without waves, and what floats on it.
  m.box(kit.plain(0x8aa8b8, 0.08, { metallic: 0.2 }), 0, -0.34, -26, 120, 0.3, 40.4);
  m.box(kit.plain(0xb8ccd4, 0.2), 0, -0.05, -5.95, 60, 0.03, 0.35);
  const float = (model: Model, x: number, z: number, n: number): void => {
    const slot = kit.mover(model);
    s.tick(({ time }) => kit.put(slot, x + 0.2 * Math.sin(time * 0.12 + n), -0.05 + 0.03 * Math.sin(time * 0.9 + n), z, n + 0.2 * Math.sin(time * 0.2 + n), 0.05 * Math.sin(time * 0.8 + n), 0)); // prettier-ignore
  };
  float(new Model().turned(kit.of("sand", 0xe8c870), 0, 0, 0, [[0, 0.01], [0, 0.34], [0.03, 0.34], [0.05, 0.18], [0.17, 0.16], [0.18, 0.01]], 18).turned(kit.of("cloth", 0xc8433a), 0, 0.05, 0, [[0, 0.19], [0.05, 0.185]], 18), 0.4, -7.4, 1); // prettier-ignore
  float(new Model().box(kit.of("paper", 0x8ab0d8), 0, 0, 0, 1.0, 0.012, 0.7).box(kit.plain(0xf4f8ff, 0.8), 0, 0.012, 0, 0.6, 0.004, 0.04).box(kit.plain(0xf4f8ff, 0.8), 0, 0.012, 0.12, 0.4, 0.004, 0.03), 2.3, -9, 2); // prettier-ignore
  float(new Model().ball(kit.plain(0xc8433a, 0.5), 0, 0.08, 0, 0.24, [1, 1, 1], 14), -2.2, -8.6, 4);
  float(new Model().pipe(kit.plain(0x23202a, 0.5), [[0, 0, 0], [0, 0.55, 0], [0.22, 0.45, 0]], 0.02, 5).ball(kit.plain(0x23202a, 0.5), -0.07, 0.02, 0, 0.09, [1, 0.7, 1], 9), -4.6, -10.4, 0.4); // prettier-ignore
  float(
    new Model()
      .box(kit.of("wood", 0x8a5a3a), 0, -0.02, 0, 0.7, 0.05, 0.7)
      .box(kit.of("wood", 0x8a5a3a), 0, 0.03, -0.32, 0.7, 0.8, 0.05),
    6,
    -12,
    0.7,
  );
  // The hill of single gloves.
  const [gx, , gz] = s.at("gloves2");
  const c = new Chance(6);
  const wool = [0xc8433a, 0x3f8a7a, 0xe0a030, 0x4a6a9a, 0xe8d8c0, 0x8a4a7a, 0x7a9a4a, 0xd87a5a];
  heap(m, kit.of("cloth", 0x9a6a5a), gx, -0.05, gz, 3.0, 2.0, 2.4, 6);
  const pairs = wool.map((hex) => mitten(s, hex));
  for (let i = 0; i < 120; i++) {
    const a = c.next() * 6.2832;
    const r = Math.sqrt(c.next());
    const h = 2.0 * (1 - r * r) + 0.03;
    m.add(
      pairs[i % 8]!,
      gx + Math.sin(a) * r * 1.6,
      h * 0.98,
      gz + Math.cos(a) * r * 1.35,
      c.next() * 6,
      1.25,
      -0.9 + c.next(),
      c.next() * 6,
    );
  }
  // A tree on which keys grow.
  const [kx, , kz] = s.at("keys");
  const bark = kit.of("wood", 0x7a6458);
  m.pipe(
    bark,
    [
      [kx, -0.1, kz],
      [kx + 0.1, 0.9, kz],
      [kx - 0.05, 1.7, kz],
    ],
    0.15,
    10,
  );
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const [ex, ey, ez] = [kx + Math.sin(a) * 1.15, 2.5 + (i % 4) * 0.32, kz + Math.cos(a) * 0.8];
    m.pipe(
      bark,
      [
        [kx - 0.03, 1.4 + (i % 3) * 0.15, kz],
        [(kx + ex) / 2, (1.6 + ey) / 2 + 0.25, (kz + ez) / 2],
        [ex, ey, ez],
      ],
      0.045,
      7,
    );
    for (let k = 0; k < 5; k++) {
      const t = 0.45 + k * 0.14;
      const [x, y, z] = [kx + (ex - kx) * t, 1.75 + (ey - 1.6) * t, kz + (ez - kz) * t];
      const metal = [brass, kit.brass(0xb8c4cc, 0.3), kit.brass(0xd8804a, 0.35)][(i + k) % 3]!;
      m.pipe(kit.plain(0xc8322a, 0.8), [[x, y + 0.1, z], [x, y - 0.12, z]], 0.007, 4).ring(metal, x, y - 0.19, z, 0.06, 0.016, 12).box(metal, x, y - 0.46, z, 0.025, 0.22, 0.02).box(metal, x + 0.035, y - 0.45, z, 0.06, 0.03, 0.02).box(metal, x + 0.03, y - 0.39, z, 0.045, 0.03, 0.02); // prettier-ignore
    }
  }
  // The roundabout: THE GOOD OLD DAYS.
  const [rx, , rz] = s.at("carousel");
  const red = kit.of("wood", 0xc8433a);
  const cream = kit.of("wood", 0xf4e4c4);
  m.turned(red, rx, 0, rz, [[0, 0.01], [0, 2.15], [0.26, 2.15], [0.27, 0.01]], 34).turned(brass, rx, 0.2, rz, [[0, 2.1], [0, 2.19], [0.07, 2.19], [0.07, 2.1]], 34).turned(cream, rx, 0.26, rz, [[0, 0.62], [2.4, 0.5], [2.9, 0.75]], 16); // prettier-ignore
  const top = new Model();
  for (let i = 0; i < 16; i++) {
    const [a, b] = [(i / 16) * 6.2832, ((i + 1) / 16) * 6.2832];
    const mat = i % 2 ? red : cream;
    const f = top.flat(mat);
    f.face(
      [p(a, 2.3, 0), p(b, 2.3, 0), p(b, 0.12, 1.15), p(a, 0.12, 1.15)],
      [Math.sin(a + 0.2), 1, Math.cos(a + 0.2)],
    );
    f.face(
      [p(a, 2.32, -0.42), p(b, 2.32, -0.42), p(b, 2.32, 0), p(a, 2.32, 0)],
      [Math.sin(a + 0.2), 0, Math.cos(a + 0.2)],
    );
    f.face(
      [p(b, 2.28, -0.42), p(a, 2.28, -0.42), p(a, 2.28, 0), p(b, 2.28, 0)],
      [-Math.sin(a + 0.2), 0, -Math.cos(a + 0.2)],
    );
    top.ball(brass, Math.sin(a) * 2.34, -0.45, Math.cos(a) * 2.34, 0.055, [1, 1, 1], 7);
  }
  top.ball(brass, 0, 1.25, 0, 0.14).cut(red, 0.2, 1.4, 0, [[-0.2, 0], [0.35, 0.12], [-0.2, 0.26]], 0.03).pipe(brass, [[0, 1.3, 0], [0, 1.7, 0]], 0.018, 5); // prettier-ignore
  for (let i = 0; i < 12; i++)
    top.pipe(
      brass,
      [
        [Math.sin(i * 0.5236) * 2.05, -0.1, Math.cos(i * 0.5236) * 2.05],
        [Math.sin(i * 0.5236) * 2.05, -0.2, Math.cos(i * 0.5236) * 2.05],
      ],
      0.02,
      5,
    );
  const topSlot = kit.mover(top);
  const bulbs = new Model();
  for (let i = 0; i < 16; i++)
    bulbs.ball(
      kit.glow(0xffd070, 6),
      Math.sin(i * 0.3927 + 0.2) * 2.37,
      -0.2,
      Math.cos(i * 0.3927 + 0.2) * 2.37,
      0.05,
      [1, 1, 1],
      7,
    );
  const bulbSlot = kit.mover(bulbs, false);
  const horse = (hex: number): Model => {
    const h = new Model();
    const coat = kit.plain(hex, 0.35);
    h.ball(coat, 0, 0, 0, 0.2, [0.8, 0.85, 1.7], 13).ball(coat, 0, 0.3, 0.36, 0.11, [0.75, 0.9, 1.5], 10).pipe(coat, [[0, 0.05, 0.2], [0, 0.28, 0.32]], 0.09, 8).pipe(kit.plain(0xf8f0dc, 0.5), [[0, 0.1, 0.15], [0, 0.34, 0.24], [0, 0.42, 0.34]], 0.045, 6).pipe(kit.plain(0xf8f0dc, 0.5), [[0, 0.05, -0.32], [0, -0.05, -0.46], [0, -0.25, -0.46]], 0.045, 6); // prettier-ignore
    for (const a of [-1, 1]) h.pipe(coat, [[a * 0.09, -0.08, 0.24], [a * 0.09, -0.26, 0.38], [a * 0.09, -0.4, 0.28]], 0.035, 6).pipe(coat, [[a * 0.09, -0.08, -0.24], [a * 0.09, -0.28, -0.3], [a * 0.09, -0.44, -0.42]], 0.035, 6).ball(kit.plain(0x18120e, 0.2), a * 0.07, 0.33, 0.42, 0.018, [1, 1, 1], 6).turned(coat, a * 0.05, 0.36, 0.28, [[0, 0.03], [0.09, 0.005]], 6); // prettier-ignore
    h.box(kit.of("cloth", 0xc8322a), 0, 0.12, 0, 0.26, 0.05, 0.26, 0.02).pipe(
      brass,
      [
        [0, -0.9, 0.02],
        [0, 2.1, 0.02],
      ],
      0.02,
      6,
    );
    return h;
  };
  const herd = [0xf4ecdc, 0x3f9a5a, 0xe8b0b0, 0x8ab0d8, 0xf0d080, 0xc8a0d0].map((hex) =>
    kit.mover(horse(hex)),
  );
  let turn = 0;
  let speed = 0;
  const glow = s.light({ at: [rx, 2.2, rz + 2.4], hex: 0xffc878, power: 30, range: 7 });
  s.tick(({ fact, dt, time }) => {
    speed += ((fact("youth") ? 0.6 : 0) - speed) * Math.min(1, dt * 0.7);
    turn += speed * dt;
    herd.forEach((slot, i) => {
      const a = turn + i * 1.0472;
      kit.put(
        slot,
        rx + Math.sin(a) * 1.5,
        1.12 + 0.16 * Math.sin(turn * 4 + i * 2.1),
        rz + Math.cos(a) * 1.5,
        a + Math.PI / 2,
      );
    });
    kit.put(topSlot, rx, 3.25, rz, turn);
    if (fact("youth")) kit.put(bulbSlot, rx, 3.25, rz, turn);
    else kit.hide(bulbSlot);
    glow(Math.min(1, speed * 2) * (0.95 + 0.05 * Math.sin(time * 8)));
  });
  kit.board(kit.painted(384, 80, sign(["THE GOOD OLD DAYS"], "#fff0c0", "#8a241e", "#e8b84a")), rx, 3.62, rz + 2.36, 2.4, 0.42, 0, 0.0); // prettier-ignore
  // Stubb's box, a bottle, a signpost, the end of the line.
  m.box(kit.of("planks", 0xb8885a), -1.3, 0, -0.25, 1.1, 0.4, 0.9, 0.02);
  kit.board(kit.painted(192, 64, sign(["SOAP"], "#4a2a1c", "#e0b888")), -1.3, 0.2, 0.21, 0.6, 0.2);
  const [bx, , bz] = s.at("bottle");
  m.add(new Model().turned(kit.glass(0x7ab898, 0.55), 0, 0, 0, [[0, 0.01], [0, 0.09], [0.28, 0.09], [0.36, 0.035], [0.46, 0.035]], 12).turned(kit.of("sand", 0xb88a5a), 0, 0.44, 0, [[0, 0.03], [0.07, 0.034], [0.07, 0.01]], 8).pipe(kit.of("paper", 0xf4ecd8), [[0, 0.05, 0], [0, 0.26, 0]], 0.04, 7), bx, 0.1, bz, 0.7, 1, 0, 1.25); // prettier-ignore
  m.post(wood, -7.7, 0, 1.9, 0.06, 2.3).add(sheet(s, ["LEFT LUGGAGE", "^and everything else"], 1.3, 0.34, "#4a3a34", "#f0e0c8"), -7.75, 1.95, 1.98).box(wood, 7.6, 0, -0.6, 0.12, 2.5, 0.12); // prettier-ignore
  m.add(
    sheet(s, ["FORGOOD", "^all change, please"], 1.6, 0.5, "#4a3a34", "#f0e0c8"),
    7.6,
    2.0,
    -0.5,
  );
  m.box(kit.of("metal", 0x3f7a58), -9.6, 0, -0.6, 0.12, 3.4, 0.12).ball(
    kit.glow(0x60ffa0, 6),
    -9.6,
    3.5,
    -0.6,
    0.18,
  );
  s.light({ at: [-9, 3.3, -0.2], hex: 0x70ffb0, power: 26, range: 8 });
  // The train stands behind the right edge and steams a little.
  m.box(kit.of("metal", 0x2a3f7a), 11.4, 0.1, -1.4, 4, 2.7, 2.4, 0.08).box(kit.of("metal", 0xe8d8b0), 11.4, 1.35, -1.38, 4.04, 1.1, 2.42, 0.05).box(kit.glow(0xffb050, 2.4), 9.7, 1.5, -0.12, 0.9, 0.75, 0.05).box(kit.of("metal", 0x59606e), 11.4, 2.8, -1.4, 4.2, 0.3, 2.5, 0.1); // prettier-ignore
  s.tick(({ dt }) => {
    if (Math.random() < dt * 1.5) s.puff(9.2, 0.2, 0.2, -0.8, 0.5, 0.4, 1);
  });
  // Small things in the sand.
  for (let i = 0; i < 46; i++) {
    const [x, z] = [-9 + c.next() * 18, -4.6 + c.next() * 9.5];
    const k = i % 6;
    if (k === 0) m.ball(kit.plain(0xc8c8d0, 0.4), x, 0.02, z, 0.09, [1, 0.5, 0.8], 8);
    else if (k === 1) m.disc(brass, x, 0.05, z, 0.05, 0.02, 12);
    else if (k === 2) m.add(pairs[i % 8]!, x, 0.03, z, c.next() * 6, 0.9, -1.5);
    else if (k === 3)
      m.pipe(kit.of("leaf", 0xa8b088), [[x, 0, z], [x + 0.08, 0.3, z], [x + 0.2, 0.42, z]], 0.012, 4).pipe(kit.of("leaf", 0xa8b088), [[x, 0, z], [x - 0.08, 0.26, z], [x - 0.18, 0.34, z]], 0.012, 4); // prettier-ignore
    else if (k === 4) m.ball(kit.plain(0xf0b8a8, 0.4), x, 0.02, z, 0.06, [1, 0.6, 1], 7);
    else m.box(kit.of("paper", 0xf4ecd8), x, 0, z, 0.2, 0.012, 0.14, 0, c.next() * 3);
  }
  s.light({
    at: [-3, 8, 9],
    to: [0, 0.8, -1],
    hex: 0xffece0,
    power: 300,
    range: 30,
    wide: 0.75,
    dry: true,
  });
}

export function far(s: Set): void {
  const { kit, m } = s;
  s.air({ sun: [-0.5, 0.4, -0.5], sunHex: 0xa8c8d8, sunPower: 0.35, sky: 0.35, ambient: 0x80a8a0, ambientPower: 0.34, fog: 0x31544f, fogDensity: 0.05, night: 0.7, exposure: 1.12, clouds: 0.4 }); // prettier-ignore
  const sand = kit.of("sand", 0xb8b4a8);
  const oak = kit.of("wood", 0x7a4a30);
  const dark = kit.of("wood", 0x4a2c20);
  const brass = kit.brass();
  const steel = kit.of("metal", 0x5a7a78);
  m.box(sand, 0, -0.4, -6, 70, 0.4, 34);
  rug(m, kit.of("cloth", 0x3f7a5a), -0.4, -1.2, 3.1);
  rug(m, kit.of("cloth", 0xd8c890), -0.4, -1.2, 2.9, 2.72, 0.017);
  // The desk: somebody has worked here for a long time, and tidily.
  m.box(oak, -0.4, 0.9, -1.35, 3, 0.09, 1.1, 0.03).box(
    kit.of("cloth", 0x2f6a4a),
    -0.4,
    0.99,
    -1.35,
    2.5,
    0.008,
    0.8,
  );
  for (const a of [-1, 1]) {
    m.box(oak, -0.4 + a * 1.1, 0, -1.35, 0.72, 0.9, 1.0, 0.02);
    for (let i = 0; i < 3; i++)
      m.box(dark, -0.4 + a * 1.1, 0.08 + i * 0.27, -0.84, 0.6, 0.23, 0.03, 0.01).ball(
        brass,
        -0.4 + a * 1.1,
        0.19 + i * 0.27,
        -0.81,
        0.025,
      );
  }
  m.box(dark, -0.4, 0.2, -1.6, 1.6, 0.7, 0.05);
  const [rx, , rz] = s.at("register");
  m.add(new Model().box(kit.of("cloth", 0x3a4a6a), 0, 0, 0, 0.8, 0.06, 0.54, 0.01).box(kit.of("paper", 0xf4ecd8), -0.195, 0.06, 0, 0.37, 0.07, 0.5, 0.02).box(kit.of("paper", 0xf4ecd8), 0.195, 0.06, 0, 0.37, 0.07, 0.5, 0.02), rx, 0.99, rz, 0.05); // prettier-ignore
  const [bx, , bz] = s.at("farbell");
  m.turned(
    brass,
    bx,
    0.99,
    bz,
    [
      [0, 0.14],
      [0.03, 0.13],
      [0.11, 0.07],
      [0.13, 0.015],
      [0.17, 0.01],
    ],
    16,
  );
  for (let i = 0; i < 6; i++) m.box(kit.of("paper", [0xf4ecd8, 0xe8d8b0, 0xd8e4d8][i % 3]!), 0.15 + (i % 2) * 0.02, 0.99 + i * 0.025, -1.65, 0.32, 0.024, 0.24, 0, i * 0.1); // prettier-ignore
  m.turned(
    kit.plain(0xf4ecd8, 0.3),
    -0.65,
    0.99,
    -1.0,
    [
      [0, 0.01],
      [0, 0.05],
      [0.1, 0.06],
      [0.1, 0.05],
      [0.02, 0.03],
    ],
    12,
  );
  kit.board(kit.painted(256, 64, sign(["ENQUIRIES", "^of any kind, or none"], "#f6e2b0", "#23423a", "#d9a648")), -0.4, 1.12, -0.86, 0.7, 0.19, 0, 0.2); // prettier-ignore
  // The green lamp over it: the only light for miles, and somebody keeps it burning.
  const [lx, ly, lz] = s.at("lamp2");
  m.box(kit.of("stone", 0xa8a090), lx, 0, lz, 0.6, 0.24, 0.6, 0.03).post(
    kit.of("metal", 0x2a4a44),
    lx,
    0.2,
    lz,
    0.07,
    2.2,
    0.045,
  );
  m.box(kit.of("metal", 0x2a4a44), lx, ly - 0.3, lz, 0.5, 0.08, 0.5, 0.02).turned(
    kit.of("metal", 0x2a4a44),
    lx,
    ly + 0.26,
    lz,
    [
      [0, 0.4],
      [0.2, 0.18],
      [0.3, 0.05],
      [0.4, 0.01],
    ],
    8,
  );
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      m.box(kit.of("metal", 0x2a4a44), lx + a * 0.2, ly - 0.24, lz + b * 0.2, 0.04, 0.5, 0.04);
  m.ball(kit.glow(0x60ffa0, 9), lx, ly, lz, 0.16, [1, 1.2, 1], 14);
  const shine = s.light({
    at: [lx - 0.2, ly - 0.1, lz + 0.7],
    hex: 0x80ffb0,
    power: 46,
    range: 10,
  });
  s.tick(({ time }) => shine(0.96 + 0.05 * Math.sin(time * 2.3)));
  m.add(hanging(kit, 0x2f7a58, 0.6, 1.1, 12), -0.5, 2.55, -1.5).pipe(kit.of("metal", 0x2a4a44), [[-0.5, 3.1, -1.5], [0.4, 3.3, -1.9], [1.6, 2.9, -2.25], [lx, 2.3, lz]], 0.025, 7); // prettier-ignore
  s.light({ at: [-0.5, 2.4, -1.3], hex: 0xffd8a0, power: 34, range: 7 });
  // Cabinets, in order, into the haze.
  const cabinet = (n: number): Model => {
    const f = new Model().box(steel, 0, 0, 0, 0.85, 1.9, 0.7, 0.03);
    for (let i = 0; i < 4; i++) f.box(kit.of("metal", 0x6a8a86), 0, 0.09 + i * 0.45, 0.35, 0.75, 0.41, 0.03, 0.01).box(brass, 0, 0.24 + i * 0.45, 0.38, 0.2, 0.03, 0.03).box(kit.of("paper", 0xf4ecd8), 0, 0.34 + i * 0.45, 0.37, 0.24, 0.09, 0.012); // prettier-ignore
    if (n % 3 === 1)
      f.box(kit.of("metal", 0x6a8a86), 0, 0.99, 0.55, 0.72, 0.38, 0.4, 0.01).box(
        kit.of("paper", 0xe8d8b0),
        0,
        1.2,
        0.55,
        0.6,
        0.22,
        0.3,
      );
    return f;
  };
  const kinds = [cabinet(0), cabinet(1), cabinet(2)];
  for (let i = 0; i < 3; i++) m.add(kinds[(i + 1) % 3]!, 3.8 + i * 0.95, 0, -2.4 + i * 0.12, -0.12);
  for (let r = 0; r < 7; r++) for (let i = 0; i < 8; i++) {
    const x = (i < 4 ? -1 : 1) * (2.6 + (i % 4) * 0.98 + r * 0.5);
    m.add(kinds[(r + i) % 3]!, x, 0, -5.2 - r * 2.6, 0, 1 + (r % 2) * 0.12);
  } // prettier-ignore
  for (let i = 0; i < 5; i++) {
    const [x, z] = [(i % 2 ? 1 : -1) * 1.6, -6.4 - i * 3.6];
    m.post(kit.of("metal", 0x2a4a44), x, 0, z, 0.04, 2.6).ball(
      kit.glow(0xffd8a0, 5),
      x,
      2.7,
      z,
      0.14,
      [1, 1, 1],
      10,
    );
    s.light({ at: [x, 2.6, z + 0.3], hex: 0xffcc90, power: 20, range: 7 });
  }
  // The green suitcase that belongs to her.
  const [sx, , sz] = s.at("suitcase");
  s.part(suitcase(kit, 0.95, 0.62, 0.3, 0x3f9a5a), sx, 0, sz, () => true);
  m.add(chair(kit, 0x6a4a34, 0x3f7a5a), -4.6, 0, -1.8, 0.6);
  table(m, dark, -5.4, 0, -2.6, 0.9, 0.7, 0.6);
  m.disc(brass, -5.4, 1.05, -2.6, 0.32, 0.14, 24);
  kit.board(kit.painted(160, 160, dial(11.92)), -5.4, 1.05, -2.51, 0.54, 0.54, 0, 0, true);
  m.post(kit.of("wood", 0x9a8474), -6.3, 0, 0.6, 0.06, 1.9).add(
    sheet(s, ["THE SHORE"], 1.0, 0.26, "#4a3a34", "#e8dcc8"),
    -6.3,
    1.6,
    0.68,
  );
  heap(m, sand, -9, -0.3, -4, 7, 1.2, 4, 3);
  heap(m, sand, 9.6, -0.3, -3, 6, 1.2, 5, 5);
  stageLight(s, 0xe8f0e0, 400);
}
