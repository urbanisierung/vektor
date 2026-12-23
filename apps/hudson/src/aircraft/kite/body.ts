/** The fuselage: painted shell, seals and gaps, what sticks out of it, and the dark inside seen through the glass. */
import { add, Mesher, scale, type V3 } from "@vektor/shell";
import { beyond, type Cut, Skin, steps, type Surface, within } from "../shape";
import {
  contour,
  eased,
  held,
  patchKept,
  type Kit,
  loft,
  normalOf,
  outward,
  revolve,
  ribbon,
  rod,
} from "./kit";
import { BAND, OILY, sideLetters, stripeAbove, stripeBelow } from "./livery";
import { DOOR, FIREWALL, fuselage, NOSE, noWindows, sideAt, TAIL } from "./shape";

/** The fuselage as built: sheet metal is never quite flat between its frames, which the clear coat shows. */
export const hull: Surface = (z, t) => {
  const p = fuselage(z, t);
  if (z < FIREWALL || z > 4.4) return p;
  const fade = Math.min(1, (z - FIREWALL) * 4, (4.4 - z) * 2);
  const ripple = Math.max(0, Math.sin((z / 0.5) * Math.PI * 2) * Math.sin(t * Math.PI * 14 + 0.6));
  const x = p[0];
  const y = p[1] - 0.05;
  const l = Math.hypot(x, y) || 1;
  const by = (0.0011 * ripple * fade) / l;
  return [x + x * by, p[1] + y * by, z];
};

const H: readonly [number, number] = [2e-3, 5e-4];

/** The belly's upper edge, out of sight under the pinstripe. */
const waist: Cut = ([, y, z]) => (z < 1 ? -0.08 : 0.1) - y;

/** Metres along and around, alike for every piece. */
const uv = (z: number, t: number): readonly [number, number] => [z, t * 3.8];

const bowl: Surface = (r, t) => {
  const rim = fuselage(NOSE, t);
  const z = NOSE - 0.045 * (1 - r ** 4);
  return [rim[0] * r, -0.06 + (rim[1] + 0.06) * r, z];
};

// Nose bowl: closes the cowling's front, with two inlets beside the spinner and one for the carburettor.
const hole =
  (x: number, y: number, ax: number, ay: number): Cut =>
  (p) =>
    (Math.hypot((p[0] - x) / ax, (p[1] - y) / ay) - 1) * Math.min(ax, ay);

/** Outside every window's edge. */
const open: Cut = (p) => {
  let least = Infinity;
  for (let i = 0; i < noWindows.length; i++) least = Math.min(least, noWindows[i]!(p));
  return least - 0.02;
};
const outside: Cut = (p) => -BAND(p);

