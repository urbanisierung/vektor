/** The square wing: flaps, ailerons, two struts a side, tips, and what hangs on it. */
import { add, Mesher, scale, sub, unit, type V3 } from "@vektor/shell";
import type { Joint } from "../rig";
import { Skin, steps, type Surface } from "../shape";
import { drape, eased, lerp, loft, mirrorX, outward, revolve, ribbon, rod } from "../kite/kit";
import { type Kit, lettering, TIP } from "./kit";
import type { PaintName } from "./materials";
import { AILERON_END, FLAP_END, HINGE, SPAN, wing, wingAt } from "./shape";

/** Where the wing leaves the fuselage and starts to bend. */
export const WING_ROOT = 0.66;
const ROUND = 5.16;

/** The wing with its rounded tip: the last stretch draws in from both edges. */
export const skinned: Surface = (x, t) => {
  const p = wing(x, t);
  const ripple =
    Math.max(0, Math.sin((x / 0.36) * Math.PI * 2)) *
    Math.sin(Math.PI * Math.abs(1 - 2 * t)) *
    0.0011;
  const y = p[1] + (t < 0.5 ? ripple : -ripple);
  if (x <= ROUND) return [p[0], y, p[2]];
  const f = Math.min(1, (x - ROUND) / (SPAN - ROUND));
  const keep = Math.sqrt(1 - 0.96 * f * f);
  const { front, chord, y: line } = wingAt(x);
  return [x, line + (y - line) * keep, front + chord * (1 - keep) * 0.45 + (p[2] - front) * keep];
};

/** The parameter `t` on top at a share of the chord; below it is 1 - t. */
export const at = (share: number): number => (1 - Math.acos(1 - 2 * share) / Math.PI) / 2;
const NOSE_STRIP = at(0.035);

