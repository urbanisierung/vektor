/** The cabin's shell with its frames and doors, and the engine deck behind it. */
import { add, glyphs, Mesher, scale, textWidth, unit, type V3 } from "@vektor/shell";
import { type Cut, curve, Skin, steps, type Surface } from "../shape";
import {
  cached,
  contour,
  drape,
  eased,
  held,
  normalOf,
  patchKept,
  revolve,
  ribbon,
} from "../kite/kit";
import { type Kit, lifted, screw } from "./kit";
import { BAND, NOT_BAND, stripeAbove, stripeBelow } from "./livery";
import { cabin, DOORS, END, NOSE, noWindows, sideAt, WINDOWS } from "./shape";

const zs = eased(NOSE, END, 54).map((z, i) => (z + NOSE + ((END - NOSE) * i) / 54) / 2);
const ts = steps(0, 1, 64);
const uv = (z: number, t: number): readonly [number, number] => [z, t * 4.6];

/** Metres from the skin to the lining. */
const THICK = 0.024;

function shell(kit: Kit): void {
  // Points and cuts are asked for again and again: keep them.
  const surface = held(cabin);
  const open = noWindows.map(cached);
  const band = cached(BAND);
  patchKept(kit.skin("base"), surface, zs, ts, [...open, (p) => -band(p)], { uv });
  patchKept(kit.skin("band"), surface, zs, ts, [...open, band], { uv });
  const fine = zs.filter((_, i) => i % 3 === 0);
  if (fine.at(-1) !== END) fine.push(END);
  patchKept(
    kit.skin("lining", kit.root, "outside"),
    surface,
    zs.filter((_, i) => i % 2 === 0),
    steps(0, 1, 40),
    open,
    { uv, offset: -THICK, inward: true },
  );
}

function net() {
  const ss = steps(NOSE, END, 80);
  const tt = steps(0, 1, 96);
  return { ss, ts: tt, points: ss.map((z) => tt.map((t) => cabin(z, t))) };
}

const open: Cut = (p) => Math.min(...noWindows.map((w) => w(p)));

/** Rubber around every opening, gaps around the doors, pinstripes, screws. */
function trim(kit: Kit): void {
  const lines = net();
  const seals = new Mesher();
  const screws = kit.skin("alloy");
  for (const [name, cut] of Object.entries(WINDOWS)) {
    for (const path of contour(lines, cut)) {
      const points: V3[] = [];
      let since = 0;
      let last: V3 | undefined;
      for (const [i, [z, t]] of path.entries()) {
        const p = lifted(cabin, z, t, -THICK / 2);
        const far = last ? Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) : 1;
        if (far < 0.045 && i < path.length - 1) continue;
        points.push(p);
        since += last ? far : 0;
        // A row of screws beside the seal.
        if (since > 0.13 && name !== "chin") {
          since = 0;
          const out = WINDOWS[name as keyof typeof WINDOWS];
          for (const aside of [0.008, -0.008]) {
            const q = cabin(z, t + aside);
            if (out(q) > 0.012) {
              const n = normalOf(cabin, z, t + aside, 1e-3, 1e-4);
              screw(screws, add(q, scale(n, 0.0005)), n, 0.0055);
              break;
            }
          }
        }
        last = p;
      }
      if (points.length > 2) seals.pipe(points, THICK / 2 + 0.003, 6);
    }
  }
  kit.skin("seal").add(seals, 60);

  const gaps = new Mesher();
  for (const door of DOORS)
    for (const path of contour(lines, door)) ribbon(gaps, cabin, path, 0.009, 0.0016);
  kit.skin("gap").add(gaps, 40);

  const stripes = new Mesher();
  for (const line of [stripeAbove, stripeBelow])
    for (const path of contour(lines, line)) {
      // Not across the glass.
      let run: [number, number][] = [];
      for (const [z, t] of [...path, [NOSE - 9, 0] as const]) {
        // The lower one ends where the windows under the feet begin.
        const short = line === stripeBelow && z < -1.25;
        if (z > NOSE - 1 && !short && open(cabin(z, t)) > 0.015) run.push([z, t]);
        else {
          if (run.length > 3) ribbon(stripes, cabin, run, 0.014, 0.0022);
          run = [];
        }
      }
    }
  kit.skin("stripe").add(stripes, 40);
}

