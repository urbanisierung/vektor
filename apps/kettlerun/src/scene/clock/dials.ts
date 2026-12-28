/** Dials of milk glass seen from inside, lit by the low sun: numerals the wrong way round, hands, motion work. */
import { type Kit, Model } from "../../look/kit";
import { type Train } from "./gears";
import { DIALS, hoop, knob, type P2, type Palette, TAU, WALL } from "./plan";

/** Outer edge of the glass is 1. */
const RING = { minutes: 0.93, outer: 0.88, inner: 0.62, hub: 0.13 } as const;
const NUMERALS = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];

/** From inside everything runs the other way: a place by its angle clockwise on the street, and its radius. */
const face = (a: number, q: number): P2 => [-Math.sin(a) * q, Math.cos(a) * q];

function bar(model: Model, p: Palette, a: P2, b: P2, wa: number, wb: number, half = 0.05): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  model.flat(p.shade).prism(
    [
      [a[0] - nx * wa, a[1] - ny * wa],
      [b[0] - nx * wb, b[1] - ny * wb],
      [b[0] + nx * wb, b[1] + ny * wb],
      [a[0] + nx * wa, a[1] + ny * wa],
    ],
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
    half,
  );
}

const wide = (c: string): number => (c === "I" ? 0.052 : 0.112);

/** Thick and thin strokes, with feet. `place` lays them out. */
function numeral(
  model: Model,
  p: Palette,
  text: string,
  place: (u: number, v: number) => P2,
): void {
  const total = [...text].reduce((s, c) => s + wide(c), 0);
  let u = -total / 2;
  const [v0, v1] = [0.665, 0.845];
  const stroke = (u0: number, u1: number, a: number, b: number, w: number): void =>
    bar(model, p, place(u0, a), place(u1, b), w, w);
  for (const c of text) {
    const w = wide(c);
    const m = u + w / 2;
    if (c === "I") {
      stroke(m, m, v0, v1, 0.0125);
      for (const v of [v0, v1]) stroke(m - 0.022, m + 0.022, v, v, 0.0045);
    } else {
      const [l, r] = [u + 0.02, u + w - 0.02];
      // The side that is thick is the left one on the street.
      if (c === "V") {
        stroke(l, m, v1, v0, 0.0125);
        stroke(r, m, v1, v0, 0.005);
      } else {
        stroke(l, r, v1, v0, 0.0125);
        stroke(r, l, v1, v0, 0.005);
        for (const q of [l, r]) stroke(q - 0.018, q + 0.018, v0, v0, 0.0045);
      }
      for (const q of [l, r]) stroke(q - 0.018, q + 0.018, v1, v1, 0.0045);
    }
    u += w;
  }
}

/** All that is dark on the glass, for a dial of radius 1. */
function tracery(p: Palette): Model {
  const model = new Model();
  const ring = (q: number, w: number, deep: number): void =>
    hoop(model, p.shade, [0, 0], [q - w, q + w], [-deep, deep], 72);
  ring(0.985, 0.02, 0.09);
  ring(RING.minutes, 0.005, 0.04);
  ring(RING.outer, 0.007, 0.05);
  ring(RING.inner, 0.008, 0.06);
  ring(RING.hub, 0.012, 0.07);
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    bar(
      model,
      p,
      face(a, RING.outer),
      face(a, RING.minutes),
      i % 5 ? 0.0035 : 0.011,
      i % 5 ? 0.0035 : 0.011,
      0.04,
    );
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    // Upright on the way out, as on real ones: one reads them with the head tilted.
    numeral(model, p, NUMERALS[i]!, (u, v) => [-(s * v + c * u), c * v - s * u]);
    const b = a + TAU / 24;
    bar(model, p, face(b, RING.inner), face(b, 1), 0.0045, 0.0045, 0.05);
    // Tracery: pointed leaves between hub and numerals.
    const path = (side: number): void => {
      let last = face(b, RING.hub);
      for (let k = 1; k <= 6; k++) {
        const t = k / 6;
        const next = face(
          b + side * (TAU / 24) * Math.sin((t * Math.PI) / 2),
          RING.hub + (RING.inner - RING.hub) * t,
        );
        bar(model, p, last, next, 0.005, 0.005, 0.045);
        last = next;
      }
    };
    path(-1);
    path(1);
  }
  return model;
}