const hingeAt = (x: number): V3 => {
  const top = skinned(x, at(HINGE));
  const low = skinned(x, 1 - at(HINGE));
  return [x, (top[1] + low[1]) / 2, top[2]];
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

/** Closes a wing section at `x`, facing `towards`, from a chord parameter round the nose. */
function rib(skin: Skin, x: number, tTop: number, towards: number): void {
  const m = new Mesher();
  for (let i = 0; i < 12; i++) {
    const a = lerp(tTop, 0.5, i / 12);
    const b = lerp(tTop, 0.5, (i + 1) / 12);
    m.face([skinned(x, a), skinned(x, b), skinned(x, 1 - b), skinned(x, 1 - a)], [towards, 0, 0]);
  }
  skin.add(m, 0);
}

export function buildWings(kit: Kit): Wings {
  const made = [1, -1].map((side) => {
    const x = (v: V3): V3 => (side > 0 ? v : mirrorX(v));
    const flex = kit.joint(x([WING_ROOT, wingAt(WING_ROOT).y, 0]), [0, 0, 1]);
    const hinge = (from: number, to: number): Joint => {
      const [a, b] = [hingeAt(from), hingeAt(to)];
      const axis = unit(side > 0 ? sub(b, a) : sub(mirrorX(a), mirrorX(b)));
      return kit.joint(x(scale(add(a, b), 0.5)), axis, flex, unit([0, -0.3, 1]));
    };
    const flap = hinge(WING_ROOT + 0.05, FLAP_END);
    const aileron = hinge(FLAP_END + 0.02, AILERON_END);
    buildHalf(kit, side, flex, flap, aileron);
    return { flex, flap, aileron, strut: buildStruts(kit, side) };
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
  const put = (paint: PaintName, joint: Joint, from: Skin): void => {
    kit.skin(paint, joint).append(from, move, move);
  };
  const gapIn = WING_ROOT + 0.05;
  const hingeT = at(HINGE);
  const fixed = (from: number, to: number, back: number, count: number, joint: Joint): void => {
    const xs =
      to > ROUND
        ? [...steps(from, ROUND, 3), ...eased(ROUND, SPAN, 14).slice(1)]
        : steps(from, to, count);
    const colored = to > 4;
    const top = steps(back, NOSE_STRIP, 10);
    const nose = steps(NOSE_STRIP, 1 - NOSE_STRIP, 10);
    const bottom = steps(1 - NOSE_STRIP, 1 - back, 7);
    const skins = {
      wing: new Skin(),
      trim: new Skin(),
      wingChip: new Skin(),
      trimChip: new Skin(),
    };
    for (const [ts, plain, tipped] of [
      [top, "wing", "trim"],
      [nose, "wingChip", "trimChip"],
      [bottom, "wing", "trim"],
    ] as const) {
      skins[plain].patch(skinned, xs, ts, colored ? { keep: [(p) => -TIP(p)] } : {});
      if (colored) skins[tipped].patch(skinned, xs, ts, { keep: [TIP] });
    }
    for (const [paint, skin] of Object.entries(skins)) put(paint as PaintName, joint, skin);
  };
  fixed(0, WING_ROOT, 0, 2, kit.root);
  fixed(WING_ROOT, gapIn, 0, 1, flex);
  fixed(gapIn, FLAP_END, hingeT, 12, flex);
  fixed(FLAP_END, AILERON_END, hingeT, 12, flex);
  fixed(AILERON_END, SPAN, 0, 10, flex);

  // The spar's wall in the gap, and the ribs at its ends.
  const wall = new Skin();
  const inner: Surface = (x, k) => {
    const a = skinned(x, hingeT);
    const b = skinned(x, 1 - hingeT);
    return [a[0], lerp(a[1], b[1], k), lerp(a[2], b[2], k) - Math.sin(k * Math.PI) * 0.035];
  };
  outward(wall, inner, steps(gapIn, AILERON_END, 12), steps(0, 1, 6), [2.8, 0.88, -3]);
  put("gap", flex, wall);
  const ribs = new Skin();
  rib(ribs, gapIn, hingeT, 1);
  rib(ribs, AILERON_END, hingeT, -1);
  put("wing", flex, ribs);

  for (const [joint, from, to] of [
    [flap, gapIn + 0.012, FLAP_END - 0.008],
    [aileron, FLAP_END + 0.012, AILERON_END - 0.012],
  ] as const) {
    const surface = flapSurface(from, to);
    const skin = new Skin();
    const xs = steps(from, to, 14);
    const x = (from + to) / 2;
    const [over, under] = [skinned(x, at(0.86)), skinned(x, 1 - at(0.86))];
    const middle: V3 = [x, (over[1] + under[1]) / 2, over[2]];
    for (const [a, b, n] of [
      [0, 1, 6],
      [1, 2, 8],
      [2, 3, 6],
    ] as const)
      outward(skin, surface, xs, steps(a, b, n), middle);
    put("wing", joint, skin);
    const ends = new Mesher();
    for (const [end, towards] of [
      [from, -1],
      [to, 1],
    ] as const) {
      const ring = steps(0, 3, 24).map((k) => surface(end, k));
      ends.face(ring.slice(0, -1), [towards, 0, 0]);
    }
    put("wing", joint, new Skin().add(ends, 0));
    // Hinge brackets under the gap.
    const hinges = new Mesher();
    for (const u of [0.12, 0.5, 0.88]) {
      const station = lerp(from, to, u);
      const low = skinned(station, 1 - at(HINGE - 0.02));
      hinges.box([station, low[1] - 0.012, low[2] + 0.02], [0.012, 0.016, 0.055], 0.006);
    }
    put("steel", flex, new Skin().add(hinges, 30));
    if (joint === aileron) {
      const wicks = new Mesher();
      for (const station of [4.35, 4.68, 4.98]) {
        const e = skinned(station, 0);
        wicks.pipe([e, add(e, [0, -0.004, 0.12])], 0.0035, 5);
      }
      put("matt", joint, new Skin().add(wicks, 50));
    }
  }

  // On top: rib seams, the spar's line, fuel cap. The ribbons face with cross(d/dx, d/dt), which is the wing's inside.
  const lines = new Mesher();
  const face: Surface = (x, t) => skinned(-x, t);
  const run = (from: [number, number], to: [number, number], width: number): void => {
    const path = steps(0, 1, 30).map((u): [number, number] => [
      -lerp(from[0], to[0], u),
      lerp(from[1], to[1], u),
    ]);
    ribbon(lines, face, path, width, 0.0028, [1e-3, 1e-3], 0.12);
  };
  for (const x of [1.3, 2.1, 2.95, 3.65, 4.35, 5.08]) {
    run([x, NOSE_STRIP], [x, at(0.72)], 0.0045);
    run([x, 1 - at(0.72)], [x, 1 - NOSE_STRIP], 0.0045);
  }
  run([WING_ROOT, at(0.42)], [5.08, at(0.42)], 0.0045);
  run([WING_ROOT, 1 - at(0.42)], [5.08, 1 - at(0.42)], 0.0045);
  run([WING_ROOT, at(0.1)], [5.08, at(0.1)], 0.0035);
  put("gap", flex, new Skin().add(lines, 0));
  for (const x of [1.15, 1.75]) {
    const cap = skinned(x, at(0.3));
    const caps = new Skin();
    revolve(
      caps,
      [
        [-0.008, 0.052],
        [0.008, 0.047],
        [0.01, 0.024],
        [0.01, 0],
      ],
      cap,
      [0, 1, 0],
      18,
    );
    revolve(
      caps,
      [
        [0.01, 0.017],
        [0.018, 0.012],
        [0.018, 0],
      ],
      cap,
      [0, 1, 0],
      8,
    );
    put("chrome", flex, caps);
  }
  const ring = new Mesher();
  const under = skinned(3.35, 1 - at(0.38));
  ring.pipe(
    steps(0, Math.PI * 2, 12).map((a): V3 => [
      under[0],
      under[1] - 0.026 + Math.cos(a) * 0.028,
      under[2] + Math.sin(a) * 0.028,
    ]),
    0.0055,
    5,
  );
  put("steel", flex, new Skin().add(ring, 50));

  if (side < 0) {
    const foot = skinned(3.55, 1 - at(0.2));
    const pitot = new Mesher();
    pitot.pipe(
      [
        foot,
        add(foot, [0, -0.13, 0.01]),
        add(foot, [0, -0.15, -0.03]),
        add(foot, [0, -0.15, -0.22]),
      ],
      0.01,
      8,
    );
    put("chrome", flex, new Skin().add(pitot, 40));
    // The landing light's frame in the leading edge.
    const frame = new Mesher();
    const xs = steps(3.75, 4.2, 8);
    const loop: [number, number][] = [
      ...xs.map((x): [number, number] => [-x, at(0.05)]),
      ...xs.toReversed().map((x): [number, number] => [-x, 1 - at(0.05)]),
      [-3.75, at(0.05)],
    ];
    ribbon(frame, face, loop, 0.016, 0.0035, [1e-3, 1e-3], 0.02);
    put("alloy", flex, new Skin().add(frame, 0));
  }
}

/** Two struts in a V from the lower longeron to both spars, with a jury strut each. */
function buildStruts(kit: Kit, side: number): Joint {
  const x = (v: V3): V3 => (side > 0 ? v : mirrorX(v));
  const foot: V3 = [0.6, -0.6, 0.02];
  const joint = kit.joint(x(foot), [0, 0, 1]);
  const skin = new Skin();
  const fittings = new Mesher();
  for (const [share, dz] of [
    [0.17, -0.09],
    [0.6, 0.09],
  ] as const) {
    const head = skinned(3.05, 1 - at(share));
    const from = add(foot, [0, 0, dz]);
    const top: V3 = [head[0], head[1] + 0.015, head[2]];
    rod(skin, from, top, 0.066, 0.023, [0, 0, 1], 16);
    const along = unit(sub(top, from));
    for (const [end, dir] of [
      [add(from, scale(along, 0.1)), 1],
      [add(top, scale(along, -0.04)), -1],
    ] as const)
      rod(
        skin,
        add(end, scale(along, -0.11 * dir)),
        add(end, scale(along, 0.14 * dir)),
        (s) => lerp(0.115, 0.067, Math.sqrt(s)),
        (s) => lerp(0.052, 0.0235, Math.sqrt(s)),
        [0, 0, 1],
        16,
        5,
      );
    // Jury strut to the wing above.
    const mid = add(from, scale(sub(top, from), 0.62));
    const above = skinned(mid[0], 1 - at(share));
    fittings.pipe([mid, [mid[0], above[1] + 0.008, above[2]]], 0.011, 6);
  }
  kit.skin("wing", joint).append(skin, x, x);
  kit.skin("steel", joint).append(new Skin().add(fittings, 40), x, x);
  return joint;
}

/** Covers the roof behind the wing, and seals its sides. */
function centre(kit: Kit): void {
  loft(
    kit.skin("upper"),
    (s) => {
      const z = 0.75 + 1.25 * s;
      const w = 0.55 * (1 - s ** 2.2) + 0.04;
      const top = lerp(0.915, 0.77, s ** 1.2);
      const low = lerp(0.8, 0.73, s);
      return {
        at: [0, low, z],
        u: [1, 0, 0],
        v: [0, 1, 0],
        a: w,
        b: Math.max(0.012, top - low),
        square: 2.8,
      };
    },
    steps(0, 1, 16),
    32,
  );
  for (const side of [-1, 1])
    loft(
      kit.skin("upper"),
      (s) => {
        const z = -0.54 + 1.58 * s;
        const fat = Math.sin(Math.PI * (0.03 + 0.94 * s)) ** 0.5;
        return {
          at: [side * 0.61, 0.822 - 0.04 * s, z],
          u: [1, 0, 0],
          v: [0, 1, 0],
          a: 0.07 * fat,
          b: 0.05 * fat,
        };
      },
      eased(0, 1, 14),
      12,
    );
}

/** The registration under the left wing. */
function underLetters(kit: Kit, flex: Joint): void {
  const size = 0.56;
  const { width, shapes } = lettering(size);
  const mesher = new Mesher();
  for (const polygon of shapes) {
    const spot = (u: number, v: number): V3 => {
      const x = 1.2 + (width - u) * 0.98;
      const share = (0.16 + 0.55 - v) / wingAt(x).chord;
      const p = skinned(x, 1 - at(Math.min(0.72, Math.max(0.04, share))));
      return [-x, p[1] - 0.006, p[2]];
    };
    drape(mesher, polygon, spot, () => [0, -1, 0], 0.14);
  }
  kit.skin("wingLetter", flex).add(mesher, 0);
}
