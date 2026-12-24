/** The boom with its drive shaft, the fin with the tail rotor's guard, the stabiliser. */
import { glyphs, Mesher, textWidth, type V3 } from "@vektor/shell";
import { airfoil, curve, steps, type Surface } from "../shape";
import { drape, eased, outward, revolve, ribbon } from "../kite/kit";
import { outsideCabin } from "./body";
import { type Kit, screw } from "./kit";
import { BAND, NOT_BAND } from "./livery";
import { REGISTRATION } from "./materials";
import { BOOM, boomAt, TAIL_HUB, TAIL_RADIUS } from "./shape";

/** `t` 0..1 around, from below. */
const boom: Surface = (z, t) => {
  const [y, r] = boomAt(z);
  const a = t * Math.PI * 2;
  return [-r * Math.sin(a), y - r * Math.cos(a), z];
};

const uv = (z: number, t: number) => [z, t] as const;
const top = (z: number, lift: number): V3 => [0, boomAt(z)[0] + boomAt(z)[1] + lift, z];

function buildBoom(kit: Kit): void {
  const zz = [...steps(BOOM.from, 2.4, 8), ...steps(2.4, BOOM.to, 14).slice(1)];
  const tt = steps(0, 1, 24);
  kit.skin("base").patch(boom, zz, tt, { keep: [outsideCabin, NOT_BAND], uv });
  kit.skin("band").patch(boom, zz, tt, { keep: [outsideCabin, BAND], uv });
  revolve(
    kit.skin("base"),
    [
      [0, boomAt(BOOM.to)[1]],
      [0.05, 0.05],
      [0.07, 0],
    ],
    [0, boomAt(BOOM.to)[0], BOOM.to],
    [0, 0, 1],
    24,
  );

  // Joints of its sections, with their rivets.
  const rings = new Mesher();
  const rivets = kit.skin("alloy");
  for (const z of [2.45, 3.3, 4.25, 5.05]) {
    ribbon(
      rings,
      boom,
      steps(0, 1, 24).map((t): [number, number] => [z, t]),
      0.03,
      0.0018,
      [1e-3, 1e-4],
      0.01,
    );
    for (let i = 0; i < 12; i++) {
      const t = (i + 0.5) / 12;
      const a = t * Math.PI * 2;
      const p = boom(z, t);
      screw(
        rivets,
        [p[0] * 1.015, p[1] - 0.0022 * Math.cos(a), z],
        [-Math.sin(a), -Math.cos(a), 0],
        0.005,
      );
    }
  }
  kit.skin("alloy").add(rings, 40);

  // The cover of the drive shaft along the top, its bearings and its joint.
  const cover = new Mesher();
  cover.pipe(
    [1.9, 2.8, 3.8, 4.8, 5.3].map((z) => top(z, 0.012)),
    0.032,
    10,
  );
  kit.skin("cast").add(cover, 50);
  for (const z of [2.2, 2.9, 3.75, 4.55, 5.3]) {
    revolve(
      kit.skin("alloy"),
      [
        [-0.022, 0.034],
        [-0.02, 0.042],
        [0.02, 0.042],
        [0.022, 0.034],
      ],
      top(z, 0.012),
      [0, 0, 1],
      14,
    );
    for (const side of [-1, 1])
      screw(rivets, [side * 0.043, top(z, 0.012)[1] - 0.02, z], [side, 0.4, 0], 0.008);
  }

  // The registration on both sides.
  const size = 0.12;
  const width = textWidth(REGISTRATION, size);
  const z0 = 2.55;
  const letters = new Mesher();
  for (const side of [-1, 1])
    for (const glyph of glyphs(REGISTRATION, size)) {
      drape(
        letters,
        glyph,
        (u, v) => {
          const z = side < 0 ? z0 + u : z0 + width - u;
          const [y, r] = boomAt(z);
          const a = -0.08 + v / r;
          return [side * (r + 0.0028) * Math.cos(a), y + (r + 0.0028) * Math.sin(a), z];
        },
        () => [side, 0.2, 0],
        0.025,
      );
    }
  kit.skin("stripe").add(letters, 40);
}

