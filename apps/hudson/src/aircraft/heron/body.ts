/** The fuselage: painted shell, seals and gaps, what sticks out of it, and what is seen inside through the glass. */
import { add, Mesher, scale, type V3 } from "@vektor/shell";
import { beyond, type Cut, Skin, steps, type Surface, within } from "../shape";
import {
  cached,
  contour,
  held,
  loft,
  normalOf,
  patchKept,
  revolve,
  ribbon,
  rod,
} from "../kite/kit";
import { type Kit, LOWER, PIN, STRIPE, UPPER } from "./kit";
import type { PaintName } from "./materials";
import {
  CARGO,
  DOOR,
  FIREWALL,
  FLOOR,
  fuselage,
  NOSE,
  noWindows,
  PANEL,
  sideAt,
  TAIL,
} from "./shape";

/** The fuselage as built: sheet and fabric are never quite flat between frames, which the clear coat shows. */
export const hull: Surface = (z, t) => {
  const p = fuselage(z, t);
  if (z < -1 || z > 4.4) return p;
  const fade = Math.min(1, (z + 1) * 4, (4.4 - z) * 2);
  const ripple = Math.max(0, Math.sin((z / 0.55) * Math.PI * 2) * Math.sin(t * Math.PI * 16 + 0.6));
  const x = p[0];
  const y = p[1] - 0.05;
  const l = Math.hypot(x, y) || 1;
  const by = (0.0016 * ripple * fade) / l;
  return [x + x * by, p[1] + y * by, z];
};

const H: readonly [number, number] = [2e-3, 5e-4];
const uv = (z: number, t: number): readonly [number, number] => [z, t * 4.2];
/** Behind and under the engine, where its oil goes. */
const OILY: Cut = ([, y, z]) => Math.min(-0.42 - y, 1.2 - z);

