/** The wing: fixed part with its hinge gaps, flaps, ailerons, struts and the fairings at the roof. */
import { add, glyphs, Mesher, scale, sub, textWidth, unit, type V3 } from "@vektor/shell";
import type { Joint } from "../rig";
import { airfoil, Skin, steps, type Surface } from "../shape";
import {
  drape,
  eased,
  type Kit,
  lerp,
  loft,
  mirrorX,
  normalOf,
  outward,
  revolve,
  ribbon,
  rod,
} from "./kit";
import { REGISTRATION, TIP } from "./livery";
import { AILERON_END, FLAP_END, HINGE, SPAN, wing, wingAt } from "./shape";

/** Where the wing leaves the fuselage and starts to bend. */
export const WING_ROOT = 0.57;
const ROUND = 5.08;

/** The wing with its rounded, swept tip: the last chord draws back and thins. */
export const skinned: Surface = (x, t) => {
  const p = wing(x, t);
  // Sheet between the ribs: a slight hollow each, for the clear coat to show.
  const ripple =
    Math.max(0, Math.sin((x / 0.42) * Math.PI * 2)) *
    Math.sin(Math.PI * Math.abs(1 - 2 * t)) *
    0.0008;
  const y = p[1] + (t < 0.5 ? ripple : -ripple);
  if (x <= ROUND) return [p[0], y, p[2]];
  const f = Math.min(1, (x - ROUND) / (SPAN - ROUND));
  const keep = Math.sqrt(1 - 0.985 * f * f);
  const { front, chord, y: line } = wingAt(x);
  return [x, line + (y - line) * keep, front + chord * (1 - keep) * 0.72 + (p[2] - front) * keep];
};

/** The parameter `t` on top at a share of the chord; below it is 1 - t. */
const at = (share: number): number => (1 - Math.acos(1 - 2 * share) / Math.PI) / 2;
const NOSE_STRIP = at(0.035);

/** Of the chord line's hinge: the axis the control surfaces turn about. */
const hingeAt = (x: number): V3 => {
  const { front, chord, y } = wingAt(x);
  const [, upper] = airfoil(at(HINGE), 0.12, 0.022);
  const [, lower] = airfoil(1 - at(HINGE), 0.12, 0.022);
  const set = 0.044 - 0.02 * (x / SPAN);
  return [
    x,
    y + ((upper + lower) / 2) * chord - (HINGE - 0.25) * chord * set,
    front + HINGE * chord,
  ];
};

export interface Wings {
  /** Right and left, in this order. */
  flex: readonly [Joint, Joint];
  flaps: readonly [Joint, Joint];
  ailerons: readonly [Joint, Joint];
  struts: readonly [Joint, Joint];
}

/** A control surface's own section: a round nose at the hinge, running out to the trailing edge. */
function flapSurface(from: number, to: number): Surface {
  const start = HINGE + 0.014;
  return (x, k) => {
    // k: 0..1 over the top from the trailing edge, 1..2 around the nose, 2..3 back below.
    const x1 = Math.min(to, Math.max(from, x));
    const upper = skinned(x1, at(start));
    const lower = skinned(x1, 1 - at(start));
    if (k <= 1) return skinned(x1, lerp(0, at(start), k));
    if (k >= 2) return skinned(x1, lerp(1 - at(start), 1, k - 2));
    const a = (k - 1) * Math.PI;
    const r = (upper[1] - lower[1]) / 2;
    return [
      upper[0],
      lower[1] + r + Math.cos(a) * r,
      lerp(upper[2], lower[2], k - 1) - Math.sin(a) * r * 1.1,
    ];
  };
}

/** Closes a wing section at `x`, facing `towards`, between chord parameters. */
function rib(skin: Skin, surface: Surface, x: number, tTop: number, towards: number): void {
  const m = new Mesher();
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = lerp(tTop, 0.5, i / n);
    const b = lerp(tTop, 0.5, (i + 1) / n);
    m.face([surface(x, a), surface(x, b), surface(x, 1 - b), surface(x, 1 - a)], [towards, 0, 0]);
  }
  skin.add(m, 0);
}