export function buildBody(kit: Kit): void {
  const ss = steps(NOSE, TAIL, 88);
  const ts = steps(0, 1, 56);
  const once = held(hull);
  const shell = (paint: Parameters<Kit["skin"]>[0], ...keep: Cut[]): void => {
    patchKept(kit.skin(paint), once, ss, ts, [open, ...keep], { uv });
  };
  shell("band", BAND);
  shell("base", within(waist), outside);
  shell("base", waist, outside, within(OILY));
  shell("oily", waist, outside, OILY);

  // A fine net to look for lines on.
  const net = (from: number, to: number, count: number) => {
    const zs = steps(from, to, count);
    const around = steps(0, 1, 100);
    return { ss: zs, ts: around, points: zs.map((z) => around.map((t) => hull(z, t))) };
  };
  const cabin = net(-1.25, 2.35, 110);
  const whole = net(NOSE + 0.01, TAIL - 0.02, 170);
  const lines = (
    mesher: Mesher,
    on: ReturnType<typeof net>,
    cut: Cut,
    width: number,
    lift: number,
  ): void => {
    for (const path of contour(on, cut)) ribbon(mesher, hull, path, width, lift, H);
  };

  const seal = new Mesher();
  const trim = new Mesher();
  for (const window of noWindows) {
    lines(seal, cabin, beyond(window, 0.013), 0.026, 0.003);
    lines(trim, cabin, beyond(window, 0.033), 0.01, 0.0025);
  }
  const gap = new Mesher();
  lines(gap, cabin, DOOR, 0.007, 0.0022);
  // Cowling: the split from the spinner back, the firewall joint, the upper cowl's edge.
  lines(gap, whole, ([, , z]) => z - (FIREWALL - 0.015), 0.006, 0.002);
  lines(
    gap,
    whole,
    ([, y, z]) => (z > FIREWALL - 0.015 || z < NOSE + 0.1 ? 1 : y - 0.04 + 0.0001),
    0.005,
    0.002,
  );
  lines(gap, whole, ([, , z]) => z - (NOSE + 0.1), 0.004, 0.002);
  // Access panels and the baggage door.
  lines(
    gap,
    whole,
    ([x, y, z]) => (x > 0 ? 1 : Math.max(Math.abs(z - 1.55) - 0.2, Math.abs(y + 0.12) - 0.17)),
    0.004,
    0.0022,
  );
  lines(
    gap,
    whole,
    ([x, y, z]) => (x < 0 ? 1 : Math.hypot(z + 1.55, y - 0.27) - 0.075),
    0.004,
    0.0022,
  );
  kit.skin("seal").add(seal, 0);
  kit.skin("alloy").add(trim, 0);
  kit.skin("gap").add(gap, 0);

  const pin = new Mesher();
  for (const cut of [stripeBelow, stripeAbove])
    for (const path of contour(whole, cut)) {
      // Not across the glass.
      let part: [number, number][] = [];
      for (const at of path) {
        const p = hull(at[0], at[1]);
        if (noWindows.every((w) => w(p) > 0.05)) part.push(at);
        else {
          if (part.length > 1) ribbon(pin, hull, part, 0.018, 0.0018, H);
          part = [];
        }
      }
      if (part.length > 1) ribbon(pin, hull, part, 0.018, 0.0018, H);
    }
  kit.skin("stripe").add(pin, 0);
  const letters = new Mesher();
  sideLetters(letters);
  kit.skin("band").add(letters, 0);

  // Anti-glare panel on the cowling, matt before the windscreen.
  kit.skin("matt").patch(hull, steps(NOSE + 0.12, FIREWALL - 0.01, 24), steps(0.42, 0.58, 24), {
    offset: 0.0012,
    // Narrow at the front, spreading to the foot of the windscreen.
    keep: [([x, , z]) => 0.17 + 0.19 * (z - NOSE) ** 1.5 - Math.abs(x)],
  });
  details(kit);
  inside(kit);
}

/** A point of the hull by z and height, on one side, and its normal. */
function onSide(side: number, z: number, y: number, lift = 0): { p: V3; n: V3 } {
  const x = side * sideAt(z, y);
  const dy = (sideAt(z, y + 0.01) - sideAt(z, y - 0.01)) / 0.02;
  const l = Math.hypot(1, dy);
  const n: V3 = [side / l, -dy / l, 0];
  return { p: add([x, y, z], scale(n, lift)), n };
}

function disc(skin: Skin, at: V3, normal: V3, radius: number, high: number, segments = 10): void {
  revolve(
    skin,
    [
      [-0.004, radius],
      [high * 0.6, radius * 0.92],
      [high, radius * 0.55],
      [high, 0],
    ],
    at,
    normal,
    segments,
  );
}