/** A point on the cabin's flank: `side` 1 right, -1 left. */
const flank = (side: number, z: number, y: number, out: number): V3 => [
  side * (sideAt(z, y) + out),
  y,
  z,
];

function doorFittings(kit: Kit): void {
  const chrome = kit.skin("chrome");
  const cast = new Mesher();
  for (const side of [-1, 1]) {
    for (const [z, y] of [
      [-0.3, -0.24],
      [0.66, -0.24],
    ] as const) {
      // A lever in its dish.
      revolve(
        kit.skin("gap"),
        [
          [0.002, 0.045],
          [0.004, 0],
        ],
        flank(side, z, y, 0),
        [side, 0, 0],
        16,
      );
      const lever = new Mesher();
      lever.pipe(
        [
          flank(side, z + 0.02, y, 0.004),
          flank(side, z + 0.015, y, 0.022),
          flank(side, z - 0.08, y - 0.006, 0.022),
        ],
        0.009,
        8,
      );
      chrome.add(lever, 50);
      screw(chrome, flank(side, z + 0.02, y, 0.004), [side, 0, 0], 0.016);
    }
    // Hinges at the doors' front edges.
    for (const [z, y] of [
      [-1.245, -0.33],
      [-1.25, 0.04],
      [-0.175, -0.3],
      [-0.175, 0.45],
    ] as const) {
      cast.pipe([flank(side, z, y - 0.035, 0.008), flank(side, z, y + 0.035, 0.008)], 0.011, 8);
      for (const d of [-0.022, 0.022]) {
        cast.pipe([flank(side, z, y + d, 0.006), flank(side, z + 0.075, y + d, 0.004)], 0.006, 6);
        screw(chrome, flank(side, z + 0.06, y + d, 0.008), [side, 0, 0], 0.006);
      }
    }
  }
  kit.skin("cast").add(cast, 50);
}

// ---- the engine deck ----

/** z: height of the middle, half width, half height. */
const DECK = curve([
  [0.05, 0.84, 0.14, 0.11],
  [0.35, 0.88, 0.37, 0.25],
  [0.75, 0.84, 0.46, 0.3],
  [1.25, 0.74, 0.43, 0.31],
  [1.75, 0.65, 0.29, 0.23],
  [2.15, 0.61, 0.15, 0.15],
]);
const power = (v: number): number => Math.sign(v) * Math.abs(v) ** (2 / 3);

const deck: Surface = (z, t) => {
  const [y, w, h] = DECK(z) as [number, number, number];
  const a = t * Math.PI * 2;
  return [-w * power(Math.sin(a)), y - h * power(Math.cos(a)), z];
};
/** Keeps what is not inside the cabin. */
export const outsideCabin: Cut = ([x, y, z]) => (z >= END ? 1 : Math.abs(x) - sideAt(z, y) + 0.006);

