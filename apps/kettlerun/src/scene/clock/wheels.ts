/** What the clock drives: the big wheels that one rides, the trains behind them, platforms, all by the ticks of the world. */
import { breathe, type V3 } from "@vektor/shell";
import type { Level, Mover } from "../../core/level";
import { DT, S } from "../../core/world";
import { turned } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import type { Make } from "../things/types";
import { buildDials } from "./dials";
import { gear, pitch, Train } from "./gears";
import { board } from "./ground";
import { buildMovements } from "./movement";
import {
  chain,
  createPalette,
  DEEP,
  FRONT,
  FRONTS,
  floorAt,
  knob,
  type Palette,
  slab,
  TAU,
  WHEEL,
} from "./plan";

/** Teeth of a big wheel with `r` to its pins: about two thirds of a unit from one to the next at its edge. */
const RIM = 0.72;
const teeth = (r: number): number => Math.round(((r + RIM) * 2) / 0.3);

/** The platform: brass around oak, on a pin at the wheel's rim; a weight below it keeps it level. */
function tooth(p: Palette, w: number): Model {
  const model = new Model();
  const c = w / 2;
  slab(model, p.top, [0.1, w - 0.1], [-0.2, -0.004], [-0.92, 0.98], 0.02);
  slab(model, p.brass, [0, w], [-0.3, -0.012], [0.96, 1.12], 0.035);
  slab(model, p.brass, [0, w], [-0.3, -0.012], [-1.02, -0.9], 0.03);
  for (const x of [0.06, w - 0.06])
    slab(model, p.brass, [x - 0.06, x + 0.06], [-0.3, 0], [-1, 1.1], 0.03);
  slab(model, p.old, [0.16, w - 0.16], [-0.34, -0.2], [-0.8, 0.9]);
  for (let i = 0; i < 5; i++)
    knob(
      model,
      p.gold,
      [0.22 + ((w - 0.44) * i) / 4, -0.155],
      [
        [1.11, 0.055],
        [1.16, 0.045],
        [1.17, 0],
      ],
      8,
    );
  // Two arms from the ends down to the weight, behind the way.
  for (const s of [-1, 1]) {
    const path = Array.from({ length: 8 }, (_, i): V3 => {
      const t = i / 7;
      return [
        c + s * (c - 0.2) * Math.cos((t * Math.PI) / 2),
        -0.3 - 0.72 * Math.sin((t * Math.PI) / 2),
        -0.55,
      ];
    });
    model.round(p.old).pipe(path, 0.07, 7);
  }
  knob(
    model,
    p.old,
    [c, -1.1],
    [
      [-0.86, 0],
      [-0.86, 0.34],
      [-0.3, 0.34],
      [-0.24, 0.28],
      [-0.23, 0],
    ],
    20,
  );
  knob(
    model,
    p.gold,
    [c, -1.1],
    [
      [-0.24, 0.2],
      [-0.19, 0.17],
      [-0.18, 0],
    ],
    16,
  );
  // The pin.
  knob(
    model,
    p.steel,
    [c, -0.16],
    [
      [WHEEL - 0.2, 0.2],
      [-0.95, 0.2],
      [-0.95, 0.3],
      [-0.86, 0.3],
      [-0.85, 0],
    ],
    16,
  );
  return model;
}

function hung(p: Palette, m: Mover): Model {
  const model = new Model();
  if (m.stuff === "beam") board(model, p, 0, 0, m.w, random(9));
  else {
    // A weight of the clock itself: a drum of brass, flat on top.
    slab(model, p.brass, [0, m.w], [-0.3, 0], [-1.1, 1.15], 0.06);
    slab(model, p.gold, [-0.04, m.w + 0.04], [-0.2, -0.1], [-1.14, 1.2], 0.03);
    slab(model, p.old, [0.18, m.w - 0.18], [-1.5, -0.3], [-0.95, 1], 0.12);
    slab(model, p.brass, [0.08, m.w - 0.08], [-1.72, -1.5], [-1.02, 1.08], 0.06);
    for (let i = 0; i < 6; i++)
      knob(
        model,
        p.gold,
        [0.42 + ((m.w - 0.84) * i) / 5, -0.62],
        [
          [1, 0.075],
          [1.05, 0.06],
          [1.06, 0],
        ],
        8,
      );
    for (const q of [0.36, 0.28])
      knob(
        model,
        p.gold,
        [m.w / 2, -1.08],
        [
          [1, q],
          [1.035, q - 0.01],
          [1.035, q - 0.03],
          [1, q - 0.04],
        ],
        28,
      );
  }
  const up = m.dy === 0 ? 11.5 : 17;
  for (const x of [0.42, m.w - 0.42]) {
    chain(model, p.iron, [x, up, -1.3], up + 0.2);
    slab(model, p.iron, [x - 0.1, x + 0.1], [-0.36, 0.3], [-1.36, -1.24], 0.02);
  }
  if (m.dy === 0) {
    // The carriage that runs on the rail.
    slab(model, p.iron, [0.1, m.w - 0.1], [up - 0.1, up + 0.16], [-1.5, -1.1], 0.03);
    for (const x of [0.42, m.w - 0.42])
      knob(
        model,
        p.brass,
        [x, up + 0.42],
        [
          [-1.44, 0.34],
          [-1.16, 0.34],
          [-1.12, 0.12],
          [-1.1, 0],
        ],
        18,
      );
  }
  return model;
}

