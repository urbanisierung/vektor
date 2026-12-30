/** The sky: evening sun, a sea of clouds far below, other mobiles in the haze. */
import { type Engine, VERTEX_FLOATS } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { breathe, Mesher } from "@vektor/shell";
import type { Kit } from "../look/kit";
import { hills } from "../look/noise";
import type { Built } from "./islands";

const TAU = Math.PI * 2;
/** Where the sea of clouds lies. */
const SEA = -56;

/** Round heads beside each other, as clouds have them from above. */
function billow(x: number, z: number, seed: number): number {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  let top = 0;
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const h = Math.sin((i + a) * 127.1 + (j + b) * 311.7 + seed) * 43758.5453;
      const g = Math.sin((i + a) * 269.5 + (j + b) * 183.3 + seed) * 28001.8384;
      const [u, v] = [h - Math.floor(h), g - Math.floor(g)];
      const d = Math.hypot(x - i - a - u, z - j - b - v);
      const r = 0.62 + 0.34 * u;
      // Heads that melt into each other, without a wall between them.
      if (d < r) {
        const own = r * (1 - (d / r) ** 2) ** 0.8;
        const both = Math.max(0, 0.16 - Math.abs(own - top)) / 0.16;
        top = Math.max(top, own) + both * both * 0.04;
      }
    }
  return top;
}
const height = (x: number, z: number): number =>
  SEA +
  9 * hills(x / 90, z / 90, 1) +
  15 * billow(x / 34, z / 34, 2) +
  6 * billow(x / 12, z / 12, 5) +
  2.3 * billow(x / 4.6, z / 4.6, 8) +
  0.7 * billow(x / 1.9, z / 1.9, 11);

/** Normals from the shape itself: those of a mesh differ where two parts meet. */
function slopes(at: Float32Array): void {
  for (let i = 0; i < at.length; i += VERTEX_FLOATS) {
    const [x, z] = [at[i]!, at[i + 2]!];
    const e = 0.5 + Math.hypot(x, z) * 0.006;
    const [u, w] = [height(x - e, z) - height(x + e, z), height(x, z - e) - height(x, z + e)];
    const l = Math.hypot(u, 2 * e, w);
    at[i + 3] = u / l;
    at[i + 4] = (2 * e) / l;
    at[i + 5] = w / l;
  }
}

const SUN: V3 = [7.6, 5.2, 3.3];
/** How bright it is: 0 the evening that the game begins with, 1 the dusk once the lamp burns. */
export function dusk({ environment }: Engine, k: number): void {
  const { sun } = environment;
  sun.color[0] = SUN[0] * (1 - 0.5 * k);
  sun.color[1] = SUN[1] * (1 - 0.68 * k);
  sun.color[2] = SUN[2] * (1 - 0.66 * k);
  environment.sky = 5.2 * (1 - 0.55 * k);
  environment.exposure = 1 - 0.38 * k;
}

export async function createAir(kit: Kit, lean: boolean, far: Built): Promise<void> {
  const { engine } = kit;
  const { environment, lens } = engine;
  const sun: V3 = [0.62, 0.3, 0.42];
  const long = Math.hypot(...sun);
  environment.sun.direction = [sun[0] / long, sun[1] / long, sun[2] / long];
  environment.sun.color = [...SUN];
  environment.clouds = 0.28;
  environment.drift = [4, 1];
  environment.fogDensity = 0.0042;
  environment.rain = environment.wetness = 0;
  environment.wind = [2.2, 0.5];
  environment.lamps = 0.16;
  lens.lit = [0.04, 0.005, -0.04];
  lens.shade = [0, 0.004, 0.03];
  lens.saturation = 0.12;
  dusk(engine, 0);

  const white = kit.stuff.plain({
    baseColor: [0.95, 0.94, 0.96],
    roughness: 1,
    // Light wanders about in a cloud, so its shade is bright.
    emissive: [0.27, 0.21, 0.33],
  });
  // Rings around the middle: fine near by, coarse at the horizon.
  const [around, rings] = lean ? [220, 90] : [400, 170];
  for (let part = 0; part < 4; part++) {
    await breathe();
    const m = new Mesher();
    const rows: V3[][] = [];
    for (let i = 0; i <= rings; i++) {
      const r = 6 + 1500 * (i / rings) ** 2.6 + 100 * (i / rings);
      rows.push(
        Array.from({ length: around / 4 + 1 }, (_, k): V3 => {
          const a = ((part + k / (around / 4)) / 4) * TAU;
          const [x, z] = [Math.sin(a) * r, Math.cos(a) * r - 40];
          return [x, height(x, z), z];
        }),
      );
    }
    m.grid(rows.toReversed());
    const data = m.build(180);
    slopes(data.vertices);
    kit.raw(white, data, false);
  }
  await breathe();
  // Others hang here, too.
  const spots: [number, number, number, number, number][] = [
    [-64, 6, -120, 0.5, 1],
    [58, -13, -95, 2.1, 0.9],
    [105, 22, -230, 4, 1.4],
    [-150, -6, -260, 1.2, 1.5],
    [8, 30, -330, 3, 1.6],
    [-30, -18, -190, 5.2, 1.1],
  ];
  const matrices = new Float32Array(spots.length * 16);
  spots.forEach(([x, y, z, yaw, size], i) => {
    const [s, c] = [Math.sin(yaw) * size, Math.cos(yaw) * size];
    matrices.set([c, 0, -s, 0, 0, size, 0, 0, s, 0, c, 0, x, y, z, 1], i * 16);
  });
  const transforms = engine.createTransforms(spots.length);
  transforms.write(matrices);
  for (const [material, data] of far)
    engine.addBatch({
      mesh: engine.addMesh(data),
      material,
      transforms,
      instances: Uint32Array.from(spots, (_, i) => i),
      castsShadow: false,
    });
}