export function buildWings(kit: Kit): Wings {
  const made = [1, -1].map((side) => {
    const x = (v: V3): V3 => (side > 0 ? v : mirrorX(v));
    const flex = kit.joint(x([WING_ROOT, wingAt(WING_ROOT).y, 0]), [0, 0, 1]);
    const hinge = (from: number, to: number): { joint: Joint; axis: V3 } => {
      const [a, b] = [hingeAt(from), hingeAt(to)];
      // Both sides' axes point to the right.
      const axis = unit(side > 0 ? sub(b, a) : sub(mirrorX(a), mirrorX(b)));
      const slide = unit([0, -0.3, 1]);
      return { joint: kit.joint(x(scale(add(a, b), 0.5)), axis, flex, slide), axis };
    };
    const flap = hinge(WING_ROOT + 0.05, FLAP_END);
    const aileron = hinge(FLAP_END + 0.02, AILERON_END);
    buildHalf(kit, side, flex, flap.joint, aileron.joint);
    return { flex, flap: flap.joint, aileron: aileron.joint, strut: buildStrut(kit, side) };
  });
  centre(kit);
  underLetters(kit, made[1]!.flex);
  const [r, l] = [made[0]!, made[1]!];
  return {
    flex: [r.flex, l.flex],
    flaps: [r.flap, l.flap],
    ailerons: [r.aileron, l.aileron],
    struts: [r.strut, l.strut],
  };
}