export const carrier = (kit: Kit, m: Mover): Model => {
  const p = createPalette(kit);
  return m.stuff === "cog" ? tooth(p, m.w) : hung(p, m);
};

interface Big {
  x: number;
  y: number;
  r: number;
  n: number;
  period: number;
}
export function bigWheels(level: Level): Big[] {
  const out: Big[] = [];
  for (const m of level.movers) {
    if (m.stuff !== "cog") continue;
    const x = m.x + m.w / 2;
    const known = out.find((b) => Math.abs(b.x - x) < 0.01 && b.y === m.y);
    if (known) known.n++;
    else out.push({ x, y: m.y, r: m.dx, n: 1, period: m.period });
  }
  return out;
}

/** The wheel itself: a rim with a boss for each pin. */
function bigWheel(p: Palette, { r, n }: Big): Model {
  const model = new Model();
  const count = teeth(r);
  const m = ((r + RIM) * 2) / count;
  const half = 0.2;
  gear(model, count, m, {
    rim: p.brass,
    hub: p.gold,
    spokes: n,
    half,
    inner: (r - 0.42) / pitch(count, m),
    wide: 0.34,
    turn: -0.5,
  });
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // A boss for each pin, on the rim.
    knob(
      model,
      p.old,
      [c * r, s * r],
      [
        [half - 0.02, 0.62],
        [half + 0.1, 0.6],
        [half + 0.14, 0.5],
        [half + 0.14, 0],
      ],
      24,
    );
    for (let i = 0; i < 6; i++) {
      const b = (i / 6) * TAU;
      knob(
        model,
        p.steel,
        [c * r + Math.cos(b) * 0.46, s * r + Math.sin(b) * 0.46],
        [
          [half + 0.1, 0.06],
          [half + 0.17, 0.05],
          [half + 0.18, 0],
        ],
        7,
      );
    }
  }
  return model;
}