/** Height: the nose's z and the chord. */
const FIN = curve([
  [0.24, 5.55, 0.22],
  [0.45, 5.4, 0.37],
  [0.72, 5.24, 0.5],
  [1.05, 5.4, 0.42],
  [1.36, 5.6, 0.3],
]);
const fin: Surface = (h, t) => {
  const [front, chord] = FIN(h) as [number, number];
  // Rounded off at both ends.
  const end = Math.min(1, Math.min(h - 0.23, 1.37 - h) / 0.05);
  const k = Math.sqrt(Math.max(0, end * (2 - end)));
  const [along, up] = airfoil(t, 0.11, 0);
  return [up * chord * k, h, front + (0.5 + (along - 0.5) * (0.75 + 0.25 * k)) * chord];
};

const PLANE = { y: 0.65, front: 3.55, chord: 0.34, span: 0.78 };
const plane =
  (side: number): Surface =>
  (x, t) => {
    const chord = PLANE.chord * (1 - 0.18 * (x / PLANE.span));
    const [along, up] = airfoil(t, 0.11, 0);
    return [side * x, PLANE.y + up * chord, PLANE.front + 0.04 * (x / PLANE.span) + along * chord];
  };
/** The small fin at the stabiliser's end. */
const plate =
  (side: number): Surface =>
  (h, t) => {
    const k = Math.sqrt(Math.max(0.02, 1 - (h / 0.24) ** 2));
    const chord = 0.3 * (0.55 + 0.45 * k);
    const [along, up] = airfoil(t, 0.08, 0);
    return [
      side * PLANE.span + up * chord * k,
      PLANE.y + h,
      PLANE.front + 0.05 + (1 - k) * 0.1 + along * chord + h * 0.25,
    ];
  };

export function buildTail(kit: Kit): void {
  buildBoom(kit);
  const hs = [0.232, 0.245, 0.27, ...steps(0.31, 1.08, 10), 1.2, 1.3, 1.34, 1.358, 1.368];
  const around = [...eased(0, 0.5, 14), ...eased(0.5, 1, 14).slice(1)];
  outward(
    kit.skin("base"),
    fin,
    hs.filter((h) => h <= 1.08),
    around,
    [0, 0.7, 5.5],
  );
  outward(kit.skin("band"), fin, [1.08, 1.2, 1.3, 1.34, 1.358, 1.368], around, [0, 1.15, 5.65]);
  for (const side of [-1, 1]) {
    outward(kit.skin("base"), plane(side), steps(0.03, PLANE.span, 5), around, [
      side * 0.4,
      PLANE.y,
      PLANE.front + 0.15,
    ]);
    outward(
      kit.skin("band"),
      plate(side),
      [-0.237, -0.22, -0.18, -0.1, 0, 0.1, 0.18, 0.22, 0.237],
      around,
      [side * PLANE.span, PLANE.y, PLANE.front + 0.2],
    );
  }

  // Gearbox of the tail rotor, with its cap and bolts.
  const [hx, hy, hz] = TAIL_HUB;
  revolve(
    kit.skin("cast"),
    [
      [-0.02, 0.085],
      [0.07, 0.082],
      [0.1, 0.055],
      [0.17, 0.035],
      [0.18, 0],
    ],
    [0, hy, hz],
    [-1, 0, 0],
    20,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    screw(
      kit.skin("alloy"),
      [-0.071, hy + Math.cos(a) * 0.068, hz + Math.sin(a) * 0.068],
      [-1, 0, 0],
      0.009,
    );
  }
  const shaft = new Mesher();
  shaft.pipe(
    [
      [-0.1, hy, hz],
      [hx, hy, hz],
    ],
    0.018,
    10,
  );
  kit.skin("steel").add(shaft, 40);

  // The guard: a hoop below and behind the tail rotor, held by two struts.
  const R = TAIL_RADIUS + 0.085;
  const hoop = (a: number): V3 => [hx, hy + Math.sin(a) * R, hz + Math.cos(a) * R];
  const guard = new Mesher();
  guard.pipe(
    steps(-2.25, -0.02, 20).map((a) => hoop(a)),
    0.016,
    8,
  );
  guard.pipe([hoop(-2.25), [-0.05, 0.62, 4.98]], 0.013, 8);
  guard.pipe([hoop(-1.3), [-0.01, 0.3, 5.68]], 0.013, 8);
  guard.pipe([hoop(-0.02), [-0.02, 0.69, 5.74]], 0.013, 8);
  kit.skin("skid").add(guard, 50);
}