function engineDeck(kit: Kit): void {
  const zz = steps(0.05, 2.15, 34);
  const tt = steps(0, 1, 40);
  kit.skin("base").patch(deck, zz, tt, { keep: [outsideCabin, NOT_BAND], uv });
  kit.skin("band").patch(deck, zz, tt, { keep: [outsideCabin, BAND], uv });
  revolve(
    kit.skin("dark"),
    [
      [0, 0.04],
      [0.001, 0],
    ],
    [0, 0.84, 0.05],
    [0, 0, -1],
    12,
  );

  const backing = new Mesher();
  const slats = new Mesher();
  const cowl = new Mesher();
  for (const [from, to] of [
    [0.19, 0.31],
    [0.69, 0.81],
  ] as const) {
    for (let t = from; t <= to + 1e-6; t += (to - from) / 6) {
      const path = steps(0.62, 1.12, 8).map((z): [number, number] => [z, t]);
      ribbon(backing, deck, path, 0.024, 0.0015);
    }
    for (let z = 0.63; z < 1.12; z += 0.045) {
      const path = steps(from, to, 8).map((t): [number, number] => [z, t]);
      ribbon(slats, deck, path, 0.014, 0.0055, [1e-3, 1e-4], 0.02);
    }
    // The frame around the grille, and the seams of the cowling.
    for (const z of [0.59, 1.15]) {
      const path = steps(from - 0.015, to + 0.015, 10).map((t): [number, number] => [z, t]);
      ribbon(cowl, deck, path, 0.022, 0.006, [1e-3, 1e-4], 0.02);
    }
    for (const t of [from - 0.015, to + 0.015])
      ribbon(
        cowl,
        deck,
        steps(0.59, 1.15, 8).map((z): [number, number] => [z, t]),
        0.022,
        0.006,
      );
  }
  kit.skin("dark").add(backing, 40);
  kit.skin("alloy").add(slats, 40);
  kit.skin("cast").add(cowl, 40);
  const seams = new Mesher();
  for (const z of [0.5, 1.25, 1.62])
    ribbon(
      seams,
      deck,
      steps(z < 1.45 ? 0.1 : 0, z < 1.45 ? 0.9 : 1, 32).map((t): [number, number] => [z, t]),
      0.006,
      0.0012,
    );
  kit.skin("gap").add(seams, 40);
  const fasteners = kit.skin("alloy");
  for (const z of [0.47, 1.22, 1.28, 1.59])
    for (let t = 0.17; t < 0.84; t += 0.067) {
      const p = deck(z, t);
      if (outsideCabin(p) < 0.01) continue;
      screw(fasteners, p, normalOf(deck, z, t, 1e-3, 1e-4), 0.007);
    }

  // Fuel cap on the left shoulder.
  const cap = lifted(deck, 1.42, 0.38, 0);
  const n = normalOf(deck, 1.42, 0.38, 1e-3, 1e-4);
  revolve(
    kit.skin("chrome"),
    [
      [-0.004, 0.055],
      [0.012, 0.052],
      [0.016, 0.036],
      [0.022, 0.034],
      [0.024, 0],
    ],
    cap,
    n,
    20,
  );
  const grip = new Mesher();
  grip.pipe(
    [add(cap, add(scale(n, 0.028), [0, 0, -0.026])), add(cap, add(scale(n, 0.028), [0, 0, 0.026]))],
    0.006,
    6,
  );
  kit.skin("warning").add(grip, 40);

  // Placards: a plate with its frame and a few letters.
  for (const [z, t, text] of [
    [1.42, 0.3, "FUEL"],
    [1.42, 0.7, "NO STEP"],
  ] as const) {
    const size = 0.035;
    const width = textWidth(text, size);
    const right = t > 0.5;
    const at = (u: number, v: number, out: number): V3 => {
      // Metres along z, reading from outside, and down around the deck.
      const along = z + (right ? width / 2 - u : u - width / 2);
      const around = t + (right ? -1 : 1) * (0.045 + (size - v) / 1.7);
      return lifted(deck, along, around, out);
    };
    const letters = new Mesher();
    for (const glyph of glyphs(text, size))
      drape(
        letters,
        glyph,
        (u, v) => at(u, v, 0.004),
        () => [right ? 1 : -1, 0.5, 0],
        0.02,
      );
    const plate = new Mesher();
    drape(
      plate,
      [
        [-0.012, -0.01],
        [width + 0.012, -0.01],
        [width + 0.012, size + 0.01],
        [-0.012, size + 0.01],
      ],
      (u, v) => at(u, v, 0.0025),
      () => [right ? 1 : -1, 0.5, 0],
      0.025,
    );
    kit.skin("matt").add(letters, 30);
    kit.skin("placard").add(plate, 30);
  }

  // The engine's lower half shows under the deck: sump, finned barrels, pipes, and the frame that carries the boom.
  const cast = new Mesher();
  cast.box([0, 0.42, 1.55], [0.14, 0.08, 0.2], 0.025);
  kit.skin("cast").add(cast, 40);
  const fins = kit.skin("alloy");
  for (const side of [-1, 1])
    for (const z of [1.47, 1.66])
      for (let i = 0; i < 6; i++)
        revolve(
          fins,
          [
            [0, 0.04],
            [0.004, 0.072],
            [0.01, 0.072],
            [0.014, 0.04],
          ],
          [side * (0.14 + i * 0.022), 0.42, z],
          [side, 0, 0],
          14,
        );
  const frameTubes = new Mesher();
  for (const side of [-1, 1]) {
    const top: V3 = [side * 0.27, 0.62, 1.18];
    const low: V3 = [side * 0.23, 0.12, 1.2];
    const back: V3 = [side * 0.11, 0.53, 2.05];
    for (const [a, b] of [
      [top, back],
      [low, back],
      [top, low],
      [low, [side * 0.2, 0.5, 1.62]],
    ] as const)
      frameTubes.pipe([a as V3, b as V3], 0.016, 8);
  }
  kit.skin("skid").add(frameTubes, 50);
  const belt = new Mesher();
  for (const side of [-1, 1])
    for (const z of [1.47, 1.66])
      belt.pipe(
        [
          [side * 0.24, 0.47, z],
          [side * 0.26, 0.58, z + 0.02],
          [side * 0.12, 0.64, z + 0.03],
        ],
        0.014,
        7,
      );
  kit.skin("steel").add(belt, 50);

  // Exhaust: down and back, on the right, open at its end.
  const way: V3[] = [
    [0.1, 0.36, 1.5],
    [0.24, 0.24, 1.62],
    [0.3, 0.2, 1.85],
    [0.31, 0.19, 2.06],
  ];
  const pipe = new Mesher();
  pipe.pipe(way, 0.038, 14);
  kit.skin("heat").add(pipe, 50);
  revolve(
    kit.skin("heat"),
    [
      [0, 0.044],
      [0.07, 0.047],
      [0.075, 0.036],
    ],
    way[3]!,
    unit([0.02, -0.02, 1]),
    16,
  );
  revolve(
    kit.skin("dark"),
    [
      [0.066, 0.038],
      [0.067, 0],
    ],
    way[3]!,
    unit([0.02, -0.02, 1]),
    16,
  );

  // Oil cooler: a scoop with slats in its mouth, on the left.
  const scoop = new Mesher();
  scoop.box([-0.3, 0.34, 1.52], [0.08, 0.1, 0.13], 0.03);
  kit.skin("cast").add(scoop, 40);
  const mouth = new Mesher();
  mouth.box([-0.3, 0.34, 1.386], [0.062, 0.078, 0.004]);
  kit.skin("dark").add(mouth, 30);
  const bars = new Mesher();
  for (let i = -3; i <= 3; i++) bars.box([-0.3, 0.34 + i * 0.022, 1.38], [0.06, 0.003, 0.004]);
  kit.skin("alloy").add(bars, 30);
}