/** Instead of pads, which this tower has none of: only `Theme.parts` know the world's clock. */
export const works: Make = async (kit, world) => {
  const { level } = world;
  const p = createPalette(kit);
  const train = new Train(p);
  const dials = buildDials(kit, p, train);
  const still = new Model();
  await breathe();
  const big = bigWheels(level).map((b) => {
    const rate = (TAU * DT) / b.period;
    const count = teeth(b.r);
    const m = ((b.r + RIM) * 2) / count;
    const slot = kit.mover(bigWheel(p, b));
    const wheel = { x: b.x, y: b.y, z: WHEEL, n: count, m, from: 0, rate, slot };
    const side = b.period > 0 ? -1 : 1;
    // Below it the pinion that drives it, on one arbor with a wheel further back, and so on into the depth.
    const phi = side < 0 ? Math.PI + 1.05 : -1.05;
    const pinion = train.mesh(wheel, phi, 11, { half: 0.26, rim: p.steel, hub: p.old });
    const second = train.on(pinion, -3.1, 26, 0.2, { spokes: 5, bent: 0.5 });
    const third = train.mesh(second, side < 0 ? Math.PI - 1.9 : 1.9, 10, {
      half: 0.24,
      rim: p.steel,
    });
    const fourth = train.on(third, -4.5, 34, 0.17, { spokes: 6, rim: p.old });
    train.mesh(fourth, side < 0 ? Math.PI - 2.5 : 2.5, 14, { half: 0.2 });
    // On its own arbor a smaller wheel behind it, and what that turns.
    const back = train.on(wheel, -3.6, 40, 0.13, { spokes: 5, rim: p.old, bent: -0.6 });
    const up = train.mesh(back, side < 0 ? 0.5 : Math.PI - 0.5, 12, { half: 0.2, rim: p.steel });
    train.on(up, -4.6, 26, 0.15, { spokes: 5 });

    // Arbors, and the frame of cast iron that holds them.
    for (const [q, z0, z1, w] of [
      [wheel, WHEEL - 0.2, -5.4, 0.24],
      [pinion, WHEEL + 0.2, -5.2, 0.15],
      [third, -2.8, -5.2, 0.12],
      [up, -3.3, -5.2, 0.12],
    ] as const)
      knob(
        still,
        p.steel,
        [q.x, q.y],
        [
          [z1, 0],
          [z1, w],
          [z0, w],
          [z0, 0],
        ],
        12,
      );
    const [cx, cy] = [b.x, b.y];
    for (const z of [-2.35, -5.1]) {
      for (const s of [-1, 1]) {
        const low = Math.max(DEEP - 6, cy - 12);
        still.flat(p.green).prism(
          [
            [cx + s * 0.3, cy + 0.5],
            [cx + s * 0.75, cy + 0.2],
            [cx + s * 3.6, low],
            [cx + s * 2.9, low],
          ],
          [0, 0, z],
          [1, 0, 0],
          [0, 1, 0],
          0.12,
        );
      }
      knob(
        still,
        p.green,
        [cx, cy],
        [
          [z - 0.16, 0],
          [z - 0.16, 0.72],
          [z + 0.16, 0.72],
          [z + 0.2, 0.6],
          [z + 0.2, 0.4],
          [z + 0.26, 0.36],
          [z + 0.27, 0],
        ],
        24,
      );
      knob(
        still,
        p.gold,
        [cx, cy],
        [
          [z + 0.19, 0.56],
          [z + 0.23, 0.54],
          [z + 0.23, 0.48],
          [z + 0.19, 0.46],
        ],
        24,
      );
      still.flat(p.green).box([cx, cy - 4.2, z], [2, 0.16, 0.12], 0.03);
      for (const q of [pinion, third, up]) {
        const [dx, dy] = [q.x - cx, q.y - cy];
        const l = Math.hypot(dx, dy);
        still.flat(p.green).prism(
          [
            [0.4, -0.2],
            [l, -0.13],
            [l, 0.13],
            [0.4, 0.2],
          ],
          [cx, cy, z],
          [dx / l, dy / l, 0],
          [-dy / l, dx / l, 0],
          0.09,
        );
        knob(
          still,
          p.green,
          [q.x, q.y],
          [
            [z - 0.12, 0],
            [z - 0.12, 0.3],
            [z + 0.12, 0.3],
            [z + 0.14, 0],
          ],
          14,
        );
      }
    }
    return wheel;
  });

  await breathe();
  // Small trains on the fronts of the piers, below the way; bigger ones where a wall is high.
  const front = FRONT + 0.36;
  for (const [x, from, side, high = floorAt(level, x) - 2, m = 0.11] of FRONTS) {
    const a = train.add(x, high, front, 26, m, from, 0.011 * side, {
      spokes: 5,
      half: 0.11,
      bent: 0.4,
    });
    const b = train.mesh(a, side > 0 ? 0.42 : Math.PI - 0.42, 14, { half: 0.11, rim: p.steel });
    const c = train.mesh(b, side > 0 ? -0.5 : Math.PI + 0.5, 21, {
      spokes: 5,
      half: 0.11,
      rim: p.old,
    });
    for (const w of [a, b, c]) {
      knob(
        still,
        p.old,
        [w.x, w.y],
        [
          [FRONT, 0.24],
          [FRONT + 0.1, 0.24],
          [FRONT + 0.12, 0.13],
          [front, 0.13],
        ],
        14,
      );
      knob(
        still,
        p.steel,
        [w.x, w.y],
        [
          [front + 0.1, 0.12],
          [front + 0.4, 0.1],
          [front + 0.42, 0],
        ],
        12,
      );
    }
  }
  // The rail over the platform that swings to and fro, and the pulleys of the one that goes up and down.
  for (const m of level.movers) {
    if (m.stuff === "cog") continue;
    if (m.dy === 0) {
      const y = m.y + 11.5;
      slab(still, p.iron, [m.x - 1, m.x + m.dx + m.w + 1], [y - 0.06, y + 0.06], [-1.42, -1.18]);
    } else
      for (const x of [m.x + 0.42, m.x + m.w - 0.42])
        turned(
          still.round(p.iron),
          [x, m.y - 9, -1.3],
          [
            [0, 0.07],
            [24, 0.07],
          ],
          8,
        );
  }
  await breathe();
  const more = buildMovements(kit, level, p, still, train);
  await kit.settle(still);
  train.build(kit);

  return {
    update(_, time) {
      const { state: s } = world;
      const [tick, x] = [s[S.tick]!, s[S.x]!];
      train.turn(kit, tick, x, 15);
      for (const w of big)
        if (Math.abs(w.x - x) > 24) kit.hide(w.slot);
        else kit.put(w.slot, w.x, w.y, w.z, 0, 0, (w.rate * tick) % TAU);
      dials(time);
      more(tick, time, x);
    },
  };
};
