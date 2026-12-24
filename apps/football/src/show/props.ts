/** The things of the scenes: our trophy, the podium, the referee's coin and the confetti. */
import { type Engine, isLean, type Material, type Transforms } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { linear } from "../colour";
import { PODIUM, type SceneProps } from "./scenes";

export interface Props {
  /** `t`: seconds into the scene. */
  update(props: SceneProps, t: number): void;
}

const PIECES = 1500;
const LEAN_PIECES = 400;

/** One matrix: turned by `spin` about x and `yaw` about y, moved to x, y, z. */
function set(
  m: Float32Array,
  at: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  spin: number,
): void {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const cs = Math.cos(spin);
  const ss = Math.sin(spin);
  m[at] = c;
  m[at + 1] = 0;
  m[at + 2] = -s;
  m[at + 4] = s * ss;
  m[at + 5] = cs;
  m[at + 6] = c * ss;
  m[at + 8] = s * cs;
  m[at + 9] = -ss;
  m[at + 10] = c * cs;
  m[at + 12] = x;
  m[at + 13] = y;
  m[at + 14] = z;
  m[at + 15] = 1;
}

/** The colours are those of the home and the away shirt, `#rrggbb`. */
export function createProps(engine: Engine, shirts: readonly [string, string]): Props {
  const batch = (mesher: Mesher, material: Material, transforms: Transforms, crease = 40): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesher.build(crease)),
      material: engine.addMaterial(material),
      transforms,
      instances: new Uint32Array([0]),
    });
  };
  /** A thing that is shown or not, as a whole. */
  const thing = () => {
    const transforms = engine.createTransforms(1);
    const matrix = new Float32Array(16);
    transforms.write(matrix);
    return { transforms, matrix, on: false };
  };

  // The Floodlight Cup, as `clubs/trophy.ts` draws it: a silver bowl between two masts whose lamps are its crown. Held at y 0.
  const cup = thing();
  const silver = new Mesher();
  const stone = new Mesher();
  const gilt = new Mesher();
  const lamps = new Mesher();
  const o: V3 = [0, 0, 0];
  // Bowl with a rolled lip, inside and outside, then stem and collar.
  silver.lathe(
    [
      [-0.19, 0.05],
      [-0.175, 0.034],
      [-0.14, 0.024],
      [-0.118, 0.026],
      [-0.108, 0.046],
      [-0.098, 0.046],
      [-0.088, 0.03],
      [-0.07, 0.038],
      [-0.055, 0.075],
      [-0.03, 0.108],
      [0.01, 0.134],
      [0.06, 0.148],
      [0.115, 0.153],
      [0.122, 0.16],
      [0.13, 0.16],
      [0.134, 0.153],
      [0.125, 0.146],
      [0.06, 0.14],
      [0.01, 0.126],
      [-0.03, 0.1],
      [-0.05, 0.06],
      [-0.058, 0.001],
    ],
    48,
    o,
    "y",
  );
  stone.lathe(
    [
      [-0.27, 0.001],
      [-0.27, 0.128],
      [-0.262, 0.133],
      [-0.218, 0.112],
      [-0.21, 0.104],
      [-0.2, 0.001],
    ],
    40,
    o,
    "y",
  );
  for (const [y, r] of [
    [-0.206, 0.108],
    [-0.03, 0.111],
    [0.09, 0.154],
  ] as const)
    gilt.lathe(
      [
        [y - 0.006, r - 0.006],
        [y - 0.003, r + 0.003],
        [y + 0.003, r + 0.003],
        [y + 0.006, r - 0.006],
      ],
      48,
      o,
      "y",
    );
  gilt.box([0, -0.24, 0.124], [0.042, 0.014, 0.004], 0.002);
  for (const s of [-1, 1]) {
    // Four legs with braces, from the foot past the bowl to the lamps.
    const leg = (dx: number, dz: number, u: number): V3 => {
      const wide = 0.022 - 0.008 * u;
      return [s * (0.085 + 0.115 * u) + dx * wide, -0.205 + 0.415 * u, dz * wide];
    };
    const feet = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const;
    feet.forEach(([dx, dz], i) => {
      silver.pipe([leg(dx, dz, 0), leg(dx, dz, 1)], 0.0045, 6);
      const [nx, nz] = feet[(i + 1) % 4]!;
      for (let k = 0; k < 7; k++) {
        const [from, to] = [k / 7, (k + 1) / 7];
        silver.pipe(
          k % 2 ? [leg(dx, dz, from), leg(nx, nz, to)] : [leg(nx, nz, from), leg(dx, dz, to)],
          0.0022,
          4,
        );
      }
    });
    const [hx, hy] = [s * 0.2, 0.245];
    silver.box([hx, hy, 0], [0.056, 0.04, 0.012], 0.004);
    for (const z of [-1, 1])
      for (let i = 0; i < 6; i++)
        lamps.pipe(
          [
            [hx + ((i % 3) - 1) * 0.034, hy + (i < 3 ? 0.018 : -0.018), z * 0.008],
            [hx + ((i % 3) - 1) * 0.034, hy + (i < 3 ? 0.018 : -0.018), z * 0.0165],
          ],
          0.0125,
          16,
        );
  }
  batch(silver, { baseColor: [0.9, 0.91, 0.93], metallic: 1, roughness: 0.16 }, cup.transforms);
  batch(gilt, { baseColor: [1, 0.7, 0.27], metallic: 1, roughness: 0.22 }, cup.transforms);
  batch(stone, { baseColor: [0.012, 0.014, 0.02], roughness: 0.25 }, cup.transforms);
  batch(lamps, { baseColor: [1, 0.95, 0.75], emissive: [9, 7.6, 4.6] }, cup.transforms);

  const podium = thing();
  const dark = new Mesher();
  const light = new Mesher();
  const front = PODIUM.z + 1.1;
  const back = PODIUM.z - 1.2;
  dark.box([0, PODIUM.low / 2, PODIUM.z + 0.55], [3.2, PODIUM.low / 2, 0.55], 0.02);
  dark.box([0, PODIUM.high / 2, (PODIUM.z + back) / 2], [3.5, PODIUM.high / 2, 0.6], 0.02);
  light.box([0, PODIUM.low - 0.05, front + 0.005], [3.15, 0.012, 0.006]);
  light.box([0, PODIUM.high - 0.05, PODIUM.z + 0.005], [3.45, 0.012, 0.006]);
  batch(dark, { baseColor: [0.025, 0.027, 0.035], roughness: 0.35 }, podium.transforms, 0);
  batch(light, { baseColor: [0.8, 0.8, 0.8], emissive: [2.5, 2.5, 2.8] }, podium.transforms, 0);
  const strips = shirts.map((shirt) => {
    const strip = thing();
    const mesher = new Mesher();
    mesher.box([0, 0.13, front + 0.005], [3.15, 0.05, 0.005]);
    const c = linear(shirt);
    batch(mesher, { baseColor: c, emissive: [c[0] * 2, c[1] * 2, c[2] * 2] }, strip.transforms, 0);
    return strip;
  });

  const coin = thing();
  const gold = new Mesher();
  gold.lathe(
    [
      [-0.003, 0.001],
      [-0.003, 0.028],
      [0, 0.032],
      [0.003, 0.028],
      [0.003, 0.001],
    ],
    24,
    o,
    "y",
  );
  batch(gold, { baseColor: [1, 0.72, 0.25], metallic: 1, roughness: 0.25 }, coin.transforms);

  // Confetti: one set of matrices, a batch per colour that takes every fifth.
  const pieces = isLean(engine.context.quality.tier) ? LEAN_PIECES : PIECES;
  const paper = engine.createTransforms(pieces);
  const matrices = new Float32Array(pieces * 16);
  paper.write(matrices);
  const quad = new Mesher();
  const corners: V3[] = [
    [-0.035, 0, -0.022],
    [0.035, 0, -0.022],
    [0.035, 0, 0.022],
    [-0.035, 0, 0.022],
  ];
  quad.face(corners, [0, 1, 0]);
  quad.face(corners, [0, -1, 0]);
  const mesh = engine.addMesh(quad.build());
  const colours = [
    linear(shirts[0]),
    linear(shirts[1]),
    linear("#f2b632"),
    linear("#fff0b0"),
    linear("#e8e8f0"),
  ];
  colours.forEach((c, k) => {
    engine.addBatch({
      mesh,
      material: engine.addMaterial({
        baseColor: c,
        emissive: [c[0] * 0.25, c[1] * 0.25, c[2] * 0.25],
        roughness: 0.4,
        metallic: k === 2 ? 0.8 : 0,
      }),
      transforms: paper,
      instances: Uint32Array.from({ length: Math.ceil((pieces - k) / 5) }, (_, i) => i * 5 + k),
      castsShadow: false,
    });
  });
  /** Six numbers between 0 and 1 for each piece. */
  const dice = new Float32Array(pieces * 6);
  for (let i = 0, s = 9; i < dice.length; i++) {
    s = (s * 48271) % 2147483647;
    dice[i] = s / 2147483647;
  }
  let falling = false;

  function fall(amount: number, since: number): void {
    matrices.fill(0);
    const count = Math.floor(pieces * amount);
    for (let i = 0; i < count; i++) {
      const d = i * 6;
      const age = since - dice[d]! * 1.6;
      if (age < 0) continue;
      const high = 4 + dice[d + 1]! * 6;
      const speed = 0.8 + dice[d + 2]! * 0.7;
      // On the grass it lies still.
      const down = (high - 0.015) / speed;
      const a = Math.min(age, down);
      const beat = 3 + dice[d + 3]! * 5;
      const x = (dice[d + 4]! - 0.5) * 15 + Math.sin(a * beat * 0.7 + i) * 0.25;
      const z = PODIUM.z + (dice[d + 5]! - 0.4) * 10 + Math.cos(a * beat * 0.5 + i) * 0.2;
      set(matrices, i * 16, x, high - speed * a, z, i + a * 1.7, age < down ? a * beat : 0);
    }
    paper.write(matrices);
  }

  function show(
    it: ReturnType<typeof thing>,
    on: boolean,
    x: number,
    y: number,
    z: number,
    spin: number,
  ): void {
    if (!on && !it.on) return;
    it.on = on;
    if (on) set(it.matrix, 0, x, y, z, 0, spin);
    else it.matrix.fill(0);
    it.transforms.write(it.matrix);
  }

  return {
    update(props, t) {
      const at = props.cupAt;
      show(cup, props.cup > 0, at[0]!, at[1]!, at[2]!, 0);
      const stage = props.podium > 0;
      show(podium, stage, 0, 0, 0, 0);
      show(strips[0]!, stage && props.winner === 0, 0, 0, 0, 0);
      show(strips[1]!, stage && props.winner === 1, 0, 0, 0, 0);
      const c = props.coin;
      show(coin, c.shown > 0, c.at[0]!, c.at[1]!, c.at[2]!, c.spin);
      if (props.confetti > 0) {
        falling = true;
        fall(props.confetti, t - props.from);
      } else if (falling) {
        falling = false;
        matrices.fill(0);
        paper.write(matrices);
      }
    },
  };
}
