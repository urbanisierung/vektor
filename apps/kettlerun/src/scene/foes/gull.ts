/** A herring gull that has never paid for a meal: fat, white and grey, one eye always on the kettle. Rules as the jackdaw. */
import { Mesher, type V3 } from "@vektor/shell";
import { ball } from "../../look/forms";
import { Model } from "../../look/kit";
import { tones } from "./eyes";
import { blade, type Cut, limb, loft, smooth } from "./shape";
import { type Breed, hideAll } from "./types";

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** How far behind the way it sits; it comes forward to swoop. */
const BEHIND = -1.35;

export const gull: Breed = (kit, rig, count) => {
  const { stuff } = kit;
  const white = stuff.plain({ baseColor: [0.8, 0.79, 0.76], roughness: 0.7 });
  const shade = stuff.plain({ baseColor: [0.62, 0.62, 0.62], roughness: 0.75 });
  const grey = stuff.plain({ baseColor: [0.25, 0.28, 0.33], roughness: 0.6 });
  const slate = stuff.plain({ baseColor: [0.19, 0.215, 0.26], roughness: 0.6 });
  const black = stuff.plain({ baseColor: [0.02, 0.02, 0.024], roughness: 0.5 });
  const horn = stuff.plain({ baseColor: [0.86, 0.5, 0.05], roughness: 0.3, clearcoat: 0.6 });
  const red = stuff.plain({ baseColor: [0.75, 0.06, 0.03], roughness: 0.3, clearcoat: 0.6 });
  const pink = stuff.plain({ baseColor: [0.8, 0.36, 0.2], roughness: 0.45, clearcoat: 0.3 });
  const iris = stuff.plain({
    baseColor: [0.92, 0.8, 0.36],
    roughness: 0.15,
    clearcoat: 1,
    emissive: [0.1, 0.08, 0.02],
  });
  const tone = tones(kit);

  // As it flies, its middle at the origin; well fed.
  const body = new Model();
  loft(
    (z) => body.round(z < -0.32 ? shade : white),
    smooth<Cut>(
      [
        [-0.56, 0.06, 0.02, 0.015],
        [-0.45, 0.045, 0.11, 0.06],
        [-0.26, 0.0, 0.225, 0.18],
        [-0.03, -0.045, 0.3, 0.28],
        [0.17, -0.035, 0.3, 0.285],
        [0.34, 0.03, 0.215, 0.215],
        [0.45, 0.085, 0.13, 0.14],
      ],
      6,
    ),
    28,
  );
  // Feathers of the breast, only a hint of them.
  for (let k = 0; k < 34; k++) {
    const a = -Math.PI / 2 + ((k % 7) - 3) * 0.3;
    const z = 0.27 - Math.floor(k / 7) * 0.11;
    const [x, y] = [Math.cos(a) * 0.294, -0.04 + Math.sin(a) * 0.282];
    blade(
      body.round(k % 2 ? white : shade),
      [x * 0.99, y * 0.99, z],
      [x * 0.99, y * 1.0 + 0.006, z - 0.13],
      [Math.cos(a), Math.sin(a), 0],
      0.055,
      [0.5, 1, 0.85, 0.1],
    );
  }
  const bodies = kit.mover(body, count);

  const laid = new Model();
  for (const side of [-1, 1]) {
    ball(laid.round(grey), [side * 0.21, 0.04, 0.03], [0.1, 0.2, 0.33], 20);
    for (let k = 0; k < 6; k++) {
      const t = k / 5;
      blade(
        laid.round(k > 3 ? black : k % 2 ? slate : grey),
        [side * (0.275 - 0.03 * t), 0.13 - 0.2 * t, 0.12 - 0.12 * t],
        [side * (0.09 + 0.03 * t), 0.13 - 0.06 * t, -0.52 - 0.22 * t],
        [side, 0.4, 0.1],
        0.075,
      );
    }
    for (const [y, z] of [
      [0.075, -0.66],
      [0.085, -0.57],
    ] as const)
      ball(laid.round(white), [side * 0.128, y, z], [0.022, 0.03, 0.036], 8);
    for (let k = 0; k < 9; k++) {
      const [u, v] = [(k % 3) / 2, Math.floor(k / 3)];
      blade(
        laid.round((k + v) % 2 ? grey : slate),
        [side * (0.303 - v * 0.012), 0.12 - 0.17 * u, 0.22 - v * 0.11],
        [side * (0.3 - v * 0.02), 0.1 - 0.16 * u, 0.02 - v * 0.12],
        [side, 0.35, 0.1],
        0.066,
        [0.5, 1, 0.85, 0.1],
      );
    }
  }
  const folded = kit.mover(laid, count);

  const fan = new Model();
  for (let k = 0; k < 7; k++) {
    const t = k / 3 - 1;
    blade(
      fan.round(k % 2 ? white : shade),
      [t * 0.04, 0, 0],
      [t * 0.2, -0.02, -0.4 + 0.05 * Math.abs(t)],
      [0, 1, 0],
      0.052,
      [0.6, 0.9, 1, 1.05, 1, 0.75, 0.2],
    );
  }
  const tails = kit.mover(fan, count);

  // Head: round, a flat brow over eyes that have seen many chips go by.
  const head = new Model();
  loft(
    () => head.round(white),
    smooth<Cut>(
      [
        [-0.17, -0.1, 0.12, 0.13],
        [-0.13, -0.02, 0.175, 0.19],
        [-0.02, 0.06, 0.19, 0.19],
        [0.09, 0.08, 0.17, 0.165],
        [0.17, 0.065, 0.11, 0.105],
        [0.215, 0.05, 0.05, 0.05],
      ],
      5,
    ),
    24,
  );
  ball(head.round(white), [0, -0.08, -0.06], [0.17, 0.17, 0.17], 18);
  loft(
    () => head.round(horn),
    smooth<Cut>(
      [
        [0.17, 0.065, 0.062, 0.05],
        [0.27, 0.066, 0.045, 0.042],
        [0.37, 0.064, 0.034, 0.042],
        [0.43, 0.042, 0.02, 0.036],
        [0.455, 0.012, 0.004, 0.01],
      ],
      4,
    ),
    14,
  );
  for (const side of [-1, 1]) {
    limb(
      head.round(red),
      [
        [side * 0.053, 0.03, 0.2],
        [side * 0.046, 0.026, 0.27],
      ],
      [0.008, 0.006],
      5,
    );
    ball(head.round(iris), [side * 0.132, 0.115, 0.092], [0.05, 0.054, 0.054], 16);
    ball(head.round(tone.black), [side * 0.163, 0.113, 0.112], [0.026, 0.029, 0.03], 12);
    ball(head.round(tone.shine), [side * 0.18, 0.127, 0.133], [0.009, 0.01, 0.009], 6);
    // The lid lies half over it.
    ball(
      head.round(white),
      [side * 0.134, 0.126, 0.088],
      [0.058, 0.056, 0.06],
      16,
      1,
      ([x, y, z]) => [x, Math.max(y, 0.006 + 0.14 * z), z],
    );
    limb(
      head.round(slate),
      [
        [side * 0.105, 0.125, 0.158],
        [side * 0.165, 0.142, 0.13],
        [side * 0.193, 0.136, 0.085],
      ],
      [0.007, 0.013, 0.006],
      6,
    );
  }
  const heads = kit.mover(head, count);
  // Its lower beak opens to complain.
  const jaw = new Model();
  loft(
    () => jaw.round(horn),
    smooth<Cut>(
      [
        [-0.02, 0, 0.05, 0.026],
        [0.1, -0.004, 0.036, 0.026],
        [0.19, -0.006, 0.026, 0.026],
        [0.245, 0.006, 0.006, 0.008],
      ],
      4,
    ),
    12,
  );
  ball(jaw.round(red), [0, -0.014, 0.185], [0.03, 0.022, 0.03], 10);
  const jaws = kit.mover(jaw, count);

  const wing = (part: "arm" | "hand", side: number): number => {
    const model = new Model();
    const parts = [grey, slate, white, black] as const;
    const made = parts.map(() => new Mesher());
    const [g, s, w, b] = made as [Mesher, Mesher, Mesher, Mesher];
    if (part === "arm") {
      limb(
        g,
        [
          [-0.08, 0, 0.02],
          [0.22, 0.02, 0.1],
          [0.46, 0.01, 0.11],
          [0.62, 0, 0.07],
        ],
        [0.085, 0.066, 0.046, 0.034],
        10,
      );
      for (let k = 0; k < 9; k++) {
        const x = 0.01 + k * 0.073;
        const lift = 0.004 * (k % 2);
        // Grey with a white hem.
        blade(
          k % 2 ? g : s,
          [x, lift, 0.05],
          [x + 0.03 + k * 0.012, -0.02 + lift, -0.4],
          [0, 1, 0],
          0.057,
          undefined,
          0.03,
        );
        blade(
          w,
          [x + 0.026, -0.012 + lift, -0.3],
          [x + 0.034 + k * 0.012, -0.03 + lift, -0.47],
          [0, 1, 0],
          0.05,
          [0.9, 1, 0.9, 0.3],
        );
        blade(
          k % 2 ? s : g,
          [x, 0.03, 0.1],
          [x + 0.015, 0.018, -0.13],
          [0, 1, 0],
          0.055,
          [0.5, 1, 0.85, 0.1],
        );
      }
    } else {
      limb(
        g,
        [
          [-0.02, 0, 0.07],
          [0.17, 0, 0.065],
          [0.34, 0, 0.02],
        ],
        [0.036, 0.028, 0.012],
        8,
      );
      for (let k = 0; k < 9; k++) {
        const t = k / 8;
        const a = mix(1.42, 0.08, t);
        const long = mix(0.42, 0.88, Math.sin(t * Math.PI * 0.6));
        const root: V3 = [0.02 + 0.24 * t, 0.003 * k, 0.05 - 0.03 * t];
        const at = (q: number): V3 => [
          root[0] + Math.cos(a) * long * q,
          root[1],
          root[2] - Math.sin(a) * long * q,
        ];
        blade(
          t > 0.35 ? (k % 2 ? s : g) : k % 2 ? g : s,
          root,
          at(0.72),
          [0, 1, 0],
          0.052,
          [0.4, 0.95, 1, 0.95, 0.85, 0.7, 0.5],
        );
        if (t > 0.35) {
          blade(b, at(0.55), at(1), [0, 1, 0], 0.047, [0.8, 1, 0.95, 0.8, 0.6, 0.12]);
          const [px, py, pz] = at(0.91);
          ball(w, [px, py + 0.012, pz], [0.022, 0.008, 0.022], 8);
        } else blade(w, at(0.6), at(0.95), [0, 1, 0], 0.047, [0.8, 1, 0.9, 0.3]);
        blade(
          g,
          [root[0], 0.026, root[2] + 0.02],
          [root[0] + Math.cos(a) * 0.24, 0.022, root[2] - Math.sin(a) * 0.24],
          [0, 1, 0],
          0.044,
          [0.5, 1, 0.85, 0.1],
        );
      }
    }
    parts.forEach((q, i) => {
      if (made[i]!.triangles > 0) model.round(q).append(made[i]!, undefined, side < 0);
    });
    return kit.mover(model, count);
  };
  const arms = [wing("arm", -1), wing("arm", 1)];
  const hands = [wing("hand", -1), wing("hand", 1)];

  const stand = new Model();
  for (const side of [-1, 1]) {
    ball(stand.round(white), [side * 0.1, 0.0, 0], [0.075, 0.1, 0.085], 12);
    limb(
      stand.round(pink),
      [
        [side * 0.1, -0.08, 0],
        [side * 0.108, -0.18, -0.015],
        [side * 0.108, -0.29, 0],
      ],
      [0.021, 0.024, 0.02],
      8,
    );
    // Webbed feet.
    const heel: V3 = [side * 0.108, -0.285, 0];
    const toes = [-0.55, 0, 0.55].map((a): V3 => [
      side * 0.108 + Math.sin(a) * 0.15,
      -0.312,
      Math.cos(a) * 0.15,
    ]);
    for (const t of toes) limb(stand.round(pink), [heel, t], [0.018, 0.009], 6);
    for (let i = 0; i < 2; i++) {
      stand.flat(pink).tri(heel, toes[i]!, toes[i + 1]!);
      stand.flat(pink).tri(heel, toes[i + 1]!, toes[i]!);
    }
  }
  const legs = kit.mover(stand, count);

  const parts = [bodies, folded, tails, heads, jaws, legs, ...arms, ...hands].map(
    (s) => [s, 1] as const,
  );
  const open = new Float32Array(count);
  return {
    hide(i) {
      hideAll(kit, parts, i);
      open[i] = 0;
    },
    pose(i, a) {
      const wanted = a.gone || a.mood === 2 ? 1 : a.mood === 1 ? 0.62 : 0;
      open[i] = mix(open[i]!, wanted, a.dt === 0 ? 1 : 1 - Math.exp(-(wanted ? 13 : 7) * a.dt));
      const o = open[i]!;
      const bow = a.mood === 1 ? Math.min(1, a.since / 16) : 0;
      const tilt = a.mood === 2 ? Math.max(-0.6, Math.min(0.6, a.climb)) : 0;
      // Wing beats at the start and on the way up, in between it glides.
      const works = a.gone
        ? 1
        : a.mood === 2
          ? Math.max(0.12, Math.min(1, 0.45 + a.climb * 1.4))
          : 0;
      const beat = a.time * (a.gone ? 27 : 14) + a.seed;
      const bank = a.way * 0.36 * (a.gone ? 0 : o) + 0.03 * Math.sin(beat) * works;
      // 105 ticks from arm to arm: it leaves the lamps behind it and comes back to them.
      const out = a.gone ? 1 : a.mood === 2 ? Math.min(1, a.since / 14, (105 - a.since) / 14) : 0;
      rig.at(a.x, a.y + 0.45, a.z + BEHIND * (1 - out), a.yaw, a.spin ? a.spin : -tilt, bank);

      const idle = Math.sin(a.time * 1.7 + a.seed);
      // It marches on the spot when it takes heart.
      const waddle = a.mood === 1 ? 0.09 * Math.sin(a.time * 26) : 0.03 * idle;
      const pitch = mix(-0.5 + 0.03 * idle, 0.02, Math.max(o, bow * 0.95)) + bow * 0.14;
      const heave = -works * 0.05 * Math.sin(beat);
      rig.part(
        bodies + i,
        0,
        mix(0.06, 0, o) + heave,
        mix(-0.02, 0, o),
        0,
        pitch,
        waddle * (1 - o),
      );
      const nx = mix(0.24, 0.47, Math.max(o, bow));
      const ny = mix(0.33, 0.13, Math.max(o, bow)) + heave;
      const down = a.gone ? 0 : Math.atan2(-a.ky, Math.max(1.2, Math.abs(a.kx)));
      const turn = Math.sin(a.time * 0.7 + a.seed) > 0 ? 1 : -1;
      const calm = 1 - Math.max(o, bow);
      rig.part(
        heads + i,
        0,
        ny,
        nx,
        calm * turn * 0.3,
        Math.max(-0.35, Math.min(0.55, down * mix(0.4, 0.7, calm))) + 0.04,
        calm * turn * 0.24,
      );
      // It screams before it comes, and all the way.
      const cry = a.gone
        ? 1
        : a.mood === 1
          ? 0.55 + 0.45 * Math.sin(a.time * 21)
          : a.mood === 2
            ? 0.45
            : Math.max(0, Math.sin(a.time * 0.8 + a.seed * 3) - 0.9) * 6;
      rig.part(
        legs + i,
        0,
        mix(-0.12, -0.08, o),
        mix(0.01, -0.16, o),
        0,
        o * 1.5,
        0,
        1,
        mix(1, 0.6, o),
      );
      rig.on(heads + i);
      rig.part(jaws + i, 0, 0.032, 0.18, 0, 0.62 * cry);

      rig.on(bodies + i);
      rig.part(tails + i, 0, 0.05, -0.46, 0, mix(0.1, -0.05, o), 0, mix(0.55, 1.35, o), 1, 1);
      rig.part(folded + i, 0, 0, 0, 0, 0, 0, Math.max(0.001, 1 - o * 1.7));
      const grown = Math.max(0, Math.min(1, o * 2.2 - 0.15));
      for (let k = 0; k < 2; k++) {
        const side = k ? 1 : -1;
        if (grown === 0) {
          kit.hide(arms[k]! + i);
          kit.hide(hands[k]! + i);
          continue;
        }
        const up = mix(0.45, 0.2, o) + works * 0.6 * Math.sin(beat);
        const tip = mix(0.5, -0.12, o) + works * 0.7 * Math.sin(beat - 1.1);
        const back = mix(1.25, 0.05, Math.min(1, o * 1.15));
        rig.on(bodies + i);
        rig.part(arms[k]! + i, side * 0.19, 0.13, 0.12, side * back * 0.5, 0, side * up, grown);
        rig.on(arms[k]! + i);
        rig.part(hands[k]! + i, side * 0.61, 0, 0.03, side * back, 0, side * tip, 1);
      }
    },
  };
};