export function buildBody(kit: Kit): void {
  const ss = steps(NOSE, TAIL, 64);
  // Finer in the middle of the sides, where the square section runs fastest.
  const flank = [0.235, 0.243, 0.25, 0.257, 0.265];
  const ts = [...steps(0, 1, 32), ...flank, ...flank.map((t) => 1 - t)].toSorted((a, b) => a - b);
  const open = cached((p) => Math.min(...noWindows.map((w) => w(p))) - 0.02);
  const oil = cached(OILY);
  const once = held(hull);
  const shell = (paint: PaintName, ...keep: Cut[]): void => {
    patchKept(kit.skin(paint), once, ss, ts, [open, ...keep], { uv });
  };
  shell("upper", UPPER);
  shell("stripe", ...STRIPE);
  shell("lower", LOWER, within(oil));
  shell("oily", LOWER, oil);

  const net = (from: number, to: number, count: number) => {
    const zs = steps(from, to, count);
    const around = steps(0, 1, 72);
    return { ss: zs, ts: around, points: zs.map((z) => around.map((t) => hull(z, t))) };
  };
  const cabin = net(-1.3, 2.1, 72);
  const whole = net(NOSE + 0.01, TAIL - 0.02, 110);
  const lines = (
    mesher: Mesher,
    on: ReturnType<typeof net>,
    cut: Cut,
    width: number,
    lift: number,
  ): void => {
    for (const path of contour(on, cut)) ribbon(mesher, hull, path, width, lift, H, 0.055);
  };

  const seal = new Mesher();
  const trim = new Mesher();
  for (const window of noWindows) {
    lines(seal, cabin, beyond(window, 0.013), 0.028, 0.0035);
    lines(trim, cabin, beyond(window, 0.034), 0.012, 0.003);
  }
  const gap = new Mesher();
  lines(gap, cabin, DOOR, 0.008, 0.0028);
  lines(gap, cabin, CARGO, 0.008, 0.0028);
  // Firewall joint and the frames of the sheet metal.
  lines(gap, whole, ([, , z]) => z - FIREWALL, 0.006, 0.0025);
  for (const z of [1.98, 3.15, 3.95]) lines(gap, whole, ([, , at]) => at - z, 0.0035, 0.0022);
  // Longeron along the belly, access panels.
  lines(gap, whole, ([, y, z]) => (z < FIREWALL || z > 2.4 ? 1 : y + 0.5), 0.0035, 0.0022);
  lines(
    gap,
    whole,
    ([x, y, z]) => (x < 0 ? 1 : Math.max(Math.abs(z - 1.62) - 0.19, Math.abs(y + 0.2) - 0.16)),
    0.0045,
    0.0025,
  );
  for (const side of [-1, 1])
    lines(
      gap,
      whole,
      ([x, y, z]) => (x * side < 0 ? 1 : Math.hypot(z + 1.2, y - 0.14) - 0.08),
      0.004,
      0.0025,
    );
  kit.skin("seal").add(seal, 0);
  kit.skin("alloy").add(trim, 0);
  kit.skin("gap").add(gap, 0);

  const pin = new Mesher();
  for (const path of contour(whole, PIN)) ribbon(pin, hull, path, 0.016, 0.002, H, 0.07);
  kit.skin("stripe").add(pin, 0);

  // Anti-glare panel before the windscreen.
  kit.skin("matt").patch(hull, steps(NOSE + 0.005, -0.98, 24), steps(0.4, 0.6, 26), {
    offset: 0.0016,
    keep: [([x, , z]) => 0.2 + 0.32 * (z - NOSE) - Math.abs(x), (p) => noWindows[0]!(p) - 0.03],
  });
  // The centre post between the two panes of the windscreen.
  const post = new Mesher();
  post.pipe(
    steps(-0.99, -0.49, 12).map((z) => add(fuselage(z, 0.5), [0, -0.004, 0])),
    0.012,
    8,
  );
  kit.skin("trim").add(post, 50);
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

function screw(skin: Skin, at: V3, normal: V3, radius: number, high: number, segments = 6): void {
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

function handle(kit: Kit, side: number, z: number, y: number): void {
  const h = onSide(side, z, y, 0.006);
  revolve(
    kit.skin("matt"),
    [
      [-0.004, 0.05],
      [0.001, 0.046],
      [0.001, 0],
    ],
    h.p,
    h.n,
    16,
  );
  rod(
    kit.skin("chrome"),
    add(h.p, [side * 0.016, 0.004, -0.045]),
    add(h.p, [side * 0.016, -0.004, 0.065]),
    0.012,
    0.009,
  );
  screw(kit.skin("chrome"), add(h.p, [0, 0, -0.05]), h.n, 0.013, 0.015, 10);
}

function hinges(kit: Kit, side: number, z: number): void {
  for (const y of [-0.42, -0.04]) {
    const a = onSide(side, z, y, 0.008).p;
    rod(kit.skin("alloy"), add(a, [0, -0.05, 0]), add(a, [0, 0.05, 0]), 0.009, 0.009, [0, 0, 1], 8);
    for (const up of [-0.025, 0.025]) {
      const b = onSide(side, z + 0.045, y + up, 0.004);
      screw(kit.skin("alloy"), b.p, b.n, 0.007, 0.0035);
    }
  }
}

function details(kit: Kit): void {
  const alloy = kit.skin("alloy");
  for (let i = 0; i < 26; i++) {
    const t = (i + 0.5) / 26;
    for (const z of [FIREWALL - 0.035, FIREWALL + 0.035]) {
      const n = normalOf(hull, z, t, ...H);
      screw(alloy, hull(z, t), n, 0.0075, 0.0038, 5);
    }
  }
  for (const side of [-1, 1]) {
    handle(kit, side, 0.1, 0.02);
    hinges(kit, side, -0.83);
  }
  handle(kit, -1, 0.42, 0.02);
  hinges(kit, -1, 1.08);

  // Static port.
  const port = onSide(1, -1.2, 0.14, 0.002);
  screw(kit.skin("chrome"), port.p, port.n, 0.03, 0.004, 16);
  screw(kit.skin("dark"), add(port.p, scale(port.n, 0.004)), port.n, 0.008, 0.0015, 10);

  // Aerials on the roof and the whip.
  const white = kit.skin("upper");
  const y = hull(2.05, 0.5)[1] - 0.01;
  loft(
    white,
    (s) => ({
      at: [0, y + 0.22 * s, 2.05 + 0.15 * s],
      u: [0, 0, 1],
      v: [1, 0, 0],
      a: 0.075 * (1 - 0.55 * s * s),
      b: 0.009 * (1 - 0.6 * s),
    }),
    steps(0, 1, 5),
    10,
  );
  const steel = new Mesher();
  steel.pipe(
    [
      [0, hull(2.8, 0.5)[1] - 0.01, 2.8],
      [0, 1.02, 3.15],
    ],
    0.0045,
    5,
  );
  // The wire from the whip to the fin.
  steel.pipe(
    [
      [0, 1.02, 3.15],
      [0, 1.42, 4.16],
    ],
    0.0018,
    4,
  );
  // Tie-down ring under the tail.
  steel.pipe(
    steps(0, Math.PI * 2, 12).map((a): V3 => [
      0,
      hull(4.75, 0)[1] - 0.02 + Math.cos(a) * 0.028,
      4.75 + Math.sin(a) * 0.028,
    ]),
    0.005,
    5,
  );
  // Grab rail along the roof edge above the doors, and a venturi.
  for (const side of [-1, 1]) {
    const a = onSide(side, -0.3, 0.775).p;
    const b = onSide(side, 0.2, 0.775).p;
    steel.pipe([a, add(a, [side * 0.035, 0, 0.04]), add(b, [side * 0.035, 0, -0.04]), b], 0.009, 7);
  }
  kit.skin("steel").add(steel, 45);
  const venturi = onSide(1, -1.05, 0.0, 0.05);
  revolve(
    kit.skin("chrome"),
    [
      [-0.09, 0.028],
      [-0.03, 0.016],
      [0.01, 0.018],
      [0.08, 0.032],
    ],
    venturi.p,
    [0, 0, -1],
    14,
  );
  rod(kit.skin("chrome"), onSide(1, -1.05, 0.0, -0.01).p, venturi.p, 0.008, 0.008);
}

/** What one sees through the glass: a dark lining, the panel's top, floor, seats and cargo. */
function inside(kit: Kit): void {
  const lining = kit.skin("lining", kit.root, "outside");
  lining.patch(hull, steps(-1.25, 2.1, 18), steps(0, 1, 18), {
    inward: true,
    offset: -0.03,
    keep: noWindows.map((w) => beyond(w, 0.012)),
  });
  const dark = new Mesher();
  dark.box([0, PANEL.shield.y - 0.04, -0.88], [PANEL.half - 0.08, 0.025, 0.18], 0.02);
  dark.box([0, 0.08, -0.79], [PANEL.half - 0.04, 0.28, 0.03], 0.02);
  dark.box([0, FLOOR, 0.45], [0.46, 0.02, 1.25]);
  dark.box([0, -0.05, 1.98], [0.36, 0.4, 0.015]);
  kit.skin("matt", kit.root, "outside").add(dark, 40);
  const seats = kit.skin("seat", kit.root, "outside");
  for (const [x, z] of [
    [-0.3, 0.12],
    [0.3, 0.12],
    [-0.3, 0.95],
    [0.3, 0.95],
  ] as const) {
    loft(
      seats,
      (s) => ({
        at: [x, -0.28 + 0.66 * s, z + 0.14 * s],
        u: [1, 0, 0],
        v: [0, 0.2, -1],
        a: 0.2 - 0.05 * s ** 4,
        b: 0.06 * (1 - 0.6 * s ** 6),
        square: 3.5,
      }),
      steps(0, 1, 6),
      14,
    );
    loft(
      seats,
      (s) => ({
        at: [x, -0.3, z - 0.42 * s],
        u: [1, 0, 0],
        v: [0, 1, 0],
        a: 0.2,
        b: 0.06,
        square: 3.5,
      }),
      steps(0, 1, 2),
      12,
    );
  }
  // Duffel bags behind.
  for (const [x, y, z, r] of [
    [-0.2, -0.42, 1.55, 0.2],
    [0.22, -0.45, 1.68, 0.17],
    [0.0, -0.16, 1.66, 0.15],
  ] as const)
    loft(
      kit.skin("trousers", kit.root, "outside"),
      (s) => ({
        at: [x - 0.24 + 0.48 * s, y, z],
        u: [0, 0, 1],
        v: [0, 1, 0],
        a: r * Math.sin(Math.PI * (0.06 + 0.88 * s)) ** 0.35,
        b: r * Math.sin(Math.PI * (0.06 + 0.88 * s)) ** 0.35,
        square: 2.6,
      }),
      steps(0, 1, 8),
      14,
    );
}