function details(kit: Kit): void {
  const steel = new Mesher();
  const chrome = kit.skin("chrome");
  const alloy = kit.skin("alloy");

  // Fasteners along the cowling's joints.
  for (let i = 0; i < 26; i++) {
    const t = (i + 0.5) / 26;
    for (const z of [FIREWALL - 0.042, NOSE + 0.13]) {
      const n = normalOf(hull, z, t, ...H);
      disc(alloy, hull(z, t), n, 0.007, 0.0035, 6);
    }
  }
  for (const side of [-1, 1]) {
    for (let z = NOSE + 0.2; z < FIREWALL - 0.08; z += 0.14) {
      const { p, n } = onSide(side, z, 0.012);
      disc(alloy, p, n, 0.007, 0.0035, 6);
    }
    // Door handle: a recess, a bar and its lock.
    const h = onSide(side, 0.47, -0.04, 0.006);
    revolve(
      kit.skin("matt"),
      [
        [-0.004, 0.048],
        [0.001, 0.044],
        [0.001, 0],
      ],
      h.p,
      h.n,
      16,
    );
    rod(
      chrome,
      add(h.p, [side * 0.014, 0.004, -0.04]),
      add(h.p, [side * 0.014, -0.004, 0.06]),
      0.011,
      0.008,
    );
    disc(chrome, add(h.p, [0, 0, -0.045]), h.n, 0.012, 0.014);
    // Hinges at the door's front.
    for (const y of [-0.3, 0.06]) {
      const a = onSide(side, -0.9, y, 0.007).p;
      rod(alloy, add(a, [0, -0.04, 0]), add(a, [0, 0.04, 0]), 0.008, 0.008, [0, 0, 1], 8);
      for (const up of [-0.02, 0.02]) {
        const b = onSide(side, -0.86, y + up, 0.004);
        disc(alloy, b.p, b.n, 0.006, 0.003, 6);
      }
    }
    // Step under the door, on a bent tube.
    const root = onSide(side, -0.35, -0.45).p;
    steel.pipe([root, [side * 0.72, -0.66, -0.34], [side * 0.76, -0.68, -0.34]], 0.013, 8);
    steel.box([side * 0.8, -0.685, -0.34], [0.07, 0.008, 0.055], 0.004);
  }

  // Static port and its little placard.
  const port = onSide(-1, -0.98, -0.2, 0.001);
  revolve(
    alloy,
    [
      [-0.003, 0.028],
      [0.002, 0.026],
      [0.002, 0.008],
    ],
    port.p,
    port.n,
    16,
  );
  disc(kit.skin("dark"), add(port.p, scale(port.n, 0.001)), port.n, 0.008, 0.0015);

  // Exhaust: down and aft under the cowling's right side, with a dark mouth.
  const pipe = new Mesher();
  const mouth: V3 = [0.2, -0.82, -1.16];
  pipe.pipe([[0.17, -0.5, -1.45], [0.19, -0.7, -1.36], mouth], 0.048, 14);
  kit.skin("heat").add(pipe, 50);
  disc(kit.skin("dark"), add(mouth, [0.001, -0.004, 0.006]), [0.04, -0.6, 0.8], 0.041, 0.002, 14);
  // Cowl flap and breather.
  steel.pipe(
    [
      [-0.14, -0.56, -1.3],
      [-0.14, -0.73, -1.2],
    ],
    0.012,
    8,
  );

  // Aerials: two blades on the roof, a puck, the whip at the tail.
  const white = kit.skin("base");
  for (const [z, high, chord] of [
    [1.62, 0.2, 0.13],
    [2.45, 0.13, 0.09],
  ] as const) {
    const y = hull(z, 0.5)[1] - 0.01;
    loft(
      white,
      (s) => ({
        at: [0, y + high * s, z + high * 0.7 * s],
        u: [0, 0, 1],
        v: [1, 0, 0],
        a: chord * 0.5 * (1 - 0.55 * s * s),
        b: 0.009 * (1 - 0.6 * s),
      }),
      steps(0, 1, 5),
      10,
    );
  }
  revolve(
    white,
    [
      [-0.01, 0.055],
      [0.018, 0.045],
      [0.028, 0.02],
      [0.03, 0],
    ],
    [0, hull(2.05, 0.5)[1], 2.05],
    [0, 1, 0],
    14,
  );
  steel.pipe(
    [
      [0, hull(3.1, 0.5)[1] - 0.01, 3.1],
      [0, 0.9, 3.45],
    ],
    0.004,
    5,
  );
  disc(kit.skin("chrome"), [0, hull(3.1, 0.5)[1] - 0.004, 3.1], [0, 1, 0], 0.018, 0.016);

  // Tail tie-down ring and a strake under the tail.
  const ring: V3[] = Array.from({ length: 13 }, (_, i) => [
    0,
    hull(4.35, 0)[1] - 0.025 + Math.cos((i / 12) * Math.PI * 2) * 0.03,
    4.35 + Math.sin((i / 12) * Math.PI * 2) * 0.03,
  ]);
  steel.pipe(ring, 0.005, 5);
  loft(
    white,
    (s) => {
      const z = 3.5 + 1.1 * s;
      const top = hull(z, 0)[1];
      const deep =
        0.13 * Math.sin(Math.PI * Math.min(1, s * 0.62 + 0.0)) ** 1.5 * Math.min(1, (1 - s) * 8);
      return {
        at: [0, top - deep / 2 + 0.012, z],
        u: [1, 0, 0],
        v: [0, 1, 0],
        a: 0.009,
        b: deep / 2 + 0.004,
      };
    },
    steps(0.01, 0.99, 14),
    8,
  );

  const holes = [
    hole(-0.27, 0.0, 0.14, 0.072),
    hole(0.27, 0.0, 0.14, 0.072),
    hole(0, -0.3, 0.15, 0.048),
  ];
  outward(kit.skin("base"), bowl, eased(0.02, 1, 11), steps(0, 1, 56), [0, -0.06, 1], holes);
  for (const [i, [x, y, ax, ay]] of (
    [
      [-0.27, 0, 0.14, 0.072],
      [0.27, 0, 0.14, 0.072],
      [0, -0.3, 0.15, 0.048],
    ] as const
  ).entries()) {
    // A rolled lip and the dark way in.
    const front = NOSE - (i < 2 ? 0.032 : 0.03);
    const lip: V3[] = Array.from({ length: 25 }, (_, k) => {
      const a = (k / 24) * Math.PI * 2;
      const [px, py] = [x + Math.cos(a) * ax, y + Math.sin(a) * ay];
      const rr = Math.min(1, Math.hypot(px, py + 0.06) / 0.4);
      return [px, py, NOSE - 0.045 * (1 - rr ** 4) - 0.002];
    });
    const m = new Mesher();
    m.pipe(lip, 0.009, 8);
    kit.skin("base").add(m, 50);
    loft(
      kit.skin("dark"),
      (s) => ({
        at: [x, y, front - 0.004 + 0.24 * s],
        u: [1, 0, 0],
        v: [0, 1, 0],
        a: ax * (1.04 - 0.35 * s),
        b: ay * (1.04 - 0.35 * s),
      }),
      [0, 1],
      20,
      [],
      true,
    );
    disc(kit.skin("dark"), [x, y, NOSE + 0.2], [0, 0, -1], ax * 0.75, 0.002, 16);
    // Cooling fins of the cylinders, faint in the depth.
    if (i < 2)
      for (let k = -2; k <= 2; k++)
        steel.box([x, y + k * 0.022, NOSE + 0.1], [ax * 0.6, 0.003, 0.03]);
  }
  kit.skin("steel").add(steel, 40);
}