/** Small things on the skin: aerials, probe, static port, step pads. */
function fittings(kit: Kit): void {
  const blade = (x: number, y: number, z: number, high: number): void => {
    const m = new Mesher();
    m.prism(
      [
        [0, 0],
        [0.13, 0],
        [0.15, high],
        [0.1, high],
      ],
      [x, y, z],
      [0, 0, 1],
      [0, Math.sign(high), 0],
      0.005,
    );
    kit.skin("placard").add(m, 30);
  };
  blade(0, -0.72, 0.15, -0.17);
  const whip = new Mesher();
  whip.pipe(
    [
      [0, 0.7, 2.7],
      [0, 0.55, 2.72],
      [0, 0.37, 2.86],
    ],
    0.004,
    5,
  );
  whip.pipe(
    [
      [0, -0.19, -1.9],
      [0, -0.2, -2.06],
      [0, -0.2, -2.13],
    ],
    0.007,
    8,
  );
  kit.skin("steel").add(whip, 40);
  for (const side of [-1, 1])
    revolve(
      kit.skin("alloy"),
      [
        [0.001, 0.022],
        [0.004, 0.02],
        [0.004, 0],
      ],
      flank(side, -1.45, -0.34, 0),
      [side, 0, -0.3],
      16,
    );
}

export function buildBody(kit: Kit): void {
  shell(kit);
  trim(kit);
  doorFittings(kit);
  engineDeck(kit);
  fittings(kit);
}

// ---- glass ----

const pane = (openings: readonly Cut[], uvOf: (p: V3) => readonly [number, number]): Skin =>
  patchKept(
    new Skin(),
    cabin,
    zs.filter((_, i) => i % 2 === 0),
    steps(0, 1, 56),
    // To under the seal's middle.
    [(p) => 0.012 - Math.min(...openings.map((w) => w(p)))],
    { offset: -THICK / 2, uv: (_z, _t, p) => uvOf(p) },
  );

/** The bubble with the windows under the feet, and the doors' windows. */
export const glass = (): readonly Skin[] => [
  pane([WINDOWS.screen, WINDOWS.chin], ([x, y, z]) => [x, (y + z) * 0.71]),
  pane([WINDOWS.front, WINDOWS.rear], ([, y, z]) => [y, z]),
];
