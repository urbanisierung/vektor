/** A pendulum: a rod of steel and wood, a bob of brass with the face of an old sun, too heavy for steam. */
import type { V3 } from "@vektor/shell";
import { clock } from "../../core/levels/clock";
import { ball } from "../../look/forms";
import { Model } from "../../look/kit";
import { type Breed, hideAll } from "./types";

const TAU = Math.PI * 2;
/** Radius of the bob; the rules have it 0.8 to each side. */
const R = 0.78;
/** How far it swings to each side: see `World.foes`. */
const WIDE = 1.05;
/** Pieces of the streak it leaves in the air, and how far each reaches back. */
const [STREAKS, SPAN] = [3, 0.075];

export const pendulum: Breed = (kit, rig, count) => {
  const { stuff } = kit;
  // How long each is, is not in what it is told every frame.
  const reach = clock.foes.filter((f) => f.kind === "pendulum").map((f) => f.reach);
  const brass = stuff.of("own_brass", 0xf0b050, { metallic: 0.6, baseColor: [1.15, 0.46, 0.1] });
  const gold = stuff.plain({ baseColor: [1.1, 0.52, 0.13], roughness: 0.25, metallic: 0.6 });
  const steel = stuff.plain({ baseColor: [0.6, 0.62, 0.65], roughness: 0.3, metallic: 0.8 });
  const wood = stuff.of("board", 0x7c4c2c, { tiling: 0.9 });
  const dark = stuff.plain({ baseColor: [0.05, 0.022, 0.008], roughness: 0.6 });
  const white = stuff.plain({ baseColor: [0.85, 0.78, 0.62], roughness: 0.2, clearcoat: 0.8 });
  const black = stuff.plain({ baseColor: [0.012, 0.01, 0.01], roughness: 0.1, clearcoat: 1 });
  const shine = stuff.plain({
    baseColor: [0.9, 0.9, 0.9],
    roughness: 0.3,
    emissive: [1.1, 1.1, 1.1],
  });

  // One unit long, downwards from the pivot; stretched to its length.
  const rod = new Model();
  rod.flat(wood).box([0, -0.5, 0], [0.075, 0.5, 0.05], 0.02);
  for (const x of [-0.105, 0.105])
    rod.round(steel).pipe(
      [
        [x, 0, 0],
        [x, -1, 0],
      ],
      0.028,
      7,
    );
  const rods = kit.mover(rod, count);

  const disc = (
    model: Model,
    material: typeof gold,
    profile: readonly (readonly [number, number])[],
    n = 44,
  ): void =>
    model.round(material).grid(
      profile.map(([z, r]) =>
        Array.from({ length: n }, (_, k): V3 => [
          Math.cos((k / n) * TAU) * r,
          Math.sin((k / n) * TAU) * r,
          z,
        ]),
      ),
      true,
    );
  const bob = new Model();
  disc(bob, brass, [
    [-0.3, 0],
    [-0.27, 0.4],
    [-0.12, R - 0.05],
    [0, R],
    [0.12, R - 0.05],
    [0.2, 0.56],
    [0.27, 0.42],
    [0.3, 0.22],
    [0.3, 0],
  ]);
  // Rays beaten into the rim.
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [l, w] = k % 2 ? [0.68, 0.035] : [0.735, 0.05];
    bob
      .flat(gold)
      .tri(
        [c * 0.5 - s * w, s * 0.5 + c * w, 0.235],
        [c * 0.5 + s * w, s * 0.5 - c * w, 0.235],
        [c * l, s * l, 0.17],
      );
  }
  disc(bob, gold, [
    [0.2, 0.52],
    [0.27, 0.51],
    [0.28, 0.485],
    [0.25, 0.46],
  ]);
  // Cheeks, nose, brows, a mouth that is pressed together; below the nut that sets its time.
  for (const s of [-1, 1]) {
    ball(bob.round(gold), [s * 0.24, -0.14, 0.27], [0.12, 0.1, 0.07], 14);
    ball(bob.round(white), [s * 0.17, 0.09, 0.285], [0.115, 0.095, 0.05], 16);
    const brow = Array.from({ length: 7 }, (_, i): V3 => {
      const t = i / 6;
      return [s * (0.05 + 0.28 * t), 0.17 + 0.1 * t - 0.03 * t * t, 0.33 - 0.05 * t];
    });
    bob.round(dark).pipe(brow, 0.032, 6);
  }
  ball(bob.round(gold), [0, -0.05, 0.33], [0.06, 0.1, 0.08], 12);
  bob.round(dark).pipe(
    Array.from({ length: 9 }, (_, i): V3 => {
      const t = i / 4 - 1;
      return [t * 0.17, -0.27 - 0.035 * t * t, 0.3];
    }),
    0.02,
    6,
  );
  bob.flat(steel).box([0, R + 0.1, 0], [0.17, 0.12, 0.09], 0.03);
  bob.round(steel).pipe(
    [
      [0, -R + 0.04, 0],
      [0, -R - 0.12, 0],
    ],
    0.05,
    8,
  );
  const bobs = kit.mover(bob, count);

  const pupil = new Model();
  for (const s of [-1, 1]) {
    ball(pupil.round(black), [s * 0.17, 0, 0], [0.052, 0.058, 0.022], 12);
    ball(pupil.round(shine), [s * 0.17 + 0.018, 0.024, 0.018], [0.014, 0.014, 0.009], 6);
  }
  const pupils = kit.mover(pupil, count);

  // The streak: a sickle that thins out backwards; only light, so it hides nothing.
  const streak = Array.from({ length: STREAKS }, (_, k) => {
    const model = new Model();
    const glow = 0.13 * (1 - k / STREAKS);
    const air = stuff.plain({
      baseColor: [0, 0, 0],
      roughness: 1,
      opacity: 0.05,
      emissive: [glow, glow * 0.62, glow * 0.24],
    });
    const tall = R * (0.94 - k * 0.2);
    const rows = [0, 1].map((u) =>
      Array.from({ length: 13 }, (__, i): V3 => {
        const v = (i / 12) * 2 - 1;
        // Each piece begins where the bob's edge is.
        return [
          u * (0.92 - 0.24 * k) + Math.sqrt(1 - v * v) * R * 0.55,
          v * tall * (1 - 0.25 * u),
          0,
        ];
      }),
    );
    model.round(air).grid(rows);
    model.round(air).grid(rows.toReversed());
    return kit.mover(model, count, false);
  });

  const last = new Float32Array(count);
  const way = new Float32Array(count).fill(1);
  const parts = [[rods, 1], [bobs, 1], [pupils, 1], ...streak.map((s) => [s, 1] as const)] as const;
  return {
    hide: (i) => hideAll(kit, parts, i),
    pose(i, a) {
      const l = reach[i] ?? 6;
      const { turn } = a;
      const [px, py] = [a.x - l * Math.sin(turn), a.y + 0.8 + l * Math.cos(turn)];
      // How fast it goes follows from the angle; which way, from the last frame.
      const fast = Math.sqrt(Math.max(0, 1 - (turn / WIDE) ** 2));
      const before = last[i]!;
      if (a.dt > 0 && Math.abs(turn - before) > 1e-5) way[i] = turn > before ? 1 : -1;
      last[i] = turn;
      rig.at(px, py, 0, 0, 0, turn);
      rig.part(rods + i, 0, 0, 0, 0, 0, 0, 1, l - R, 1);
      rig.part(bobs + i, 0, -l, 0);
      // It never loses sight of the kettle.
      const away = Math.hypot(a.kx, a.ky - 0.3) || 1;
      const [ex, ey] = [a.kx / away, (a.ky - 0.3) / away];
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      rig.part(pupils + i, (ex * c + ey * s) * 0.045, -l + 0.085 + (ey * c - ex * s) * 0.03, 0.328);
      streak.forEach((slot, k) => {
        if (fast < 0.35) {
          kit.hide(slot + i);
          return;
        }
        // Along the arc it came by.
        const back = -way[i]! * SPAN * k * fast;
        rig.at(px, py, 0, 0, 0, turn + back);
        const stretch = (fast - 0.3) * 1.25 * -way[i]!;
        rig.part(slot + i, 0, -l, -0.12 - 0.02 * k, 0, 0, 0, stretch, 1, 1);
      });
    },
  };
};