/** What one sees through the glass behind the pilot: a dark lining, the panel's top, the seats. */
function inside(kit: Kit): void {
  const lining = kit.skin("lining", kit.root, "outside");
  lining.patch(hull, steps(-1.1, 2.4, 30), steps(0, 1, 26), {
    inward: true,
    offset: -0.028,
    keep: noWindows.map((w) => beyond(w, 0.01)),
  });
  const shield = new Mesher();
  shield.box([0, 0.27, -0.8], [0.45, 0.03, 0.2], 0.02);
  shield.box([0, -0.1, -0.72], [0.42, 0.33, 0.04], 0.04);
  // Rear bulkhead and floor.
  shield.box([0, -0.5, 0.2], [0.37, 0.02, 0.85]);
  shield.box([0, -0.05, 1.82], [0.36, 0.3, 0.015]);
  kit.skin("matt", kit.root, "outside").add(shield, 40);
  const seats = kit.skin("seat", kit.root, "outside");
  for (const [x, z] of [
    [-0.27, 0.27],
    [0.27, 0.27],
  ] as const) {
    loft(
      seats,
      (s) => ({
        at: [x, -0.38 + 0.66 * s, z + 0.14 * s],
        u: [1, 0, 0],
        v: [0, 0.2, -1],
        a: 0.2 - 0.05 * s ** 4,
        b: 0.06 * (1 - 0.6 * s ** 6),
        square: 3.5,
      }),
      steps(0, 1, 10),
      20,
    );
    loft(
      seats,
      (s) => ({
        at: [x, -0.4, z - 0.45 * s],
        u: [1, 0, 0],
        v: [0, 1, 0],
        a: 0.2,
        b: 0.06,
        square: 3.5,
      }),
      steps(0, 1, 2),
      16,
    );
  }
  loft(
    seats,
    (s) => ({
      at: [0, -0.3 + 0.55 * s, 1.2 + 0.1 * s],
      u: [1, 0, 0],
      v: [0, 0.2, -1],
      a: 0.45 - 0.08 * s ** 3,
      b: 0.07 * (1 - 0.5 * s ** 6),
      square: 4,
    }),
    steps(0, 1, 6),
    24,
  );
}