function buildHalf(kit: Kit, side: number, flex: Joint, flap: Joint, aileron: Joint): void {
  const move = side > 0 ? (v: V3): V3 => v : mirrorX;
  const put = (paint: Parameters<Kit["skin"]>[0], joint: Joint, from: Skin): void => {
    kit.skin(paint, joint).append(from, move, move);
  };
  const gapIn = WING_ROOT + 0.05;
  const hingeT = at(HINGE);
  /** The fixed wing from `from` to `to`, back to `back` (chord parameter on top). */
  const fixed = (from: number, to: number, back: number, count: number, joint: Joint): void => {
    const xs =
      to > ROUND
        ? [...steps(from, ROUND, 2), ...eased(ROUND, SPAN, 16).slice(1)]
        : steps(from, to, count);
    const colored = to > 4;
    const top = steps(back, NOSE_STRIP, 13);
    const nose = steps(NOSE_STRIP, 1 - NOSE_STRIP, 10);
    const bottom = steps(1 - NOSE_STRIP, 1 - back, 9);
    const skins = { base: new Skin(), band: new Skin(), chip: new Skin(), chipBand: new Skin() };
    for (const [ts, plain, tipped] of [
      [top, "base", "band"],
      [nose, "chip", "chipBand"],
      [bottom, "base", "band"],
    ] as const) {
      skins[plain].patch(skinned, xs, ts, colored ? { keep: [(p) => -TIP(p)] } : {});
      if (colored) skins[tipped].patch(skinned, xs, ts, { keep: [TIP] });
    }
    for (const [paint, skin] of Object.entries(skins))
      put(paint as keyof typeof skins, joint, skin);
  };
  fixed(0, WING_ROOT, 0, 2, kit.root);
  fixed(WING_ROOT, gapIn, 0, 1, flex);
  fixed(gapIn, FLAP_END, hingeT, 14, flex);
  fixed(FLAP_END, AILERON_END, hingeT, 16, flex);
  fixed(AILERON_END, SPAN, 0, 10, flex);

  // The spar's wall in the gap, and the ribs at its ends.
  const wall = new Skin();
  const inner: Surface = (x, k) => {
    const p = skinned(x, lerp(hingeT, 1 - hingeT, k));
    const a = skinned(x, hingeT);
    const b = skinned(x, 1 - hingeT);
    const y = lerp(a[1], b[1], k);
    return [p[0], y, lerp(a[2], b[2], k) - Math.sin(k * Math.PI) * 0.035];
  };
  outward(wall, inner, steps(gapIn, AILERON_END, 24), steps(0, 1, 6), [2.8, 0.93, -3]);
  put("gap", flex, wall);
  const ribs = new Skin();
  rib(ribs, skinned, gapIn, hingeT, 1);
  rib(ribs, skinned, AILERON_END, hingeT, -1);
  put("base", flex, ribs);

  for (const [joint, from, to] of [
    [flap, gapIn + 0.012, FLAP_END - 0.008],
    [aileron, FLAP_END + 0.012, AILERON_END - 0.012],
  ] as const) {
    const surface = flapSurface(from, to);
    const skin = new Skin();
    const xs = steps(from, to, 16);
    const x = (from + to) / 2;
    const [over, under] = [skinned(x, at(0.86)), skinned(x, 1 - at(0.86))];
    const middle: V3 = [x, (over[1] + under[1]) / 2, over[2]];
    // Sharp where the nose begins: three patches.
    for (const [a, b, n] of [
      [0, 1, 6],
      [1, 2, 8],
      [2, 3, 6],
    ] as const)
      outward(skin, surface, xs, steps(a, b, n), middle);
    put("base", joint, skin);
    const ends = new Mesher();
    for (const [end, towards] of [
      [from, -1],
      [to, 1],
    ] as const) {
      const ring = steps(0, 3, 24).map((k) => surface(end, k));
      ends.face(ring.slice(0, -1), [towards, 0, 0]);
    }
    const capped = new Skin().add(ends, 0);
    put("base", joint, capped);
    // Static wicks at the trailing edge.
    if (joint === aileron) {
      const wicks = new Mesher();
      for (const station of [4.3, 4.65, 4.95]) {
        const e = skinned(station, 0);
        wicks.pipe([e, add(e, [0, -0.004, 0.11])], 0.0035, 5);
      }
      put("matt", joint, new Skin().add(wicks, 50));
    }
  }

  // Flap tracks: a slim canoe under each.
  const tracks = new Skin();
  for (const x of [1.0, 2.45]) {
    const under = skinned(x, 1 - at(0.74));
    loft(
      tracks,
      (s) => ({
        at: [x, under[1] - 0.026 - 0.02 * s, under[2] - 0.2 + 0.52 * s],
        u: [1, 0, 0],
        v: [0, 1, 0],
        a: 0.022 * Math.sin(Math.PI * (0.04 + 0.94 * s)) ** 0.6,
        b: 0.035 * Math.sin(Math.PI * (0.04 + 0.94 * s)) ** 0.6,
      }),
      eased(0, 1, 10),
      10,
    );
  }
  put("base", flex, tracks);

  // On top: rib seams, the walkway's edge, the fuel cap.
  const lines = new Mesher();
  const h: readonly [number, number] = [1e-3, 1e-3];
  const run = (
    surface: Surface,
    from: V3 | [number, number],
    to: [number, number],
    width: number,
    lift: number,
  ): void => {
    const path = steps(0, 1, 40).map((u): [number, number] => [
      lerp(from[0]!, to[0], u),
      lerp(from[1]!, to[1], u),
    ]);
    ribbon(lines, surface, path, width, lift, h);
  };
  // The ribbons face with cross(d/dx, d/dt), which is the wing's inside: turn x around.
  const turned: Surface = (x, t) => skinned(x, t);
  const flip = normalOf(turned, 2, 0.25, 1e-3, 1e-3)[1] < 0;
  const face: Surface = flip ? (x, t) => skinned(-x, t) : turned;
  const sx = flip ? -1 : 1;
  for (const x of [1.45, 2.9, 4.0]) {
    run(face, [sx * x, NOSE_STRIP], [sx * x, at(0.73)], 0.004, 0.0025);
    run(face, [sx * x, 1 - at(0.73)], [sx * x, 1 - NOSE_STRIP], 0.004, 0.0025);
  }
  run(face, [sx * WING_ROOT, at(0.45)], [sx * 4.9, at(0.45)], 0.004, 0.0025);
  put("gap", flex, new Skin().add(lines, 0));
  const cap = skinned(1.25, at(0.3));
  const caps = new Skin();
  revolve(
    caps,
    [
      [-0.008, 0.045],
      [0.007, 0.04],
      [0.009, 0.022],
      [0.009, 0],
    ],
    cap,
    [0, 1, 0],
    16,
  );
  revolve(
    caps,
    [
      [0.009, 0.016],
      [0.016, 0.012],
      [0.016, 0],
    ],
    cap,
    [0, 1, 0],
    8,
  );
  put("chrome", flex, caps);

  // Tie-down ring beside the strut.
  const ring = new Mesher();
  const under = skinned(2.78, 1 - at(0.36));
  ring.pipe(
    steps(0, Math.PI * 2, 12).map((a): V3 => [
      under[0],
      under[1] - 0.026 + Math.cos(a) * 0.028,
      under[2] + Math.sin(a) * 0.028,
    ]),
    0.005,
    5,
  );
  put("steel", flex, new Skin().add(ring, 50));

  if (side < 0) {
    // Pitot tube, L-shaped, under the left wing.
    const foot = skinned(2.72, 1 - at(0.2));
    const pitot = new Mesher();
    pitot.pipe(
      [
        foot,
        add(foot, [0, -0.13, 0.01]),
        add(foot, [0, -0.15, -0.03]),
        add(foot, [0, -0.15, -0.2]),
      ],
      0.009,
      8,
    );
    put("chrome", flex, new Skin().add(pitot, 40));
    // Landing light behind a clear cover in the nose of the left wing.
    const frame = new Mesher();
    const xs = steps(3.55, 3.95, 8);
    const loop: [number, number][] = [
      ...xs.map((x): [number, number] => [x, at(0.055)]),
      ...xs.toReversed().map((x): [number, number] => [x, 1 - at(0.055)]),
      [3.55, at(0.055)],
    ];
    ribbon(
      frame,
      face === turned ? skinned : face,
      loop.map(([x, t]) => [sx * x, t]),
      0.014,
      0.003,
      h,
      0.02,
    );
    put("alloy", flex, new Skin().add(frame, 0));
  }
}