/** Points up; the middle is where it turns. */
function hand(p: Palette, long: number, hour: boolean): Model {
  const model = new Model();
  const w = hour ? 0.034 : 0.021;
  bar(model, p, [0, -0.2], [0, 0], w * 1.7, w, 0.03);
  bar(model, p, [0, 0], [0, long * 0.7], w, w * 0.8, 0.03);
  if (hour) {
    // A spade.
    const tip = long;
    const leaf: P2[] = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      leaf.push([
        0.085 * Math.sin(Math.PI * t ** 0.62) * (1 - 0.25 * t),
        long * 0.62 + (tip - long * 0.62) * t,
      ]);
    }
    for (let k = 0; k < 8; k++) {
      const [a, b] = [leaf[k]!, leaf[k + 1]!];
      model.flat(p.shade).prism(
        [
          [-a[0], a[1]],
          [a[0], a[1]],
          [b[0], b[1]],
          [-b[0], b[1]],
        ].filter(
          (q, i, all) =>
            i === 0 || Math.hypot(q[0]! - all[i - 1]![0]!, q[1]! - all[i - 1]![1]!) > 1e-4,
        ) as unknown as P2[],
        [0, 0, 0],
        [1, 0, 0],
        [0, 1, 0],
        0.03,
      );
    }
  } else bar(model, p, [0, long * 0.7], [0, long], w * 0.8, 0.004, 0.03);
  knob(
    model,
    p.shade,
    [0, 0],
    [
      [-0.03, 0.06],
      [0.05, 0.06],
      [0.06, 0],
    ],
  );
  return model;
}

/** What turns behind the hands belongs to `train`, which the world's clock moves. */
export function buildDials(kit: Kit, p: Palette, train: Train): (time: number) => void {
  const { engine } = kit;
  // The glass: a slightly domed disc with uv over the whole of it.
  const [rings, sides] = [5, 72];
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= rings; j++)
    for (let k = 0; k <= sides; k++) {
      const [q, a] = [j / rings, (k / sides) * TAU];
      const [x, y] = [Math.cos(a) * q, Math.sin(a) * q];
      vertices.push(x, y, 0.03 * (1 - q * q), 0, 0, 1, 0.5 + x / 2, 0.5 - y / 2);
      if (j < rings && k < sides) {
        const o = j * (sides + 1) + k;
        indices.push(o, o + sides + 1, o + sides + 2, o, o + sides + 2, o + 1);
      }
    }
  const spots = Float32Array.from(
    DIALS.flatMap(({ x, y, r }) => [r, 0, 0, 0, 0, r, 0, 0, 0, 0, 1, 0, x, y, WALL - 0.62, 1]),
  );
  const transforms = engine.createTransforms(DIALS.length);
  transforms.write(spots);
  engine.addBatch({
    mesh: engine.addMesh({
      vertices: new Float32Array(vertices),
      indices: new Uint32Array(indices),
    }),
    material: p.opal,
    transforms,
    instances: Uint32Array.from(DIALS, (_, i) => i),
    castsShadow: false,
  });
  kit.many(
    tracery(p),
    DIALS.map(({ x, y, r }) => [x, y, WALL - 0.42, 0, r]),
  );

  const hours = kit.mover(hand(p, 0.56, true), DIALS.length);
  const minutes = kit.mover(hand(p, 0.86, false), DIALS.length);
  const work = new Model();
  DIALS.forEach(({ x, y }, i) => {
    // The arbor that comes from the movement, in a bridge across the hub.
    for (const side of [-1, 1])
      work.flat(p.green).box([x + side * 1.15, y, WALL + 0.75], [0.14, 1.5, 0.14], 0.04);
    for (const side of [-1, 1])
      work.flat(p.green).box([x, y + side * 1.35, WALL + 0.75], [1.3, 0.14, 0.14], 0.04);
    knob(
      work,
      p.old,
      [x, y],
      [
        [WALL - 0.2, 0.16],
        [WALL + 1.5, 0.16],
        [WALL + 1.5, 0.3],
        [WALL + 1.65, 0.3],
        [WALL + 1.66, 0],
      ],
    );
    const first = train.add(x, y, WALL + 0.35, 30, 0.07, 0, (i % 2 ? 1 : -1) * 0.006, {
      spokes: 5,
      half: 0.08,
    });
    train.mesh(first, 2.4, 12, { half: 0.12 });
  });
  kit.place(work);

  return (time) => {
    DIALS.forEach(({ x, y, r }, i) => {
      // Ten seconds are a minute here; the hand jumps on, and trembles for a moment.
      const t = time / 10 + 52;
      const whole = Math.floor(t);
      const since = (t - whole) * 10;
      const jump = 1 - Math.exp(-9 * since) * Math.cos(since * 21);
      const minute = whole - 1 + jump;
      kit.put(minutes + i, x, y, WALL - 0.12, 0, 0, (minute / 60) * TAU, r, r, 1.4);
      kit.put(hours + i, x, y, WALL - 0.24, 0, 0, ((16 + minute / 60) / 12) * TAU, r, r, 1.4);
    });
  };
}
