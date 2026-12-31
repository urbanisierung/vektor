/** Light, fog and wet by district; they run into each other as one walks. */
import { addLight, BEAM_FLOATS, type Engine, LIGHT_FLOATS, LightKind, type ReflectionProbe } from "@vektor/engine"; // prettier-ignore
import type { V3 } from "@vektor/shell";
import { Chance } from "../core/chance";
import { createGround } from "../core/ground";
import { type District, inside, REGIONS, type Region } from "../core/map";
import type { Lamp } from "./city";

/** Everything here falls the same way: from the sun, through the sea. */
const SUN: V3 = [0.36, 0.86, 0.36];
/** Above the sea it is evening, and stays so. */
const EVENING: V3 = [-0.62, 0.17, -0.76];
interface Air {
  sun: V3;
  sky: number;
  ambient: V3;
  fog: V3;
  density: number;
  exposure: number;
  wet: number;
}
type Where = District | "deep" | "belfry";
const AIR: Readonly<Record<Where, Air>> = {
  quays: { sun: [0.95, 2.05, 1.5], sky: 0, ambient: [0.017, 0.05, 0.056], fog: [0.011, 0.05, 0.053], density: 0.0085, exposure: 0.82, wet: 0.8 }, // prettier-ignore
  sluice: { sun: [0.45, 1.25, 1.05], sky: 0, ambient: [0.01, 0.021, 0.027], fog: [0.008, 0.023, 0.027], density: 0.015, exposure: 1, wet: 1 }, // prettier-ignore
  garth: { sun: [1.95, 2.05, 1.05], sky: 0, ambient: [0.042, 0.075, 0.062], fog: [0.05, 0.085, 0.052], density: 0.0095, exposure: 0.95, wet: 0.5 }, // prettier-ignore
  nave: { sun: [0.7, 1.7, 1.5], sky: 0, ambient: [0.011, 0.024, 0.032], fog: [0.011, 0.027, 0.034], density: 0.012, exposure: 1, wet: 0.9 }, // prettier-ignore
  crown: { sun: [2.3, 1.7, 0.95], sky: 0, ambient: [0.032, 0.029, 0.028], fog: [0.05, 0.037, 0.022], density: 0.01, exposure: 1, wet: 0.2 }, // prettier-ignore
  belfry: { sun: [4.6, 2.5, 1.05], sky: 3, ambient: [0.05, 0.05, 0.06], fog: [0.5, 0.3, 0.17], density: 0.0026, exposure: 0.95, wet: 0.35 }, // prettier-ignore
  deep: { sun: [0.4, 1.1, 0.95], sky: 0, ambient: [0.012, 0.022, 0.022], fog: [0.011, 0.02, 0.02], density: 0.014, exposure: 1, wet: 0.7 }, // prettier-ignore
};
const DEEP = new Set(["back-steps", "back-lane", "back-turn", "sluice-steps", "garth-steps", "lodge-way", "lodge-steps"]); // prettier-ignore
const whereOf = (r: Region): Where =>
  r.style === "belfry" ? "belfry" : DEEP.has(r.id) ? "deep" : r.district;

/** Polished floors: shallow water in the cistern and the nave, the canal, the basin. */
const MIRRORS: Partial<
  Record<District, { height: number; min: [number, number]; max: [number, number] }>
> = {
  quays: { height: -0.42, min: [-24, -46], max: [6, -40] },
  sluice: { height: -5.98, min: [-84, -92], max: [-42, -56] },
  nave: { height: 2.02, min: [-19, -207], max: [12, -112] },
  garth: { height: 3.62, min: [50, -88], max: [62, -76] },
};
const VOLUMES: Readonly<Record<District, { min: V3; max: V3 }>> = {
  quays: { min: [-25, 0, -95], max: [45, 11, 8] },
  sluice: { min: [-127, -7, -107], max: [-11, 5, 5] },
  garth: { min: [12, 3, -134], max: [108, 14, -44] },
  nave: { min: [-43, 0, -208], max: [36, 25, -94] },
  crown: { min: [17, 29, -275], max: [57, 47, -179] },
};
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, x: number, y: number, z: number): ReflectionProbe => ({ position: [x, y, z], min: [x0, y0, z0], max: [x1, y1, z1] }); // prettier-ignore
const PROBES: readonly ReflectionProbe[] = [
  box(-24, 0, -58, 18, 14, -27.5, -2, 3, -36),
  box(-19.5, 0, -94, 12.5, 12, -62, -3.5, 3, -76),
  box(-84, -6, -92, -42, 1.6, -56, -60, -3.6, -74),
  box(-126, -7.4, -92, -90, 8, -56, -106, -3, -74),
  box(32, 4, -104, 80, 12, -60, 52, 6.4, -92),
  box(-19, 2, -168, 12, 24, -112, -3.5, 6, -141),
  box(-21, 2, -207, 14, 24, -173, -3.5, 6, -186),
  box(18, 36, -274, 54, 50, -238, 36, 39, -252),
];
/** Shafts of daylight: from the skin of the sea down to a place on the ground. */
interface Shaft {
  x: number;
  y: number;
  z: number;
  wide: number;
  phase: number;
  /** Metres that it goes up. */
  high: number;
  colour: V3;
  /** Falls through a window: there also where one has a roof. */
  indoors: boolean;
}

