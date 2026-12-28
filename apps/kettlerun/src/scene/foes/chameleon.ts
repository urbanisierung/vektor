/** A chameleon: two turrets for eyes, a curled tail, and a tongue that is longer than all of it. Red before it strikes. */
import type { V3 } from "@vektor/shell";
import { TONGUE } from "../../core/world";
import { ball } from "../../look/forms";
import { Model, random } from "../../look/kit";
import { tones } from "./eyes";
import { type Cut, limb, loft, smooth, spike, spot } from "./shape";
import { type Breed, hideAll } from "./types";

const clamp = (v: number, most: number): number => Math.max(-most, Math.min(most, v));
/** Height of its mouth: that of the rules. */
const MOUTH = 0.66;
/** Where the head hangs on the body. */
const NECK: V3 = [0, 0.62, 0.36];

export const chameleon: Breed = (kit, rig, count) => {
  const { stuff } = kit;
  const skin = (colour: number, more = {}) =>
    stuff.of("clay", colour, { tiling: 1.6, roughness: 0.62, ...more });
  const hot = { emissive: [0.16, 0.012, 0] as [number, number, number] };
  const calm = {
    main: skin(0x74b83e),
    belly: skin(0xb9d474),
    band: skin(0x2f8f72),
    crest: skin(0xe0c04a),
  };
  const angry = {
    main: skin(0xe03a1e, hot),
    belly: skin(0xf0a03c, hot),
    band: skin(0x8c1420, hot),
    crest: skin(0xf6d64a, hot),
  };
  const tone = tones(kit);
  const iris = stuff.plain({ baseColor: [0.95, 0.62, 0.08], roughness: 0.2, clearcoat: 1 });
  const flesh = stuff.plain({ baseColor: [0.85, 0.22, 0.28], roughness: 0.25, clearcoat: 0.8 });
  const dark = stuff.plain({ baseColor: [0.09, 0.012, 0.02], roughness: 0.6 });

  /** Looks along z; `fat` makes the red one lie just over the green one. */
  const body = (c: typeof calm, fat: number): Model => {
    const m = new Model();
    const luck = random(3);
    const cuts = smooth<Cut>(
      [
        [-0.56, 0.38, 0.05, 0.06],
        [-0.42, 0.45, 0.11, 0.16],
        [-0.2, 0.55, 0.165, 0.28],
        [0.04, 0.6, 0.175, 0.31],
        [0.26, 0.61, 0.14, 0.22],
        [0.42, 0.62, 0.11, 0.13],
      ],
      5,
    ).map(([z, y, rx, ry]): Cut => [z, y, rx + fat, ry + fat]);
    loft((z) => m.round(Math.sin(z * 21 + 0.5) > 0.45 ? c.band : c.main), cuts, 22);
    // Its belly, paler, and beads all over the flanks.
    ball(m.round(c.belly), [0, 0.42, 0], [0.13 + fat, 0.17 + fat, 0.34], 16);
    for (let i = 0; i < 70; i++) {
      const cut = cuts[3 + Math.floor(luck() * (cuts.length - 7))]!;
      const a = -0.5 + luck() * 1.7;
      const side = i % 2 ? 1 : -1;
      const out: V3 = [side * Math.cos(a), Math.sin(a), 0];
      spot(
        m.round(i % 5 ? c.main : c.crest),
        [out[0] * cut[2] * 0.99, cut[1] + out[1] * cut[3] * 0.99, cut[0]],
        out,
        0.022 + 0.02 * luck(),
        undefined,
        7,
      );
    }
    // A comb along its back.
    for (let i = 0; i < 13; i++) {
      const cut = cuts[Math.round(1 + (i / 12) * (cuts.length - 3))]!;
      const y = cut[1] + cut[3] - 0.015;
      spike(m.round(c.crest), [0, y, cut[0]], [0, y + 0.085, cut[0] - 0.05], 0.032, 5);
    }
    // The tail: down behind it and rolled up like a watch spring.
    const tail: V3[] = [
      [0, 0.4, -0.48],
      [0.02, 0.3, -0.62],
    ];
    for (let i = 0; i <= 34; i++) {
      const t = i / 34;
      const a = Math.PI + 0.5 - t * 11.5;
      const r = 0.3 * (1 - 0.88 * t);
      tail.push([0.04 + 0.05 * Math.sin(t * 3), 0.5 + Math.cos(a) * r, -0.8 - Math.sin(a) * r]);
    }
    limb(m.round(c.main), tail, (t) => 0.095 * (1 - t) ** 0.7 + 0.02 + fat * (1 - t), 10);
    // Legs with elbows out and mittens for feet.
    for (const side of [-1, 1])
      for (const [z, way] of [
        [0.26, 1],
        [-0.3, -1],
      ] as const) {
        limb(
          m.round(c.main),
          [
            [side * 0.12, 0.47, z],
            [side * 0.29, 0.34, z - way * 0.03],
            [side * 0.33, 0.27, z + way * 0.02],
            [side * 0.25, 0.09, z + way * 0.07],
            [side * 0.25, 0.04, z + way * 0.08],
          ],
          [0.075 + fat, 0.056 + fat, 0.052 + fat, 0.042 + fat, 0.05 + fat],
          9,
        );
        for (const a of [-0.55, 0.5])
          limb(
            m.round(c.band),
            [
              [side * 0.25, 0.05, z + way * 0.08],
              [side * (0.25 + Math.sin(a) * 0.09), 0.055, z + way * 0.08 + 0.09],
              [side * (0.25 + Math.sin(a) * 0.12), 0.012, z + way * 0.08 + 0.15],
            ],
            [0.045 + fat, 0.042 + fat, 0.02 + fat],
            7,
          );
      }
    return m;
  };
  /** Its origin is where the neck ends. */
  const head = (c: typeof calm, fat: number): Model => {
    const m = new Model();
    const cuts = smooth<Cut>(
      [
        [-0.13, 0.03, 0.1, 0.12],
        [0.02, 0.07, 0.19, 0.19],
        [0.18, 0.075, 0.185, 0.165],
        [0.34, 0.05, 0.135, 0.11],
        [0.46, 0.035, 0.075, 0.06],
        [0.5, 0.03, 0.02, 0.02],
      ],
      4,
    ).map(([z, y, rx, ry]): Cut => [z, y, rx + fat, ry + fat]);
    loft(() => m.round(c.main), cuts, 20);
    // The helmet: a fin that rises to the back.
    const fin = Array.from({ length: 9 }, (_, i): V3 => {
      const t = i / 8;
      return [0, 0.17 + 0.34 * t ** 1.25, 0.26 - 0.5 * t];
    });
    for (const side of [-1, 1]) {
      m.round(c.main).grid(
        [
          fin.map(([, y, z]): V3 => [0, y + fat, z]),
          fin.map(([, y, z], i): V3 => [
            side * (0.09 + 0.05 * Math.sin((i / 8) * 3) + fat),
            0.12 + (y - 0.12) * 0.42,
            z + 0.01,
          ]),
          fin.map(([, , z]): V3 => [side * (0.12 + fat), 0.04, z * 0.9]),
        ].map((row) => (side < 0 ? row : row.toReversed())),
      );
    }
    limb(
      m.round(c.crest),
      fin.map(([x, y, z]): V3 => [x, y + fat, z]),
      (t) => 0.018 + 0.016 * t + fat,
      7,
    );
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      for (const side of [-1, 1])
        ball(
          m.round(c.crest),
          [side * (0.165 - 0.07 * t + fat), 0.17 - 0.07 * t, 0.08 + 0.32 * t],
          [0.024, 0.02, 0.03],
          7,
        );
    }
    // A long mouth, a little pleased with itself.
    for (const side of [-1, 1])
      limb(
        m.round(dark),
        [
          [0, 0.0, 0.505],
          [side * (0.075 + fat), 0.0, 0.455],
          [side * (0.142 + fat), -0.012, 0.32],
          [side * (0.186 + fat), -0.012, 0.18],
          [side * (0.195 + fat), 0.03, 0.08],
        ],
        [0.011, 0.012, 0.012, 0.012, 0.006],
        5,
      );
    for (const side of [-1, 1])
      ball(m.round(dark), [side * 0.032, 0.075, 0.47], [0.012, 0.01, 0.012], 6);
    return m;
  };
  /** A turret that looks along z; its lid leaves a small round window. */
  const turret = (c: typeof calm, fat: number): Model => {
    const m = new Model();
    const cuts: Cut[] = [
      [-0.05, 0, 0.15 + fat, 0.15 + fat],
      [0.04, 0, 0.155 + fat, 0.155 + fat],
      [0.1, 0, 0.135 + fat, 0.135 + fat],
      [0.155, 0, 0.1 + fat, 0.1 + fat],
      [0.175, 0, 0.078 + fat, 0.078 + fat],
    ];
    ball(m.round(c.main), [0, 0, -0.02], [0.152 + fat, 0.152 + fat, 0.14 + fat], 16);
    cuts.forEach((cut, i) => {
      if (i > 0) loft(() => m.round(i % 2 ? c.belly : c.main), [cuts[i - 1]!, cut], 16);
    });
    return m;
  };
  const pupil = new Model();
  ball(pupil.round(iris), [0, 0, 0.14], [0.09, 0.09, 0.06], 16);
  ball(pupil.round(tone.black), [0, 0, 0.176], [0.055, 0.06, 0.032], 12);
  ball(pupil.round(tone.shine), [0.022, 0.032, 0.203], [0.015, 0.016, 0.009], 6);

  // The tongue lies along x, a unit long: one part to be drawn out, one with the sticky tip.
  const thin = new Model();
  thin.round(flesh).lathe(
    [
      [0, 0.05],
      [0.5, 0.042],
      [1, 0.05],
    ],
    10,
    [0, 0, 0],
    "x",
  );
  const tip = new Model();
  tip.round(flesh).lathe(
    [
      [-0.26, 0.05],
      [-0.18, 0.09],
      [-0.08, 0.135],
      [-0.01, 0.13],
      [0, 0.1],
      [-0.035, 0.05],
      [-0.045, 0],
    ],
    16,
    [0, 0, 0],
    "x",
  );
  const FAT = 0.009;
  const bodies = [kit.mover(body(calm, 0), count), kit.mover(body(angry, FAT), count)];
  const heads = [kit.mover(head(calm, 0), count), kit.mover(head(angry, FAT), count)];
  const turrets = [
    kit.mover(turret(calm, 0), count * 2),
    kit.mover(turret(angry, FAT * 0.6), count * 2),
  ];
  const pupils = kit.mover(pupil, count * 2);
  const tongues = kit.mover(thin, count);
  const tips = kit.mover(tip, count);
  const parts = [
    ...bodies.map((q) => [q, 1] as const),
    ...heads.map((q) => [q, 1] as const),
    ...turrets.map((q) => [q, 2] as const),
    [pupils, 2] as const,
    [tongues, 1] as const,
    [tips, 1] as const,
  ];
  /** How red each is, and how far its jaw is thrust out. */
  const red = new Float32Array(count);
  const thrust = new Float32Array(count);
  const looks = new Float32Array(count * 4);
  return {
    hide(i) {
      hideAll(kit, parts, i);
      red[i] = 0;
    },
    pose(i, a) {
      const aims = a.mood === 1;
      const out = a.mood === 2 && !a.gone;
      const ready = aims ? Math.min(1, a.since / TONGUE[1]) : 0;
      const wanted = a.gone ? 0 : aims ? Math.min(1, ready * 3) : out ? 1 : 0;
      red[i]! += (wanted - red[i]!) * (1 - Math.exp(-(wanted ? 16 : 5) * a.dt));
      const heat = red[i]!;
      thrust[i]! += ((out ? 1 : 0) - thrust[i]!) * (1 - Math.exp(-26 * a.dt));
      const push = thrust[i]!;
      // It rocks as they do, a leaf in the wind; when it aims it gathers itself and trembles.
      const rock = aims || out ? 0 : 0.028 * Math.sin(a.time * 2.1 + a.seed);
      const shiver = aims ? 0.012 * ready * Math.sin(a.time * 60) : 0;
      const crouch = ready * 0.07;
      const breath = 0.015 * Math.sin(a.time * 1.6 + a.seed);
      const puff = 1 + 0.09 * ready + breath;
      rig.at(a.x + shiver, a.y, a.z, a.yaw, a.spin, 0, 1.12);
      // The red skin comes through from within.
      const grown = 0.86 + 0.14 * heat;
      const lean = rock - crouch * 0.6 + push * 0.12;
      rig.part(bodies[0]! + i, 0, -crouch * 0.4, lean, 0, 0, rock, puff, 1 - crouch, 1);
      if (heat > 0.12)
        rig.part(
          bodies[1]! + i,
          0,
          -crouch * 0.4 + (1 - grown) * 0.4,
          lean,
          0,
          0,
          rock,
          puff * grown,
          (1 - crouch) * grown,
          grown,
        );
      else kit.hide(bodies[1]! + i);
      // The mouth stays level with what it aims at.
      const nod = aims ? 0.05 * ready : out ? -0.06 * push : 0.05 * Math.sin(a.time * 0.8 + a.seed);
      const [hy, hz] = [
        NECK[1] - crouch * 0.5 - 0.035,
        NECK[2] + lean + 0.05 * push - 0.05 * ready,
      ];
      const turn = out || aims ? 0 : 0.14 * Math.sin(a.time * 0.6 + a.seed * 2);
      rig.part(heads[0]! + i, 0, hy, hz, turn, nod);
      if (heat > 0.12) rig.part(heads[1]! + i, 0, hy, hz, turn, nod, 0, grown);
      else kit.hide(heads[1]! + i);
      // Each eye minds its own business until there is a kettle to aim at.
      const near = Math.hypot(a.kx, a.ky) < 13 && !a.gone;
      const ahead = a.kx * a.way;
      const c = Math.cos(a.yaw);
      const s = Math.sin(a.yaw);
      // The way to the kettle, as the head sees it.
      const [lx, ly, lz] = [a.kx * c, a.ky - 0.3, a.kx * s];
      for (let k = 0; k < 2; k++) {
        const side = k ? 1 : -1;
        const o = i * 4 + k * 2;
        const roams = Math.sin(a.time * (0.7 + 0.2 * k) + a.seed + k * 2);
        const jump = Math.round(roams * 2) / 2;
        const both =
          near && (aims || out || k === (a.way > 0 ? 0 : 1) || Math.sin(a.time * 0.9 + a.seed) > 0);
        const yaw = both
          ? clamp(Math.atan2(lx, Math.max(0.01, lz)) - side * 1.05, 0.95)
          : 0.75 * jump * side;
        const pitch = both
          ? clamp(-Math.atan2(ly, Math.max(0.8, Math.abs(ahead))), 0.7)
          : 0.45 * Math.sin(a.time * 0.53 + k * 3 + a.seed);
        const rate = 1 - Math.exp(-15 * a.dt);
        looks[o]! += (yaw - looks[o]!) * rate;
        looks[o + 1]! += (pitch - looks[o + 1]!) * rate;
        const slot = i * 2 + k;
        const [ex, ey, ez] = [side * 0.16, 0.15, 0.17];
        const wide = 1 + 0.16 * ready;
        const [y1, p1] = [side * 1.05 + looks[o]!, looks[o + 1]!];
        rig.on(heads[0]! + i);
        rig.part(turrets[0]! + slot, ex, ey, ez, y1, p1, 0, wide);
        if (heat > 0.12) rig.part(turrets[1]! + slot, ex, ey, ez, y1, p1, 0, wide * grown);
        else kit.hide(turrets[1]! + slot);
        rig.part(pupils + slot, ex, ey, ez, y1, p1, 0, wide);
      }
      // From the mouth, wherever the turned head has it, straight along the way.
      if (!out || a.low < 0.05) {
        kit.hide(tongues + i);
        kit.hide(tips + i);
        return;
      }
      const mx = a.x + s * 0.92;
      const mz = a.z + c * 0.92;
      const end = a.x + a.way * (0.9 + a.low);
      const long = Math.max(0.05, (end - mx) * a.way);
      // The tip comes forward into the plane in which one plays.
      const yaw = Math.atan2(mz, long);
      const roll = a.way > 0 ? 0 : Math.PI;
      const reach = Math.hypot(mz, long);
      const wave = 0.03 * Math.sin(a.time * 40);
      kit.put(
        tongues + i,
        mx,
        a.y + MOUTH,
        mz,
        a.way > 0 ? yaw : Math.PI - yaw,
        0,
        wave * 0.3,
        reach - 0.2,
        1,
        1,
      );
      kit.put(tips + i, end, a.y + MOUTH + wave, 0, 0, 0, roll, 1.15);
    },
  };
};