/** The strut of streamlined section, with a fairing at each end. */
function buildStrut(kit: Kit, side: number): Joint {
  const x = (v: V3): V3 => (side > 0 ? v : mirrorX(v));
  const foot: V3 = [0.5, -0.46, -0.02];
  const head = skinned(2.62, 1 - at(0.3));
  const top: V3 = [head[0], head[1] + 0.02, head[2]];
  const joint = kit.joint(x(foot), [0, 0, 1]);
  const skin = new Skin();
  rod(skin, foot, top, 0.062, 0.022, [0, 0, 1], 18, 1);
  const along = unit(sub(top, foot));
  for (const [end, dir] of [
    [add(foot, scale(along, 0.1)), 1],
    [add(top, scale(along, -0.04)), -1],
  ] as const) {
    rod(
      skin,
      add(end, scale(along, -0.11 * dir)),
      add(end, scale(along, 0.14 * dir)),
      (s) => lerp(0.11, 0.063, Math.sqrt(s)),
      (s) => lerp(0.05, 0.0225, Math.sqrt(s)),
      [0, 0, 1],
      18,
      6,
    );
  }
  kit.skin("base", joint).append(skin, x, x);
  return joint;
}

/** Roof fairing: covers the joint behind the wing and along its sides. */
function centre(kit: Kit): void {
  loft(
    kit.skin("base"),
    (s) => {
      const z = 0.55 + 1.0 * s;
      const w = 0.5 * (1 - s ** 2.2) + 0.03;
      const top = lerp(0.918, 0.73, s ** 1.3);
      const low = lerp(0.79, 0.69, s);
      return {
        at: [0, low, z],
        u: [1, 0, 0],
        v: [0, 1, 0],
        a: w,
        b: Math.max(0.012, top - low),
        square: 2.6,
      };
    },
    steps(0, 1, 18),
    32,
  );
  // Rubbing strips where the wing sits on the cabin's sides.
  for (const side of [-1, 1]) {
    loft(
      kit.skin("base"),
      (s) => {
        const z = -0.52 + 1.45 * s;
        const fat = Math.sin(Math.PI * (0.03 + 0.94 * s)) ** 0.5;
        return {
          at: [side * 0.525, 0.835 - 0.04 * s, z],
          u: [1, 0, 0],
          v: [0, 1, 0],
          a: 0.07 * fat,
          b: 0.05 * fat,
        };
      },
      eased(0, 1, 16),
      14,
    );
  }
}

/** The registration under the left wing, readable from below with the nose up. */
function underLetters(kit: Kit, flex: Joint): void {
  // Outboard of the strut, which would cross it.
  const size = 0.55;
  const width = textWidth(REGISTRATION, size);
  const squeeze = Math.min(1, 1.82 / width);
  const mesher = new Mesher();
  for (const polygon of glyphs(REGISTRATION, size)) {
    const spot = (u: number, v: number): V3 => {
      const x = -(2.8 + (width - u) * squeeze);
      const { front, chord } = wingAt(-x);
      const share = (front + 0.16 + 0.55 - v - front) / chord;
      const p = skinned(-x, 1 - at(Math.min(0.72, Math.max(0.04, share))));
      return [x, p[1] - 0.004, p[2]];
    };
    drape(mesher, polygon, spot, () => [0, -1, 0], 0.07);
  }
  kit.skin("band", flex).add(mesher, 0);
}