export interface Air2 {
  /** 0 to 1: how loud daylight is where one stands; for the sound. */
  readonly open: number;
  update(dt: number, time: number, x: number, z: number, eye: ArrayLike<number>): void;
  /** At once, without any going over. */
  cut(): void;
}
const byId = (id: string): Region => REGIONS.find((r) => r.id === id)!;
const blend = (a: V3, b: V3, k: number): void => {
  const to = a as unknown as number[];
  for (let i = 0; i < 3; i++) to[i] = to[i]! + (b[i]! - to[i]!) * k;
};
export function createAir(engine: Engine, lamps: readonly Lamp[]): Air2 {
  const { environment, lights, beams } = engine;
  const ground = createGround();
  environment.rain = 0;
  environment.night = 0;
  environment.lamps = 1;
  environment.clouds = 0.5;
  environment.sun = { direction: [...SUN], color: [...AIR.quays.sun] };
  engine.setReflectionProbes(PROBES);
  const chance = new Chance(5);

  const slots = lamps.map(
    ({ x, y, z, reach }) =>
    addLight(lights, { kind: LightKind.point, position: [x, y, z], direction: [0, 1, 0], color: [0, 0, 0], range: reach }) * LIGHT_FLOATS, // prettier-ignore
  );
  // A faint one between the eye and the founder, who would be a black cut-out in front of a fire.
  const fill = addLight(lights, { kind: LightKind.point, position: [0, -50, 0], direction: [0, 1, 0], color: [1.5, 2.1, 1.9], range: 5 }) * LIGHT_FLOATS; // prettier-ignore
  const shafts: Shaft[] = [];
  const shine = (r: Region, count: number, wide: number, colour: V3): void => {
    const [x0, z0, x1, z1] = r.box ?? [r.disc![0] - r.disc![2], r.disc![1] - r.disc![2], r.disc![0] + r.disc![2], r.disc![1] + r.disc![2]]; // prettier-ignore
    for (let i = 0; i < count; i++) {
      const [x, z] = [chance.between(x0, x1), chance.between(z0, z1)];
      if (!inside(r, x, z, -1)) continue;
      shafts.push({ x, z, y: ground.floor(x, z), wide: wide * chance.between(0.6, 1.5), phase: chance.next() * 9, high: 37 - ground.floor(x, z), colour, indoors: false }); // prettier-ignore
    }
  };
  const green: V3 = [0.085, 0.29, 0.23];
  shine(byId("stairfoot"), 5, 0.8, green);
  shine(byId("lane"), 4, 0.6, green);
  shine(byId("market"), 13, 1.1, green);
  shine(byId("terrace"), 6, 0.9, green);
  shine(byId("yard"), 13, 1.2, green);
  shine(byId("garden"), 14, 1.1, [0.25, 0.3, 0.13]);
  shine(byId("court"), 9, 1.2, [0.23, 0.27, 0.13]);
  /** From a window at a height down along the light to the floor. */
  const through = (
    x: number,
    y: number,
    z: number,
    floor: number,
    wide: number,
    colour: V3,
  ): void => {
    const down = (y - floor) / SUN[1];
    shafts.push({ x: x - SUN[0] * down, y: floor, z: z - SUN[2] * down, wide, phase: chance.next() * 9, high: y - floor, colour, indoors: true }); // prettier-ignore
  };
  const pale: V3 = [0.3, 0.72, 0.58];
  for (let i = 0; i < 7; i++) through(4.4, 16, -113 - i * 8, 2, 0.95, pale);
  for (let i = 0; i < 4; i++) through(13.4, 15, -177 - i * 8, 2, 1.1, pale);
  for (const [x, z] of [
    [-52, -62],
    [-66, -80],
    [-76, -68],
    [-58, -86],
  ] as const)
    through(x, 1.5, z, -6, 0.5, green);
  for (let i = 0; i < 4; i++) through(43 + i * 8, 13, -109, 4, 0.8, [0.34, 0.34, 0.16]);
  for (const [x, z] of [
    [47, -186],
    [47, -196],
    [47, -214],
    [47, -228],
  ] as const)
    through(x, 40, z, 30, 0.8, [0.6, 0.34, 0.12]);

  const now = structuredClone(AIR.quays) as Air & { sun: V3; ambient: V3; fog: V3 };
  let first = true;
  let district: District | null = null;
  let open = 1;
  return {
    get open() {
      return open;
    },
    cut() {
      first = true;
    },
    update(dt, time, x, z, eye) {
      const r = ground.regionAt(x, z);
      if (r) {
        const to = AIR[whereOf(r)];
        const { direction } = environment.sun;
        const from = r.style === "belfry" ? EVENING : SUN;
        if (direction[0] !== from[0]) environment.sun.direction = [...from];
        const k = first ? 1 : 1 - Math.exp(-dt * 1.1);
        blend(now.sun, to.sun, k);
        blend(now.ambient, to.ambient, k);
        blend(now.fog, to.fog, k);
        for (const f of ["sky", "density", "exposure", "wet"] as const)
          now[f] += (to[f] - now[f]) * k;
        open += (Number(r.ceil === null) - open) * k;
        if (r.district !== district) {
          ({ district } = r);
          engine.setMirror(MIRRORS[district] ?? null);
          const { min, max } = VOLUMES[district];
          engine.setLightVolume({ min: [...min], max: [...max] });
        }
        first = false;
      }
      const swell = 1 + 0.05 * Math.sin(time * 0.5) + 0.03 * Math.sin(time * 1.3);
      const { sun } = environment;
      for (let i = 0; i < 3; i++) {
        sun.color[i] = now.sun[i]! * swell;
        environment.ambient[i] = now.ambient[i]!;
        environment.fogColor[i] = now.fog[i]!;
      }
      // Below there is no sky, and a last trace of one would still be seen.
      environment.sky = now.sky < 0.02 ? 0 : now.sky;
      environment.fogDensity = now.density;
      environment.exposure = now.exposure;
      environment.wetness = now.wet;
      const { data } = lights;
      data[fill] = x + (eye[0]! - x) * 0.5;
      data[fill + 1] = eye[1]! + 0.2;
      data[fill + 2] = z + (eye[2]! - z) * 0.5;
      for (let i = 0; i < lamps.length; i++) {
        const l = lamps[i]!;
        const t = time * 7 + i * 1.7;
        const f =
          1 + l.flicker * 0.09 * (Math.sin(t) + Math.sin(t * 1.73 + 1) + 0.6 * Math.sin(t * 3.1));
        const far = Math.hypot(l.x - eye[0]!, l.y - eye[1]!, l.z - eye[2]!);
        // Nobody misses those behind three walls.
        const k = f * l.reach * 1.5 * Math.max(0, Math.min(1, (75 - far) / 12));
        for (let c = 0; c < 3; c++) data[slots[i]! + 4 + c] = l.colour[c]! * k;
      }
      for (const s of shafts) {
        const far = Math.hypot(s.x - eye[0]!, s.z - eye[2]!);
        if (far > 70 || (beams.count + 1) * BEAM_FLOATS > beams.data.length) continue;
        const k =
          (0.55 + 0.45 * Math.sin(time * 0.23 + s.phase)) *
          Math.min(1, (70 - far) / 20) *
          (s.indoors ? 1 : open);
        if (k < 0.02) continue;
        const o = beams.count++ * BEAM_FLOATS;
        const b = beams.data;
        const [a, c] = [(SUN[0] / SUN[1]) * s.high, (SUN[2] / SUN[1]) * s.high];
        b[o] = s.x + a;
        b[o + 1] = s.y + s.high;
        b[o + 2] = s.z + c;
        b[o + 3] = s.wide;
        b[o + 4] = s.x;
        b[o + 5] = s.y;
        b[o + 6] = s.z;
        b[o + 7] = 1;
        b[o + 8] = s.colour[0] * k;
        b[o + 9] = s.colour[1] * k;
        b[o + 10] = s.colour[2] * k;
        b[o + 11] = 0;
      }
    },
  };
}
